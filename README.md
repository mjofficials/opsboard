# Opsboard

A web app for managing projects, tickets and teams. People can belong to several
organizations, and each organization only sees its own data.

## Features

- Projects and tickets with status, priority, assignee and comments
- Dashboard with ticket counts, charts, your own tickets and recent changes
- Several organizations per person, with a switcher in the sidebar
- Free and Pro plans, with monthly Pro subscriptions through Razorpay
- Email invites, and the roles Owner, Admin, Member and Viewer

## Tech stack

| Part | Built with |
| --- | --- |
| Web (`apps/web`) | Next.js 16, React 19, Tailwind CSS v4, shadcn/ui, React Query, Zustand, React Hook Form, Zod |
| API (`apps/api`) | NestJS 12, Prisma 7, PostgreSQL, JWT login in an HTTP-only cookie |
| Services | Supabase Storage (organization logos), Resend (invite emails), Razorpay (subscriptions) |

## Run it locally

You need Node 24 (`nvm use` reads the version from `.nvmrc`) and a PostgreSQL database.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create `apps/api/.env`:

   ```env
   DATABASE_URL=postgresql://user:password@localhost:5432/opsboard
   JWT_SECRET=any-long-random-text
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-supabase-key
   # Optional. Without it, the links in emails are printed in the API log instead.
   RESEND_API_KEY=
   # Optional. Address of the web app, http://localhost:3000 by default.
   FRONTEND_URL=
   # Optional. Without these, nobody can upgrade to Pro. See "Payments" below.
   RAZORPAY_KEY_ID=
   RAZORPAY_KEY_SECRET=
   RAZORPAY_PRO_PLAN_ID=
   RAZORPAY_WEBHOOK_SECRET=
   ```

3. Create `apps/web/.env.local`:

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
   ```

4. Generate the Prisma client and create the tables:

   ```bash
   cd apps/api
   npx prisma generate
   npm run migrate:deploy
   cd ../..
   ```

5. Start both apps:

   ```bash
   npm run dev
   ```

The web app is at http://localhost:3000 and the API docs are at http://localhost:4000/swagger.

## Payments

Upgrading works in Razorpay's test mode, where no real money moves. In the Razorpay dashboard,
switch to test mode, create a monthly plan under Subscriptions, and copy its ID and your API keys.

On a public address, also add a webhook to `https://<api address>/api/v1/billing/webhook` with all
`subscription.*` events and a secret of your choice (`RAZORPAY_WEBHOOK_SECRET`). It tells the API
about renewals, failed payments and cancellations. Razorpay cannot reach `localhost`, so there the
API asks Razorpay itself: right after paying, and when the paid month is over.

Cancelling stops the payments at once. The API keeps Pro until the end of the month that was paid for.

What each plan includes is in `apps/api/src/billing/plans.ts`.

## Changing the database

Edit `apps/api/prisma/schema.prisma`, then create a migration and commit it:

```bash
cd apps/api
npx prisma migrate dev --name what_changed
```

Don't use `prisma db push`: it changes the tables without recording a migration.

## Checks

GitHub runs these on every push to `main` and on pull requests (`.github/workflows/ci.yml`).
To run the main ones yourself:

```bash
npm run lint
npm test -w api
npm test -w @opsboard/web
npm run build
```

The API tests use a fake database, and the web tests a fake API, so they never touch your data.
The web tests are in `apps/web/src/test`.

## Deployment

The API runs on Render. `render.yaml` lists its commands and environment variables.
Each deploy also applies any new database migrations. In production the API refuses to
start unless `JWT_SECRET` has at least 32 characters (`openssl rand -base64 48`). The web app needs
`NEXT_PUBLIC_API_URL` set to the public address of the API, ending in `/api/v1`. Set `SITE_URL`
to its own public address too when it builds, so that link previews find their image.

Put the API on a subdomain of the web app's domain, such as `api.example.com` for
`example.com`. On unrelated domains, browsers that block third-party cookies (Chrome's
incognito window, for example) drop the login cookie, and signing in does not work there.
