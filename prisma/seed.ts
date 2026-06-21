import { PrismaClient, UserRole, PlanType, SubscriptionStatus, OrgStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { addMonths } from 'date-fns';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create plans
  const freePlan = await prisma.plan.upsert({
    where: { type: PlanType.FREE },
    update: {},
    create: {
      name: 'Free',
      type: PlanType.FREE,
      description: 'Get started with basic features',
      priceMonthly: 0,
      priceYearly: 0,
      maxUsers: 5,
      features: ['5 users', 'Basic analytics', 'Email support', '1 GB storage'],
      isActive: true,
    },
  });

  const starterPlan = await prisma.plan.upsert({
    where: { type: PlanType.STARTER },
    update: {},
    create: {
      name: 'Starter',
      type: PlanType.STARTER,
      description: 'Perfect for small teams',
      priceMonthly: 999,
      priceYearly: 9990,
      maxUsers: 25,
      features: ['25 users', 'Advanced analytics', 'Priority support', '10 GB storage', 'API access'],
      isActive: true,
    },
  });

  const professionalPlan = await prisma.plan.upsert({
    where: { type: PlanType.PROFESSIONAL },
    update: {},
    create: {
      name: 'Professional',
      type: PlanType.PROFESSIONAL,
      description: 'For growing businesses',
      priceMonthly: 2999,
      priceYearly: 29990,
      maxUsers: 100,
      features: ['100 users', 'Full analytics', '24/7 support', '100 GB storage', 'API access', 'Custom integrations', 'SSO'],
      isActive: true,
    },
  });

  const enterprisePlan = await prisma.plan.upsert({
    where: { type: PlanType.ENTERPRISE },
    update: {},
    create: {
      name: 'Enterprise',
      type: PlanType.ENTERPRISE,
      description: 'Custom solution for large organizations',
      priceMonthly: 0,
      priceYearly: 0,
      maxUsers: 999999,
      features: ['Unlimited users', 'Custom analytics', 'Dedicated support', 'Unlimited storage', 'API access', 'Custom integrations', 'SSO', 'SLA guarantee', 'On-premise option'],
      isActive: true,
    },
  });

  console.log('✅ Plans created');

  // Create super admin
  const superAdminHash = await bcrypt.hash('SuperAdmin@123', 12);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@saasportal.com' },
    update: {},
    create: {
      email: 'superadmin@saasportal.com',
      name: 'Super Admin',
      passwordHash: superAdminHash,
      role: UserRole.SUPER_ADMIN,
      emailVerified: new Date(),
      isActive: true,
    },
  });

  console.log('✅ Super admin created');

  // Create sample organization 1
  const org1 = await prisma.organization.upsert({
    where: { slug: 'techcorp-india' },
    update: {},
    create: {
      name: 'TechCorp India',
      slug: 'techcorp-india',
      website: 'https://techcorp.in',
      industry: 'Technology',
      size: '50-100',
      status: OrgStatus.ACTIVE,
    },
  });

  // Create org admin for org1
  const adminHash = await bcrypt.hash('OrgAdmin@123', 12);
  const orgAdmin = await prisma.user.upsert({
    where: { email: 'admin@techcorp.in' },
    update: {},
    create: {
      email: 'admin@techcorp.in',
      name: 'Raj Kumar',
      passwordHash: adminHash,
      role: UserRole.ORG_ADMIN,
      emailVerified: new Date(),
      isActive: true,
      organizationId: org1.id,
    },
  });

  // Create manager
  const managerHash = await bcrypt.hash('Manager@123', 12);
  const manager = await prisma.user.upsert({
    where: { email: 'manager@techcorp.in' },
    update: {},
    create: {
      email: 'manager@techcorp.in',
      name: 'Priya Singh',
      passwordHash: managerHash,
      role: UserRole.MANAGER,
      emailVerified: new Date(),
      isActive: true,
      organizationId: org1.id,
    },
  });

  // Create employee
  const employeeHash = await bcrypt.hash('Employee@123', 12);
  const employee = await prisma.user.upsert({
    where: { email: 'employee@techcorp.in' },
    update: {},
    create: {
      email: 'employee@techcorp.in',
      name: 'Amit Sharma',
      passwordHash: employeeHash,
      role: UserRole.EMPLOYEE,
      emailVerified: new Date(),
      isActive: true,
      organizationId: org1.id,
    },
  });

  // Create subscription for org1
  const now = new Date();
  const sub1 = await prisma.subscription.upsert({
    where: { stripeSubscriptionId: 'seed_sub_org1' },
    update: {},
    create: {
      organizationId: org1.id,
      planId: professionalPlan.id,
      status: SubscriptionStatus.ACTIVE,
      stripeSubscriptionId: 'seed_sub_org1',
      currentPeriodStart: now,
      currentPeriodEnd: addMonths(now, 1),
      cancelAtPeriodEnd: false,
      quantity: 1,
    },
  });

  // Create invoice for org1
  await prisma.invoice.create({
    data: {
      organizationId: org1.id,
      subscriptionId: sub1.id,
      stripeInvoiceId: 'seed_inv_001',
      number: 'INV-001',
      status: 'PAID',
      amount: 2999,
      tax: 539.82,
      currency: 'INR',
      paidAt: now,
      description: 'Professional Plan - Monthly',
      lineItems: [{ description: 'Professional Plan', quantity: 1, amount: 2999 }],
    },
  });

  // Create payment for org1
  await prisma.payment.create({
    data: {
      organizationId: org1.id,
      stripePaymentId: 'seed_pay_001',
      amount: 3538.82,
      currency: 'INR',
      status: 'SUCCEEDED',
      paymentMethod: 'card',
    },
  });

  // Create billing settings for org1
  await prisma.billingSettings.upsert({
    where: { organizationId: org1.id },
    update: {},
    create: {
      organizationId: org1.id,
      billingEmail: 'billing@techcorp.in',
      billingName: 'TechCorp India Pvt Ltd',
      addressLine1: '42 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'IN',
      postalCode: '560001',
    },
  });

  // Create sample organization 2
  const org2 = await prisma.organization.upsert({
    where: { slug: 'startup-hub' },
    update: {},
    create: {
      name: 'Startup Hub',
      slug: 'startup-hub',
      website: 'https://startuphub.io',
      industry: 'Consulting',
      size: '10-50',
      status: OrgStatus.ACTIVE,
    },
  });

  const adminHash2 = await bcrypt.hash('OrgAdmin@123', 12);
  await prisma.user.upsert({
    where: { email: 'admin@startuphub.io' },
    update: {},
    create: {
      email: 'admin@startuphub.io',
      name: 'Meera Patel',
      passwordHash: adminHash2,
      role: UserRole.ORG_ADMIN,
      emailVerified: new Date(),
      isActive: true,
      organizationId: org2.id,
    },
  });

  const sub2 = await prisma.subscription.upsert({
    where: { stripeSubscriptionId: 'seed_sub_org2' },
    update: {},
    create: {
      organizationId: org2.id,
      planId: starterPlan.id,
      status: SubscriptionStatus.ACTIVE,
      stripeSubscriptionId: 'seed_sub_org2',
      currentPeriodStart: now,
      currentPeriodEnd: addMonths(now, 1),
      cancelAtPeriodEnd: false,
      quantity: 1,
    },
  });

  await prisma.invoice.create({
    data: {
      organizationId: org2.id,
      subscriptionId: sub2.id,
      stripeInvoiceId: 'seed_inv_002',
      number: 'INV-002',
      status: 'PAID',
      amount: 999,
      tax: 179.82,
      currency: 'INR',
      paidAt: now,
      description: 'Starter Plan - Monthly',
      lineItems: [{ description: 'Starter Plan', quantity: 1, amount: 999 }],
    },
  });

  // Create audit logs
  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: org1.id,
        userId: orgAdmin.id,
        action: 'SUBSCRIPTION_CREATED',
        resource: 'Subscription',
        resourceId: sub1.id,
        newValues: { plan: 'Professional' },
      },
      {
        organizationId: org1.id,
        userId: orgAdmin.id,
        action: 'USER_INVITED',
        resource: 'User',
        newValues: { email: 'manager@techcorp.in', role: 'MANAGER' },
      },
    ],
  });

  // Create notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: orgAdmin.id,
        type: 'PLAN_UPGRADED',
        title: 'Plan Upgraded',
        message: 'Your organization has been upgraded to the Professional plan.',
      },
      {
        userId: orgAdmin.id,
        type: 'BILLING_ALERT',
        title: 'Invoice Paid',
        message: 'Invoice INV-001 for ₹3,538.82 has been paid successfully.',
      },
      {
        userId: manager.id,
        type: 'USER_INVITED',
        title: 'Welcome to TechCorp India',
        message: 'You have been added to TechCorp India as a Manager.',
      },
    ],
  });

  console.log('✅ Sample organizations, users, subscriptions, and data created');
  console.log('\n📋 Login Credentials:');
  console.log('Super Admin: superadmin@saasportal.com / SuperAdmin@123');
  console.log('Org Admin:   admin@techcorp.in / OrgAdmin@123');
  console.log('Manager:     manager@techcorp.in / Manager@123');
  console.log('Employee:    employee@techcorp.in / Employee@123');
  console.log('\n🎉 Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
