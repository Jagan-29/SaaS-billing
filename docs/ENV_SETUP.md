# Environment Variable Setup Guide

Copy `.env.example` to `.env` and fill in the values below.

## Application

```env
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="SaaS Billing Portal"
```

No changes needed for local development.

## Database

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/saas_billing_portal?schema=public"
```

- If running Postgres via Docker Compose, the host inside the app container should be `postgres`, not `localhost` (already configured in `docker-compose.yml`).
- If running Postgres locally, install PostgreSQL 16+, create a database named `saas_billing_portal`, and update the username/password.

## NextAuth / JWT Secrets

```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-super-secret-key-min-32-characters-long
JWT_SECRET=your-jwt-secret-key-min-32-characters-long
```

Generate strong secrets with:

```bash
openssl rand -base64 32
```

## Stripe

See [`STRIPE_SETUP.md`](./STRIPE_SETUP.md) for full instructions. Summary:

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_STARTER_MONTHLY=price_...
STRIPE_PRICE_STARTER_YEARLY=price_...
STRIPE_PRICE_PROFESSIONAL_MONTHLY=price_...
STRIPE_PRICE_PROFESSIONAL_YEARLY=price_...
```

## SMTP (Email)

### Option A: Gmail (quick testing)

1. Enable 2-Step Verification on your Google account.
2. Create an [App Password](https://myaccount.google.com/apppasswords).
3. Set:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-16-character-app-password
SMTP_FROM_NAME="SaaS Billing Portal"
SMTP_FROM_EMAIL=your-email@gmail.com
```

### Option B: Mailtrap (safe sandbox for development)

1. Sign up at [mailtrap.io](https://mailtrap.io) and create an inbox.
2. Copy the SMTP credentials from the inbox settings.

```env
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_SECURE=false
SMTP_USER=your-mailtrap-user
SMTP_PASSWORD=your-mailtrap-password
```

### Option C: SendGrid (production)

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=apikey
SMTP_PASSWORD=your-sendgrid-api-key
```

## Rate Limiting (optional tuning)

```env
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=900000
```

These control the in-memory rate limiter applied to sensitive endpoints (register, login, password reset).
