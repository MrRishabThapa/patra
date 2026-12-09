# Deploying पत्र

## 1. Supabase (login and backup)

1. Create a new project called `patra` at supabase.com.
2. **SQL Editor** → run each file in [`supabase/migrations/`](supabase/migrations/), oldest first: paste, then Run.
3. **Authentication → Users → Add user**: her email and a password, with auto-confirm on.
4. **Authentication → Sign In / Providers**: turn **Allow new users to sign up** off.
5. **Project Settings → API Keys**: copy the project URL and the **publishable** key (`sb_publishable_…`).
   Never use the secret / service-role key.

Free projects pause after about a week without use. The app keeps working and her papers stay on
the phone; restore the project in the dashboard and sync again.

### 1b. Drafts (version 1.2.0 and later)

The migration `20261210000000_drafts.sql` also creates the AI usage limit (40 requests an hour and
120 a day per account). Run it **before** deploying 1.2.0: until then sync stops with a
“server update pending” notice after her papers have synced, and the draft tab can't save.

## 1c. The AI that reads scanned pages (version 1.2.0 and later)

Reading a set needs a vision model, called from the Pages Functions in `functions/` so the key
never reaches the phone. **OpenCode's free models only work inside the OpenCode program**; a server
can't call them, so this needs a paid model on an OpenCode API key (or any other OpenAI-compatible
service).

1. OpenCode console → add a little credit and create an **API key** (a page costs a fraction of a
   cent with the default model, `deepseek-v4.1-flash`).
2. Set these on the Pages project (secrets are only used by the *next* deployment, so deploy after):

   ```bash
   npx wrangler pages secret put OPENCODE_API_KEY --project-name patra
   npx wrangler pages secret put SUPABASE_URL --project-name patra       # same as VITE_SUPABASE_URL
   npx wrangler pages secret put SUPABASE_ANON_KEY --project-name patra  # same as VITE_SUPABASE_ANON_KEY
   # optional, to use another provider or model:
   npx wrangler pages secret put AI_BASE_URL --project-name patra   # e.g. https://api.example.com/v1
   npx wrangler pages secret put AI_MODEL --project-name patra
   npx wrangler pages secret put AI_MAX_TOKENS --project-name patra  # default 16000; lower it if the provider says it is too high
   ```

3. Check: sign in on the phone, open ड्राफ्ट, add a set and read it. Errors from the AI are written
   to the function log: `npx wrangler pages deployment tail --project-name patra`.

Only signed-in users can use `/api/extract` and `/api/qr-fetch`, each call is counted in Supabase
(`claim_ai_call`), and the prompt is fixed on the server. The model sees the photographed pages:
choose a provider whose data terms you are happy with. Free OpenCode models may use prompts to
improve the models.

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
- ड्राफ्ट: add a set from a real page (camera permission appears the first time you scan a QR),
  read it, compare it with the photo and approve it. Read a page with the real book's spelling
  questions: those are where the AI is most likely to slip.

## The logo

`public/Logo.png` is the source. After changing it, run `npm run icons` and commit the new
`icon-*.png`, `favicon.png` and `logo-mark.png`.

## Updating

Bump `version` in `package.json`, add the matching entry at the top of `src/data/patchNotes.ts`,
then deploy. If the version adds a file in `supabase/migrations/`, run it **before** deploying.
Her app shows **नयाँ संस्करण आयो** the next time it opens online.
