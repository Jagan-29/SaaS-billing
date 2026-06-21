# Production Deployment Guide

## Option A: Docker Compose on a VPS

1. Provision a VPS (Ubuntu 22.04+ recommended) with Docker & Docker Compose installed.
2. Clone the repository and set up `.env` with production values (use a real domain for `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL`, live Stripe keys, and a real SMTP provider).
3. Run:

```bash
docker-compose up -d --build
docker-compose exec app npx prisma migrate deploy
docker-compose exec app npx tsx prisma/seed.ts   # optional, skip in real production
```

4. Put a reverse proxy (Nginx or Caddy) in front of port 3000 with TLS (Let's Encrypt via Certbot or Caddy's automatic HTTPS).

Example Nginx site config:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Option B: Railway / Render

1. Push the repository to GitHub.
2. Create a new project on [Railway](https://railway.app) or [Render](https://render.com).
3. Add a **PostgreSQL** managed database service.
4. Add a **Web Service** pointing at the repo, using the included `Dockerfile`.
5. Set all environment variables from `.env.example` in the service's dashboard.
6. After first deploy, run migrations via the platform's shell/console:

```bash
npx prisma migrate deploy
```

## Option C: Vercel (app only) + managed Postgres

Vercel doesn't run long-lived containers, so Stripe webhook handling and Prisma work fine on Vercel serverless functions, but you'll need an external managed Postgres (e.g. Neon, Supabase, Railway Postgres).

1. Import the repo into Vercel.
2. Set all env vars in **Project Settings → Environment Variables**.
3. Set `DATABASE_URL` to your managed Postgres connection string (use the pooled connection string if using PgBouncer/Neon).
4. Deploy. Run `npx prisma migrate deploy` locally pointed at the production `DATABASE_URL`, or via a one-off CI step.

## Post-Deployment Checklist

- [ ] Update Stripe webhook endpoint to the production URL
- [ ] Switch Stripe keys from test mode to live mode
- [ ] Verify SMTP sending works (check spam folders, set up SPF/DKIM for your sending domain)
- [ ] Set `NODE_ENV=production`
- [ ] Rotate `NEXTAUTH_SECRET` and `JWT_SECRET` to strong, unique values
- [ ] Enable database backups on your Postgres provider
- [ ] Set up uptime monitoring (e.g. UptimeRobot, Better Uptime)
- [ ] Configure log aggregation if running on a VPS (e.g. `docker logs`, or ship to a log service)
