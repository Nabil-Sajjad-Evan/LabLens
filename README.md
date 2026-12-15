# LabLens

LabLens helps patients and caregivers read, verify, and track blood count and laboratory reports in plain language. Upload a PDF or photo of a lab report, review the extracted values against reference ranges, and keep your reports organized over time.

> **Disclaimer:** LabLens transcribes and organizes printed laboratory values for personal tracking. It does not provide medical advice, diagnosis, or treatment recommendations. Always consult a qualified healthcare professional about your results.

## Features

- **Report Upload (`/upload`):** Upload a PDF, JPG, or PNG lab report (up to 4 MB) or try a pre-filled sample report.
- **AI Report Reading (`/reading` & `POST /api/read-report`):** Uses Google Gemini (`@google/genai`) with structured JSON output to extract the report date, laboratory name, panel title, test values, units, normal ranges, and canonical blood-count match keys without inventing data.
- **Human-in-the-Loop Verification (`/check`):** Review, edit, or add extracted rows before saving your report.
- **Authentication & Storage:** Google sign-in and user data managed via Supabase.

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Auth & Database:** Supabase (`@supabase/supabase-js`)
- **AI Extraction:** Google Gemini API (`@google/genai`)

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install