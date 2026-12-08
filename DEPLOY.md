# Deploying पत्र

## 1. Supabase (login and backup)

1. Create a new project called `patra` at supabase.com.
2. **SQL Editor** → paste all of [`supabase/migrations/20261208000000_init.sql`](supabase/migrations/20261208000000_init.sql) → Run.
3. **Authentication → Users → Add user**: her email and a password, with auto-confirm on.
4. **Authentication → Sign In / Providers**: turn **Allow new users to sign up** off.
5. **Project Settings → API Keys**: copy the project URL and the **publishable** key (`sb_publishable_…`).
   Never use the secret / service-role key.

Free projects pause after about a week without use. The app keeps working and her papers stay on
the phone; restore the project in the dashboard and sync again.

## 2. Cloudflare Pages

### From this computer

```bash
cp .env.example .env.local      # fill in the two values (leave empty to run without login)
npx wrangler login
npm run deploy                  # accept creating the "patra" project, production branch "main"
```

### From GitHub (deploys on every push)

Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `patra`.
Build command `npm run build`, output directory `dist`. Variables (plain text, Production and
Preview): `NODE_VERSION=22`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

The build log says `[patra] sync configured: yes (…)` or `no`. **Don't add a `wrangler.toml`**:
it would override the dashboard variables.

## 3. Install on her Android phone

1. Open the `https://…pages.dev` address in **Chrome**.
2. **⋮** → **Install app** (or **Add to Home screen**) → **Install**.
3. Open **पत्र** from the home screen, and log in once while online.

## 4. Check on the phone

- सेटिङ → आफ्नो नाम.
- Make a short paper, then पूर्वावलोकन → **PDF बनाउनुहोस् / प्रिन्ट** → **Save as PDF**. Open the PDF
  and check the joined letters and underlines.
- Type with her usual keyboard, with the “रो” button on and off. If the Roman typing misbehaves,
  turn it off in सेटिङ.
- Turn on Airplane mode, close the app and open it again.

## The logo

Replace `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `favicon.png` with the
real logo at the same sizes (keep the maskable mark inside the middle 80%). The in-app “प” is the
`Logo` component in `src/ui/bits.tsx`.

## Updating

Bump `version` in `package.json`, add the matching entry at the top of `src/data/patchNotes.ts`,
then deploy. Her app shows **नयाँ संस्करण आयो** the next time it opens online.
