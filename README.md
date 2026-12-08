# पत्र (Patra)

A Nepali-language exam question-paper builder for a Nepali teacher, made to be installed on an
Android phone from Chrome. She picks a school and class, fills structured templates, and prints
or saves an A4 PDF. It works offline and syncs to Supabase when set up.

The interface is in Nepali, with an English option in Settings. New interface text is written in
Nepali inside `t()` and translated in `src/lib/en.ts`; a test fails if a translation is missing.
The printed paper is always Nepali.

## Run it

```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # unit tests, including the SQL schema and sync against Postgres (PGlite)
npm run e2e          # Android-sized browser tests (uses /usr/bin/chromium if present)
npm run build        # writes dist/
```

With no `.env.local`, the app has no login and keeps everything on the device.
See [DEPLOY.md](DEPLOY.md) for Supabase, Cloudflare Pages and installing on the phone.

## Where things are

| Path | What |
|---|---|
| `src/domain/templates.ts` | The 13 templates: names, standard instructions, empty content, marks |
| `src/paper/Render.tsx` | The one renderer used by previews, cards and print |
| `src/editors/BlockEditor.tsx` | The form for each template |
| `src/data/presets.json` | CDC patterns for classes 8 and 9. Edit this to correct them |
| `src/translit/` | रोमन → नेपाली (बिटा): rules, word list, suggestions |
| `src/db/`, `src/sync/` | Local database (Dexie) and sync |
| `src/data/patchNotes.ts` | अद्यावधिक विवरण. The build fails if its version differs from `package.json` |
| `supabase/migrations/` | Database schema with row-level security |

## Known limits

- रोमन → नेपाली is beta. The word list is small, and it has not yet been tried with a phone keyboard.
- The class 8 question order and all per-question marks in the CDC presets are unconfirmed.
- Sharing sends the paper as plain text. For a PDF, print → Save as PDF, then share the file.
