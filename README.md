<div align="center">

<img src="public/logo-mark.png" alt="Patra logo" width="120">

# पत्र (Patra)

**Make Nepali exam question papers on your phone, then print them on A4.**

</div>

## What it is

Patra is an app for a Nepali-language teacher. Instead of laying out a question paper by hand, you
pick the school and class, choose a type for each question and fill in its form. Patra handles the
numbering, the marks and the page layout.

- **13 question types**, including reading passage, matching, fill in the blanks, true / false,
  spelling correction, writing, and an “अथवा” (or) choice on any question.
- **Marks add up as you type**, and you can see whether they match the full marks.
- **Starting patterns** for classes 8 and 9 (CDC).
- **A4 preview, print and Save as PDF.**
- **Draft from model-question sets.** Scan the sets of a book (QR, photos or PDF), check what the
  AI read, and mix a full exam or a 20-mark test from them, at random or by hand.
- **Works without internet.** Everything is saved on the phone first and backed up when online.
- **Nepali interface, or English** if you prefer. The printed paper is always in Nepali.
- Type in Nepali with your own keyboard, or in Roman letters (beta). Light and dark themes.
  Dates are in Bikram Sambat.

## Screenshots

All names and questions below are made-up sample data.

| Home | Question builder | Choosing a type |
|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" alt="Home screen with paper counts and recent papers" width="260"> | <img src="docs/screenshots/builder.png" alt="List of questions with the marks total" width="260"> | <img src="docs/screenshots/templates.png" alt="Question types with a preview on paper" width="260"> |
| **Writing a question** | **Preview and print** | **Dark theme** |
| <img src="docs/screenshots/editor.png" alt="Form for a reading passage and its sub-questions" width="260"> | <img src="docs/screenshots/preview.png" alt="A4 preview with print and share buttons" width="260"> | <img src="docs/screenshots/dark.png" alt="Home screen in the dark theme" width="260"> |

<details>
<summary>English interface</summary>
<br>
<img src="docs/screenshots/english.png" alt="Settings screen in English" width="260">
</details>

### The printed paper

<img src="docs/screenshots/paper.png" alt="A finished A4 question paper in Nepali" width="600">

## How to use it

### Install it on an Android phone

1. Open the app's web address in **Chrome**.
2. Tap **⋮** → **Install app** (or **Add to Home screen**).
3. Open **पत्र** from the home screen and log in once while online.

### Make a question paper

1. Tap **+** on the home screen.
2. Choose the school, then the class. Add them the first time.
3. Fill in the exam name, full marks, pass marks and time.
4. Tap **प्रश्न थप्न सुरु गर्नुहोस्** (start adding questions). For classes 8 and 9 you can start
   from the CDC pattern instead.
5. Add a question: pick its type, fill the form and tap **भयो** (done). Put it in group
   क, ख or ग if the paper has groups.
6. Reorder questions with the arrows or by dragging. You can also copy or remove them.
7. Check the bar at the bottom: it shows the marks so far against the full marks.

### Make a paper from model-question sets (ड्राफ्ट)

1. Open the **ड्राफ्ट** tab, tap **नयाँ ड्राफ्ट** and choose the school and class.
2. Tap **पहिलो सेट थप्नुहोस्**. Add every page of the set, in order: photos from the camera or
   gallery, a PDF, or scan the book's QR code. Scanning needs internet.
3. Tap **प्रश्न निकाल्नुहोस्**. When it is ready, compare each question with the page photos
   (**पाना हेर्नुहोस्**), fix mistakes, then tap **जाँच भयो, प्रश्न बैंकमा राख्नुहोस्**.
   Do the same for the other sets with **अर्को सेट थप्नुहोस्**.
4. Tap **ड्राफ्ट बनाउनुहोस्**: choose the kind of exam and the total marks, then mix at random
   (**फेरि मिलाउनुहोस्**, 🔄 swap one, 🔒 lock one) or pick by hand.
5. Tap **प्रश्नपत्र बनाउनुहोस्** to get a normal paper to edit and print.

The question bank, mixing and making the paper work without internet.

### Print or send it

1. Tap **पूर्वावलोकन** (preview).
2. Tap **PDF बनाउनुहोस् / प्रिन्ट** and choose a printer, or **Save as PDF**.
3. To send it, share that PDF by Viber or email. The app's own **साझा गर्नुहोस्** (share) button
   sends the paper as plain text.

### Good to know

- There is no need to save: your writing is stored as you type.
- Without internet everything still works. Changes are sent the next time the app is open and online.
- **रो** on a text box turns Roman typing on or off. Turn it off if you use a Nepali keyboard.
- **सेटिङ** (Settings) has your name and profile picture, language (**भाषा / Language**), theme and sync status.

## For developers

React, TypeScript, Vite and Tailwind, with Dexie (IndexedDB) on the device and Supabase for login
and backup. It is a PWA, hosted as static files.

```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # unit tests, including the SQL schema and sync against Postgres (PGlite)
npm run e2e          # Android-sized browser tests (uses /usr/bin/chromium if present)
npm run build        # writes dist/
```

With no `.env.local`, the app has no login and keeps everything on the device.
See [DEPLOY.md](DEPLOY.md) for Supabase, Cloudflare Pages and installing on the phone.

| Path | What |
|---|---|
| `src/domain/templates.ts` | The 13 templates: names, standard instructions, empty content, marks |
| `src/paper/Render.tsx` | The one renderer used by previews, cards and print |
| `src/editors/BlockEditor.tsx` | The form for each template |
| `src/data/presets.json` | CDC patterns for classes 8 and 9. Edit this to correct them |
| `src/translit/` | रोमन → नेपाली (बिटा): rules, word list, suggestions |
| `src/db/`, `src/sync/` | Local database (Dexie) and sync |
| `src/lib/en.ts` | English wording for the interface |
| `src/data/patchNotes.ts` | अद्यावधिक विवरण. The build fails if its version differs from `package.json` |
| `supabase/migrations/` | Database schema with row-level security |

New interface text is written in Nepali inside `t()` and translated in `src/lib/en.ts`; a test
fails if a translation is missing.

## Known limits

- रोमन → नेपाली is beta. The word list is small, and it has not yet been tried with a phone keyboard.
- The class 8 question order and all per-question marks in the CDC presets are unconfirmed.
- Installing and printing have not yet been tried on a real Android phone.
- Sharing from the app sends plain text, not a PDF.
