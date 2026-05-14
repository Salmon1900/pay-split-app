# PaySplit

Next.js (App Router) expense splitter backed by Supabase Postgres + Auth, ready for Vercel. BIT payouts are stubbed in [`src/lib/bit/client.ts`](src/lib/bit/client.ts) until you connect the official Bit developer API.

## Local development

1. **Node**: use Node 20 LTS (Vercel default). This repo declares `engines.node >= 18.17.0`.
2. **Supabase**: create a project, open SQL Editor, and run the migration in [`supabase/migrations/20250514000000_initial.sql`](supabase/migrations/20250514000000_initial.sql) (or use the Supabase CLI with `supabase db push` if you link the project).
3. **Auth URL**: in Supabase Dashboard → Authentication → URL configuration, set **Site URL** to `http://localhost:3000` for local dev, and add the same to **Redirect URLs** plus `http://localhost:3000/auth/callback`.
4. **Env**: copy [`.env.local.example`](.env.local.example) to `.env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Project Settings → API.

```bash
npm install
npm run dev
```

## GitHub → Vercel

1. Push this repository to GitHub.
2. In [Vercel](https://vercel.com), **Add New Project** → import the GitHub repo.
3. Framework preset: **Next.js**. Root directory: repository root. Build command: `npm run build`, Output: default (`.next`).
4. **Environment variables** (Production + Preview): same as local — `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. In Supabase Auth settings, add your Vercel URL (e.g. `https://your-app.vercel.app`) to **Site URL** and **Redirect URLs**, including `https://your-app.vercel.app/auth/callback`.
6. Deploy. Preview deployments will use the Preview env vars you set in Vercel.

## Features (MVP)

- Email/password auth (Supabase).
- Create group with invite code; others join with code.
- Log expense with **equal split** among selected members (payer must be included).
- Balances and **greedy** minimal suggested transfers.
- **Settle up** writes completed `settlements` rows and stores a **BIT stub reference** per transfer.

## Later: real BIT

Replace the body of `initiateBitTransferStub` with HTTP calls to your Bit credentials from [Bit Developer Portal](https://developer.bitpay.co.il/), persist returned references, and add webhooks or polling as required by the bank.
