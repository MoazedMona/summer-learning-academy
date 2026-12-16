# Summer Learning Academy
A responsive learning app for Years 5–6 and Years 9–10, with adaptive practice, hints, memory warm-ups and daily achievements.

## Progress and privacy
Learning history is retained in device-local browser storage. Optional Family Progress sync shares only aggregated completed-question counts, outcome counts and topic levels with a paired parent's device. Written answers, working, full questions and personal school reports are not sent to the database. Pairing codes are private and must never be committed to this public repository. The Supabase publishable key included in the browser configuration is public; it is not a database administrator key.

## Hosting
Deploy the main branch root using GitHub Pages. No local installation or build step is required. Optional online synchronization needs a separately configured Supabase database with private tables and token-checked functions. Do not upload local learning-history backups, private setup codes or secret keys to GitHub.
