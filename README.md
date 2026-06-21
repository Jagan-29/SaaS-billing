# SaaS Billing Portal

A production-ready, role-based SaaS billing and subscription management platform built with **Next.js 15**, **TypeScript**, **PostgreSQL**, **Prisma**, **Stripe**, and **Tailwind CSS**.

## ✨ Features

- **4 user roles** with granular permissions: Super Admin, Organization Admin, Manager, Employee
- **Full authentication**: sign up, login, logout, email verification, forgot/reset password, JWT sessions
- **Stripe billing**: checkout, upgrades/downgrades, cancellation, reactivation, billing portal, webhooks
- **Subscription plans**: Free, Starter (₹999/mo), Professional (₹2999/mo), Enterprise (custom)
- **Multi-tenant organizations**: create, edit, suspend, delete
- **User management**: invite via email, assign roles, remove, search & filter
- **Dashboards**: platform-wide analytics for Super Admin, organization-scoped analytics for tenants
- **Invoices & payments**: history, status tracking, Stripe-hosted PDFs
- **Notifications**: in-app billing alerts, payment failures, plan changes
- **Audit logs** for all sensitive actions
- **Dark mode**, responsive design, toast notifications, loading/error states
- **Dockerized** for one-command local or production deployment

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui-style components |
| Data fetching | React Query, Axios |
| Backend | Next.js API Routes |
| Database | PostgreSQL + Prisma ORM |
| Auth | Auth.js (NextAuth v5), JWT sessions, bcrypt |
| Payments | Stripe (Checkout, Billing Portal, Webhooks) |
| Email | Nodemailer (SMTP) |
| Charts | Recharts |
| Testing | Jest, React Testing Library |
| Deployment | Docker, Docker Compose |

## 📁 Project Structure

```
saas-billing-portal/
├── prisma/
│   ├── schema.prisma          # Database schema (11 models)
│   └── seed.ts                 # Seed data (users, orgs, plans, invoices)
├── src/
│   ├── app/
│   │   ├── (auth)/             # Public auth pages: login, register, etc.
│   │   ├── (dashboard)/        # Protected dashboard pages
│   │   ├── api/                # All API routes
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/                  # Reusable shadcn-style UI primitives
│   │   ├── dashboard/            # Dashboard widgets
│   │   ├── charts/                # Recharts wrappers
│   │   └── layout/                # Sidebar, header, providers
│   ├── lib/                      # Prisma client, Stripe, email, auth helpers, utils
│   ├── hooks/                     # Custom React hooks
│   ├── middleware.ts                # Route protection
│   ├── auth.ts                       # NextAuth configuration
│   └── types/                         # TypeScript ambient types
├── tests/
│   ├── unit/                            # Unit tests
│   └── integration/                       # API integration tests
├── docs/                                    # Additional documentation
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── package.json
```

## 🚀 Quick Start (Docker — recommended)

```bash
git clone <repo-url>
cd saas-billing-portal
cp .env.example .env
# edit .env with your Stripe & SMTP credentials (see docs/ENV_SETUP.md)

docker-compose up --build
```

The app will be available at **http://localhost:3000**. The Postgres container starts automatically; the app container builds, generates the Prisma client, and runs.

> After first boot, run migrations & seed data (see below) inside the running container:
> ```bash
> docker-compose exec app npx prisma migrate deploy
> docker-compose exec app npx tsx prisma/seed.ts
> ```

## 🧑‍💻 Local Development (without Docker)

### Prerequisites
- Node.js 20+
- PostgreSQL 16+ running locally (or use the `postgres` service from `docker-compose.yml` standalone)
- A Stripe account (test mode is fine)
- An SMTP provider (Gmail App Password, Mailtrap, SendGrid, etc.)

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Fill in DATABASE_URL, NEXTAUTH_SECRET, STRIPE_*, SMTP_* (see docs/ENV_SETUP.md)

# 3. Generate Prisma client & run migrations
npm run db:generate
npm run db:migrate

# 4. Seed sample data (users, orgs, plans)
npm run db:seed

# 5. Start the dev server
npm run dev
```

Visit **http://localhost:3000**.

## 🔑 Demo Credentials (after seeding)

| Role | Email | Password |
|---|---|---|
| Super Admin | superadmin@saasportal.com | SuperAdmin@123 |
| Org Admin | admin@techcorp.in | OrgAdmin@123 |
| Manager | manager@techcorp.in | Manager@123 |
| Employee | employee@techcorp.in | Employee@123 |

## 💳 Stripe Setup

See [`docs/STRIPE_SETUP.md`](docs/STRIPE_SETUP.md) for step-by-step instructions to:
1. Create products & prices for Starter and Professional plans
2. Configure the webhook endpoint
3. Test checkout flows with Stripe test cards

## 📧 Email Setup

See [`docs/ENV_SETUP.md`](docs/ENV_SETUP.md) for SMTP configuration (Gmail, Mailtrap, SendGrid).

## 🗄 Database Migrations

```bash
npm run db:migrate          # create & apply a new migration (dev)
npm run db:migrate:prod     # apply existing migrations (production)
npm run db:studio           # open Prisma Studio GUI
npm run db:reset            # drop, recreate, migrate, and reseed
```

## 🧪 Testing

```bash
npm test                # run all tests once
npm run test:watch       # watch mode
npm run test:coverage     # generate coverage report
```

## 🐳 Production Deployment

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for deploying to a VPS, Railway, Render, or AWS using the included Dockerfile and docker-compose.yml.

## 🔐 Security

- Passwords hashed with bcrypt (12 rounds)
- JWT-based sessions via Auth.js
- Role-based middleware on every protected API route
- Input validation with Zod on every endpoint
- Rate limiting on auth-sensitive endpoints
- Secure HTTP headers (CSP-adjacent headers, X-Frame-Options, etc.)
- Audit logging of all sensitive mutations
- Stripe webhook signature verification

## 📜 License

MIT — use this project as a starting point for your own SaaS.
