# Stripe Setup Guide

This app uses Stripe Checkout for subscription purchases and the Stripe Billing Portal for self-service plan/payment-method management.

## 1. Create a Stripe Account

Sign up at [stripe.com](https://dashboard.stripe.com/register) and switch to **Test mode** (toggle in the top-right of the dashboard) for development.

## 2. Get API Keys

Go to **Developers → API keys**:

- Copy the **Publishable key** → `STRIPE_PUBLISHABLE_KEY`
- Copy the **Secret key** → `STRIPE_SECRET_KEY`

## 3. Create Products & Prices

Go to **Product catalog → Add product** and create the following:

### Starter Plan
- Name: `Starter`
- Pricing: ₹999/month (recurring) → copy the Price ID to `STRIPE_PRICE_STARTER_MONTHLY`
- Add a second price: ₹9990/year → copy to `STRIPE_PRICE_STARTER_YEARLY`

### Professional Plan
- Name: `Professional`
- Pricing: ₹2999/month (recurring) → copy to `STRIPE_PRICE_PROFESSIONAL_MONTHLY`
- Add a second price: ₹29990/year → copy to `STRIPE_PRICE_PROFESSIONAL_YEARLY`

> Enterprise is sold manually (contact sales) — no Stripe price needed.

After creating prices, also update the corresponding rows in your database (or re-run the seed script after editing `prisma/seed.ts` to include the real Stripe Price IDs on the `Plan` records, fields `stripePriceIdMonthly` / `stripePriceIdYearly`).

## 4. Configure Webhooks

### Local development (Stripe CLI)

```bash
brew install stripe/stripe-cli/stripe   # or see stripe.com/docs/stripe-cli
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

The CLI will print a webhook signing secret (`whsec_...`) — copy it into `STRIPE_WEBHOOK_SECRET`.

### Production

1. Go to **Developers → Webhooks → Add endpoint**.
2. Endpoint URL: `https://yourdomain.com/api/webhooks/stripe`
3. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
4. Copy the **Signing secret** into `STRIPE_WEBHOOK_SECRET`.

## 5. Test Checkout

Use [Stripe test cards](https://stripe.com/docs/testing):

| Scenario | Card Number |
|---|---|
| Successful payment | `4242 4242 4242 4242` |
| Payment requires authentication | `4000 0025 0000 3155` |
| Payment declined | `4000 0000 0000 9995` |

Use any future expiry date, any 3-digit CVC, and any postal code.

## 6. Billing Portal Configuration

Go to **Settings → Billing → Customer portal** and enable:
- Update payment methods
- Cancel subscriptions
- Update billing address
- View invoice history

This powers the "Billing Portal" button on the `/billing` page in the app.
