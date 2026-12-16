# LabLens: AI Lab Report Explainer and Tracker

LabLens helps patients and caregivers read, verify, and track blood count and laboratory reports in plain language. Upload a PDF or photo of a lab report, review the extracted values against reference ranges, and keep your reports organized over time.

**Live site:** https://lablens-gamma.vercel.app

> **Disclaimer:** LabLens transcribes and organizes printed laboratory values for personal tracking. It does not provide medical advice, diagnosis, or treatment recommendations. Always consult a qualified healthcare professional about your results.

## Team

CSE 327, Section 7, Group 1

- Nabil Sajjad Evan (`Nabil-Sajjad-Evan`)
- A.M. Ismail (`ananto-pt`)
- MD Raihan (`raiyannn`)

## Features

- **Report Upload (`/upload`):** Take a photo, choose a photo, or choose a PDF (JPG, PNG or PDF, up to 4 MB), or try a pre-filled sample report.
- **AI Report Reading (`/reading`, `POST /api/read-report`):** Uses Google Gemini (`@google/genai`) on the server with structured JSON output to extract the report date, laboratory name, panel title, test values, units, and normal ranges, without inventing data.
- **Human-in-the-Loop Check (`/check`):** Review, edit, or add the extracted rows before saving.
- **Plain-language status:** Each result is marked Low, High, Normal or Urgent. This is calculated in code from the normal range, never by the AI.
- **Saved reports (`/reports`):** Your reports are saved to your account, with a summary and an all-results view for each report.
- **Trends (`/trends`):** Charts of a result over time, matched across different labs.
- **Authentication:** Google sign-in and email with password, through Supabase. Pages that need an account are protected.
- **Privacy:** Reports are private to your account (row-level security in the database). Uploaded files are not stored. You can delete your account and all your reports from the Account page (`/account`).

Note: Google sign-in is limited to approved test users while the app is in testing mode. Email and password sign-in works for anyone.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling and charts:** Tailwind CSS v4, Recharts
- **Auth and database:** Supabase (Auth and PostgreSQL with row-level security) using `@supabase/ssr` and `@supabase/supabase-js`
- **AI extraction:** Google Gemini API (`@google/genai`), called only from the server
- **Hosting:** Vercel (redeploys on every merge to `main`)

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a file named `.env.local` in the project folder with these names (ask a team member for the values; never commit this file or share the values publicly):

   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   GEMINI_API_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   ```

   `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are server-only secrets and must never start with `NEXT_PUBLIC_`.

3. Start the app:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000

4. Useful checks:

   ```bash
   npm run lint
   npm run build
   ```

## Git workflow

`main` always holds the complete, working project. Each feature is built on its own `feature-...` branch and merged into `main` through a reviewed pull request. Nothing is pushed directly to `main`.

## Project updates

Bi-weekly progress notes are in `docs/project-updates/`.

## Testing

Automated unit tests use [Vitest](https://vitest.dev). They cover the status logic (`getStatus`, `markerPosition`), the report data mapping (`toLabResult`) and the date helpers.

```bash
npm test
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, a type check and these tests on every pull request and every push to `main`.

When testing the AI features, use only made-up sample reports. Do not upload real personal medical data.
