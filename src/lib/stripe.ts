import Stripe from 'stripe';
import { prisma } from './prisma';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
  typescript: true,
});

export async function getOrCreateStripeCustomer(organizationId: string) {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: { billingSettings: true },
  });

  if (!org) throw new Error('Organization not found');

  if (org.stripeCustomerId) {
    return stripe.customers.retrieve(org.stripeCustomerId) as Promise<Stripe.Customer>;
  }

  const customer = await stripe.customers.create({
    name: org.name,
    email: org.billingSettings?.billingEmail || undefined,
    metadata: { organizationId: org.id },
    address: org.billingSettings
      ? {
          line1: org.billingSettings.addressLine1 || undefined,
          line2: org.billingSettings.addressLine2 || undefined,
          city: org.billingSettings.city || undefined,
          state: org.billingSettings.state || undefined,
          country: org.billingSettings.country,
          postal_code: org.billingSettings.postalCode || undefined,
        }
      : undefined,
  });

  await prisma.organization.update({
    where: { id: organizationId },
    data: { stripeCustomerId: customer.id },
  });

  return customer;
}

export async function createCheckoutSession(
  organizationId: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string
) {
  const customer = await getOrCreateStripeCustomer(organizationId);

  const session = await stripe.checkout.sessions.create({
    customer: customer.id,
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: { organizationId },
    subscription_data: {
      metadata: { organizationId },
    },
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
    tax_id_collection: { enabled: true },
  });

  return session;
}

export async function createPortalSession(organizationId: string, returnUrl: string) {
  const customer = await getOrCreateStripeCustomer(organizationId);

  const session = await stripe.billingPortal.sessions.create({
    customer: customer.id,
    return_url: returnUrl,
  });

  return session;
}

export async function cancelSubscription(stripeSubscriptionId: string, immediately = false) {
  if (immediately) {
    return stripe.subscriptions.cancel(stripeSubscriptionId);
  }
  return stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: true,
  });
}

export async function reactivateSubscription(stripeSubscriptionId: string) {
  return stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: false,
  });
}

export function formatCurrency(amount: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
  }).format(amount / 100);
}

export function constructWebhookEvent(payload: string, signature: string) {
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}
