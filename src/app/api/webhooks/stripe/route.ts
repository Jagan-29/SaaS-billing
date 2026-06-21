import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { prisma } from '@/lib/prisma';
import { constructWebhookEvent } from '@/lib/stripe';
import { sendPaymentFailedEmail, sendSubscriptionConfirmationEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  const payload = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(payload, signature);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaymentSucceeded(invoice);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaymentFailed(invoice);
        break;
      }

      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }
}

async function handleSubscriptionUpdated(stripeSubscription: Stripe.Subscription) {
  const orgId = stripeSubscription.metadata?.organizationId;
  if (!orgId) return;

  const stripePriceId = stripeSubscription.items.data[0]?.price?.id;
  const plan = await prisma.plan.findFirst({
    where: {
      OR: [
        { stripePriceIdMonthly: stripePriceId },
        { stripePriceIdYearly: stripePriceId },
      ],
    },
  });

  if (!plan) return;

  const existingSub = await prisma.subscription.findFirst({
    where: { stripeSubscriptionId: stripeSubscription.id },
  });

  const data = {
    organizationId: orgId,
    planId: plan.id,
    status: mapStripeStatus(stripeSubscription.status),
    stripeSubscriptionId: stripeSubscription.id,
    currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
    currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
    cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    canceledAt: stripeSubscription.canceled_at
      ? new Date(stripeSubscription.canceled_at * 1000)
      : null,
    trialStart: stripeSubscription.trial_start
      ? new Date(stripeSubscription.trial_start * 1000)
      : null,
    trialEnd: stripeSubscription.trial_end
      ? new Date(stripeSubscription.trial_end * 1000)
      : null,
  };

  if (existingSub) {
    await prisma.subscription.update({ where: { id: existingSub.id }, data });
  } else {
    await prisma.subscription.create({ data });
  }
}

async function handleSubscriptionDeleted(stripeSubscription: Stripe.Subscription) {
  await prisma.subscription.updateMany({
    where: { stripeSubscriptionId: stripeSubscription.id },
    data: { status: 'CANCELED', canceledAt: new Date() },
  });
}

async function handleInvoicePaymentSucceeded(stripeInvoice: Stripe.Invoice) {
  const orgId = (stripeInvoice as any).subscription_details?.metadata?.organizationId ||
    stripeInvoice.metadata?.organizationId;

  if (!orgId) {
    // Try via customer
    const org = await prisma.organization.findFirst({
      where: { stripeCustomerId: stripeInvoice.customer as string },
    });
    if (!org) return;
  }

  const org = await prisma.organization.findFirst({
    where: { stripeCustomerId: stripeInvoice.customer as string },
  });
  if (!org) return;

  const existingInvoice = await prisma.invoice.findUnique({
    where: { stripeInvoiceId: stripeInvoice.id },
  });

  const data = {
    organizationId: org.id,
    stripeInvoiceId: stripeInvoice.id,
    number: stripeInvoice.number,
    status: 'PAID' as const,
    amount: (stripeInvoice.amount_paid || 0) / 100,
    tax: (stripeInvoice.tax || 0) / 100,
    currency: stripeInvoice.currency.toUpperCase(),
    paidAt: stripeInvoice.status_transitions?.paid_at
      ? new Date(stripeInvoice.status_transitions.paid_at * 1000)
      : new Date(),
    invoiceUrl: stripeInvoice.hosted_invoice_url,
    invoicePdf: stripeInvoice.invoice_pdf,
    lineItems: stripeInvoice.lines?.data?.map((line) => ({
      description: line.description,
      amount: (line.amount || 0) / 100,
      quantity: line.quantity,
    })),
  };

  if (existingInvoice) {
    await prisma.invoice.update({ where: { id: existingInvoice.id }, data });
  } else {
    await prisma.invoice.create({ data });
  }

  // Record payment
  await prisma.payment.create({
    data: {
      organizationId: org.id,
      stripePaymentId: stripeInvoice.payment_intent as string,
      amount: (stripeInvoice.amount_paid || 0) / 100,
      currency: stripeInvoice.currency.toUpperCase(),
      status: 'SUCCEEDED',
    },
  });
}

async function handleInvoicePaymentFailed(stripeInvoice: Stripe.Invoice) {
  const org = await prisma.organization.findFirst({
    where: { stripeCustomerId: stripeInvoice.customer as string },
  });
  if (!org) return;

  await prisma.payment.create({
    data: {
      organizationId: org.id,
      stripePaymentId: (stripeInvoice.payment_intent as string) || `failed_${Date.now()}`,
      amount: (stripeInvoice.amount_due || 0) / 100,
      currency: stripeInvoice.currency.toUpperCase(),
      status: 'FAILED',
    },
  });

  // Notify org admins
  const admins = await prisma.user.findMany({
    where: { organizationId: org.id, role: 'ORG_ADMIN', isActive: true },
  });

  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        type: 'PAYMENT_FAILED',
        title: 'Payment Failed',
        message: `Payment of ₹${((stripeInvoice.amount_due || 0) / 100).toFixed(0)} failed. Please update your payment method.`,
      },
    });

    sendPaymentFailedEmail(
      admin.email,
      admin.name,
      (stripeInvoice.amount_due || 0) / 100,
      'Payment declined'
    ).catch(console.error);
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const orgId = session.metadata?.organizationId;
  if (!orgId || !session.subscription) return;

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    include: { users: { where: { role: 'ORG_ADMIN' }, take: 1 } },
  });
  if (!org) return;

  const admin = org.users[0];
  if (!admin) return;

  const subscription = await prisma.subscription.findFirst({
    where: { stripeSubscriptionId: session.subscription as string },
    include: { plan: true },
  });

  if (subscription) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        type: 'PLAN_UPGRADED',
        title: 'Subscription Activated',
        message: `Your ${subscription.plan.name} subscription is now active.`,
      },
    });

    sendSubscriptionConfirmationEmail(
      admin.email,
      admin.name,
      org.name,
      subscription.plan.name,
      subscription.plan.priceMonthly
    ).catch(console.error);
  }
}

function mapStripeStatus(status: string) {
  const map: Record<string, string> = {
    active: 'ACTIVE',
    canceled: 'CANCELED',
    past_due: 'PAST_DUE',
    trialing: 'TRIALING',
    incomplete: 'INCOMPLETE',
    unpaid: 'UNPAID',
  };
  return (map[status] || 'ACTIVE') as any;
}
