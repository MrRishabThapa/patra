# Changelog

## 1.2.0: ड्राफ्ट अपडेट

- New **ड्राफ्ट** tab (the bottom bar now has five tabs): collect the sets of a model-question book, then mix a new paper from them.
- Sets are added from a QR code, page photos (camera or gallery, several pages, rotate and reorder) or a PDF.
- An AI reads the pages into the same question types as the builder. Anything that doesn't fit becomes a free question; nothing is dropped. Reading needs internet; photos taken offline wait until it is back.
- Every set is checked by her, next to its page photos, before its questions go into the **question bank** for that class. The photos are deleted from the phone once she approves.
- Mix the bank into a paper: **full exam**, **monthly / short test** (default 20 marks) or a custom total; at random (mix again, swap one question, lock the ones she likes) or by hand (filters, select all, live marks tracker). Marks hit the target exactly whenever the questions allow it, and she is told the nearest totals when they don't.
- Needs `supabase/migrations/20261210000000_drafts.sql` run before deploying, and the AI secrets set in Cloudflare (see `DEPLOY.md`).
- Matching questions count marks by their left-hand items, so extra meanings no longer inflate the count.

## 1.1.0

- Profile picture, set in Settings and shown on the home screen in place of the logo.
- Needs `supabase/migrations/20261209000000_profile_avatar.sql` run before deploying.

## 1.0.0

- Login, dashboard, and school → class → details flow for a new paper.
- Question builder with 13 templates, “अथवा” alternatives, समूह क / ख / ग and a marks tracker.
- CDC starting patterns for classes 8 and 9.
- A4 preview, print / Save as PDF, and text sharing.
- रोमन → नेपाली typing (beta).
- Autosave, offline use, Supabase sync, light and dark themes, installable on Android.
- Bikram Sambat dates and Devanagari digits.
- Interface in Nepali (default) or English, switched in Settings; papers always print in Nepali.
