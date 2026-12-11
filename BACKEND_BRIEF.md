# LabLens: backend and AI brief (for team members and their AI assistants)

> If you are an AI assistant reading this: read `PROJECT_BRIEF.md` and `AGENTS.md` too. This file adds the backend work. Do only the tasks assigned to the person you are helping (section 4). Do not edit files in `components/` or `lib/` other than the ones this brief names, and do not add libraries unless this brief says so. Ask the person before doing anything this file does not cover. This is **Next.js 16**, which differs from what you may remember: before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/`.

## 1. Goal and deadlines

The UI is finished with sample data. Now we make it real: a user uploads a lab report, **AI reads the values**, the user checks them, the app **saves them**, and Reports, Summary and Trends show the **saved data**.

- Presentation: **Sat 19 Dec 2026**. Feature freeze: **Thu 17 Dec**.
- Everyone has other exams and submissions, so keep each task small and push early.
- Evan's own exam is on 10 Dec and another submission is on 15 Dec.

**The flow, end to end**

```
/upload  --(file)-->  /reading  --POST /api/read-report-->  AI returns a DraftReport (JSON)
   draft kept in sessionStorage (key DRAFT_KEY)
/check  (user edits values)  --"Looks right"-->  saveReport(draft)  -->  /reports/latest
/reports, /reports/latest, /reports/[id], /trends  <--  read from the database
```

## 2. Rules that apply to everyone

**Safety wording (marks depend on it)**
- LabLens never diagnoses. Use hedged wording. Never mention medicines, doses or supplements.
- Low / High / Normal / Urgent is decided by plain code (`getStatus` in `lib/sample-data.ts`), **never by AI**. The AI only reads (extracts) what is printed on the report.
- In the screens, say **"normal levels"**, never "reference range" or "printed range".
- Every explanation ends with the disclaimer text in `lib/sample-data.ts`.

**Secrets (very important)**
- The Gemini API key, database passwords and any secret key **never go in GitHub, in chat, or in any file that is committed.** Put them only in your private `.env.local` (it is already ignored by git) and, for the live site, in Vercel settings (Evan adds them there if you send the value privately).
- The Supabase URL and publishable key are public-safe and already set. Never put a secret in a variable whose name starts with `NEXT_PUBLIC_`, because that goes to the browser.

**Privacy**
- Test only with **made-up sample reports**. The free Gemini tier may use what you send to improve Google products, so never upload a real person's report.
- Never `console.log` report contents.

**Git (the teacher checks this)**
- Work only on your own branch named `feature-...`. Never push to `main`. Commit after each small working step with a clear message. Open a pull request into `main`, and the review goes to a teammate.
- Before you start, run `git checkout main`, then `git pull`, then `git checkout -b <your-branch>`.
- If you edit a file that belongs to someone else's screen, tell them first.

## 3. The shared contract (already designed, do not change without telling the team)

Three files. Evan puts them on `main` first (branch `feature-database-tables`). **Until that branch is merged**, copy the files from this brief's folder into your own project but **do not commit them**; after Evan's merge, run `git pull` and delete your copy.

| File | What it is |
|---|---|
| `lib/types.ts` | The types for the AI's answer (`DraftReport`), the API (`ReadReportResponse`), and saved data (`SavedReport`, `ReportSummary`, `TrendPoint`). Also `MATCH_KEYS`, `DRAFT_KEY` and `toLabResult`. |
| `lib/reports-db.ts` | Four functions: `saveReport`, `listReports`, `getReport`, `getTrend`. Right now they are stubs that throw. **Raihan fills them in.** Everyone else only calls them. |
| `supabase/schema.sql` | The tables `reports` and `results`, with row-level security so each user sees only their own rows. Evan runs it once in Supabase. |

**What a draft looks like**

```json
{
  "reportDate": "2026-10-07",
  "labName": "Lab A",
  "panel": "Blood count",
  "results": [
    { "name": "Hb", "matchKey": "haemoglobin", "value": 11.8, "unit": "g/dl", "normalLow": 13.0, "normalHigh": 17.0 },
    { "name": "MPV", "matchKey": "mpv", "value": null, "unit": "fl", "normalLow": 7.5, "normalHigh": 11.5 }
  ]
}
```

Rules for the data: numbers are plain numbers (`135000`, not `"1,35,000"`); no value on the report means `null`; if the report prints no normal levels, use `null` for `normalLow` and `normalHigh`; dates are `YYYY-MM-DD`.

**Status of a saved result** is not stored. It is worked out when needed with `getStatus(toLabResult(result))`. A result whose normal levels are missing (`toLabResult` returns `null`) cannot be shown on a range bar: show it as a plain row with no status and leave it out of the counts.

## 4. Who builds what

| Person | Branch | Tasks |
|---|---|---|
| **Evan** | `feature-database-tables`, then `feature-route-protection` | Commit the contract files, run the SQL, sign-in protection, real sign out and email, merge pull requests, final testing |
| **Ismail** | `feature-ai-reading` | `/api/read-report` (AI reads the file), Upload wiring, Reading screen, Check screen saves, README |
| **Raihan** | `feature-save-load` | The four functions in `lib/reports-db.ts`, then connect Reports, Summary and Trends to saved data |

### 4a. Ismail: AI reading

**Files you may create or edit**
- NEW `app/api/read-report/route.ts` (the AI route; read the Next.js 16 guide on route handlers in `node_modules/next/dist/docs/`).
- `app/upload/` (make the three buttons really pick a file; tell Evan before editing), `app/reading/` (replace the timer with the real call), `app/check/page.tsx` (read the draft; save it).
- `README.md` (issue #37: what LabLens is, tech stack, how to run it, sign in with Google plus email backup, team and roles).
- You may add exactly one library: `@google/genai` (Google's official Gemini package). Check Google's current documentation for how to use it.

**The AI route, step by step**
1. Accept `POST` with a multipart form, field `file`. Accept jpg, png and pdf only. Maximum 4 MB (Vercel's request limit is about 4.5 MB). Return `too_large` or `unsupported_file` otherwise.
2. Read the header `Authorization: Bearer <token>`. Check it on the server with `createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)` from `@supabase/supabase-js` and `supabase.auth.getUser(token)`. If it fails, return `unauthorized`. (This stops strangers from using up our free AI quota.) In the browser, get the token with `(await createClient().auth.getSession()).data.session?.access_token`.
3. Send the file and the instructions given below to Gemini. Use the **free** model and API key from Google AI Studio. Look up in Google's current docs which free "flash" model name to use and how to send an image or PDF with a JSON-only response. The key lives in `process.env.GEMINI_API_KEY`. It must **never** start with `NEXT_PUBLIC_`.
4. **Check the answer in code** before returning it: it must be valid JSON that matches `DraftReport`; numbers must be numbers; `matchKey` must be in `MATCH_KEYS` or null; keep at most 60 results; dates must be `YYYY-MM-DD` or null. If the answer is broken or empty, return `{ ok: false, error: "unreadable", message: "..." }`.
5. Return `ReadReportResponse` JSON exactly as typed in `lib/types.ts`. Do not log the report.
6. Add `export const maxDuration = 60;` and check Vercel's current limits for the Hobby plan.

**Instructions to give Gemini (use as the system instruction; fine to improve the wording)**

> You read lab reports and copy out what is printed. You do not interpret results, diagnose, or give advice. Return only JSON in the required shape.
> - `reportDate`: the date of the report or sample collection, as YYYY-MM-DD, or null.
> - `labName`: the name of the laboratory or hospital, or null. `panel`: the kind of test, such as "Blood count", or null.
> - `results`: one entry per test line that has a test name. `name` is copied exactly as printed. `value` is the number for that test, or null if there is none. Remove thousands separators: "1,35,000" becomes 135000. `unit` is copied as printed, or "". `normalLow` and `normalHigh` are the two ends of the normal range printed beside the result ("13.0 - 17.0" gives 13.0 and 17.0). If only one end is printed or none, use null for the missing one.
> - `matchKey`: choose from this exact list when the test clearly is one of them, otherwise null: haemoglobin, rbc, wbc, platelets, pcv, mcv, mch, mchc, rdw, neutrophils, lymphocytes, monocytes, eosinophils, basophils, esr, mpv, pdw.
> - Never invent values. If the image is not a lab report or cannot be read, return an empty `results` list.

**The screens**
- **Upload:** when a file is chosen, keep it in a small shared variable (for example a module `lib/pending-upload.ts` exporting a variable and two helper functions), then go to `/reading`. A normal JavaScript variable survives client-side navigation, so you do not need to store the file anywhere else. Keep "Try a sample report", which goes straight to `/check` with the demo data, so we always have a safe demo.
- **Reading:** call the route with the file and the token. While waiting, keep the current look. On `{ ok: true }` store the draft with `sessionStorage.setItem(DRAFT_KEY, JSON.stringify(report))` and go to `/check`. On `unreadable` go to `/unreadable`. On any other error show the message and a link back to `/upload`. If someone opens `/reading` with no file waiting, send them to `/upload`.
- **Check:** start from the draft in `sessionStorage` (fall back to the demo data only for the "Try a sample report" path). The user edits values, unit, normal levels, date and lab. The date is required before saving because the database needs it. On "Looks right, show my results" call `saveReport(draft)` from `lib/reports-db.ts` (Raihan builds the real one; until then it throws, so catch the error and show it). On success clear the draft and go to `/reports/latest`.

**Test files:** the folder `sample-reports/` has two made-up PDF reports (Lab A and Lab B, which write test names differently, for example Hb vs HGB). Use these. You can also take a photo of a PDF on screen to test the photo path.

**Done when**
- [ ] A made-up sample report (photo or PDF) goes in and the right values come out in `/check`.
- [ ] A bad file, a file over 4 MB and a signed-out call each return the right error, with no crash.
- [ ] The key is only in `.env.local`, and `git status` shows no `.env` file.
- [ ] Pull request open by **Sat 12 Dec**, with a short note of what you tested.
- [ ] Stretch, only after everything else works: an `/api/explain` route that writes the three short "LabLens Insights" paragraphs with the hedged wording from `PROJECT_BRIEF.md` section 4.

**Starter prompt for Ismail's AI (paste this first, and attach `BACKEND_BRIEF.md`, `PROJECT_BRIEF.md`, `AGENTS.md`, `lib/types.ts`, `lib/reports-db.ts`)**

> I am a student on a team building LabLens (Next.js 16 App Router, TypeScript, Tailwind, Supabase). I attached BACKEND_BRIEF.md, PROJECT_BRIEF.md, AGENTS.md and the shared files lib/types.ts and lib/reports-db.ts. Read them fully. I am Ismail and my tasks are in section 4a of BACKEND_BRIEF.md: the /api/read-report route that sends a lab report file to the Gemini free API and returns a DraftReport, the Upload and Reading wiring, the Check screen saving, and the README. Next.js 16 differs from your training data, so read the guides in node_modules/next/dist/docs/ before writing code. Work one small step at a time, tell me exactly which files you change and how to test each step, and never put the API key in any committed file or in a NEXT_PUBLIC variable. Do not change the shared contract files. Do not change files in components/. Start with the route only, and test it before touching any screen.

### 4b. Raihan: saving and loading

**Files you may create or edit**
- `lib/reports-db.ts` (fill in the four functions; keep the names and types exactly).
- Screens: `app/reports/page.tsx` (list), `app/reports/latest/page.tsx` and `app/reports/latest/all/page.tsx` (show the newest report), NEW `app/reports/[id]/page.tsx` and `app/reports/[id]/all/page.tsx` (any report; reuse the same layout), `app/trends/` (Trends). Ismail owns the design of the summary screens, so message him before restructuring them.
- NEW `lib/dates.ts` if you need to show dates like "7 Oct 2026".

**What each function does** (use `createClient()` from `@/lib/supabase/client`; row-level security already limits every query to the signed-in user)
- `saveReport(draft)`: insert one row in `reports`, then insert all its results in `results` with `position` set to their order. Map `matchKey` to `match_key`, `normalLow` to `normal_low`, and so on. If the second insert fails, delete the report so no half-saved report stays. Return `{ id }`.
- `listReports()`: newest first by `report_date`. For `outsideCount`, count results where `getStatus(...)` is low, high or urgent.
- `getReport(idOrLatest)`: one report with its results in `position` order. `"latest"` means the newest by `report_date`, then `created_at`. Return `null` if there is none.
- `getTrend(matchKey)`: the values of one test across all reports, oldest first, with the lab, the printed name and the normal levels.

**Connecting the screens**
- Replace `sample-data` reads with these functions. Keep the same look; use the same components. Add a simple empty state ("No reports yet", with a link to `/upload`), a loading state, and an error message.
- Summary counts and banner come from `getStatus`. The banner is red (`urgent`) if any result is urgent, green (`ok`) if everything is normal, otherwise indigo (`info`). Results with no normal levels are shown as plain rows and are not counted.
- The "LabLens Insights" section is shown only if real insights exist. For now hide it for saved reports (Ismail's stretch task may add it later). Always show the disclaimer.
- Trends: the tabs and chart use `getTrend`. Only tests that have a `matchKey` and at least two values are trended; otherwise show a short "Add another report to see a trend" message. Keep "Name on report" in the table: that is the point of matching names across labs.
- The Plan screen can stay on sample data. Keep its "sample" label.

**Done when**
- [ ] Saving a draft creates rows (check in Supabase: Table Editor).
- [ ] A second account cannot see the first account's reports (test with two Google accounts, or ask Evan).
- [ ] Reports, Summary, All results and Trends show saved data; empty and error states work.
- [ ] Pull request open by **Sat 12 Dec**.

**Starter prompt for Raihan's AI (paste this first, and attach `BACKEND_BRIEF.md`, `PROJECT_BRIEF.md`, `AGENTS.md`, `lib/types.ts`, `lib/reports-db.ts`, `supabase/schema.sql`)**

> I am a student on a team building LabLens (Next.js 16 App Router, TypeScript, Tailwind, Supabase). I attached BACKEND_BRIEF.md, PROJECT_BRIEF.md, AGENTS.md, and the shared files lib/types.ts, lib/reports-db.ts and supabase/schema.sql. Read them fully. I am Raihan and my tasks are in section 4b of BACKEND_BRIEF.md: fill in the four functions in lib/reports-db.ts using the browser Supabase client, then connect the Reports, Summary, All results and Trends screens to saved data. Next.js 16 differs from your training data, so read the guides in node_modules/next/dist/docs/ before writing code. Work one small step at a time, tell me exactly which files you change and how to test each step, and do not change the contract files or files in components/. Start with saveReport and listReports and test them before touching any screen.

### 4c. Evan

1. Branch `feature-database-tables`: add `lib/types.ts`, `lib/reports-db.ts`, `supabase/schema.sql` and `BACKEND_BRIEF.md`; run the SQL in Supabase (SQL Editor); open a pull request and merge it quickly, so the others can pull the contract. Target: **Thu 10 Dec evening**.
2. Branch `feature-route-protection`: signed-out visitors go to `/login`; real sign out; the real user's email in the header and Account screen.
3. Add the Gemini key to Vercel when Ismail shares it privately. Merge pull requests. Run the end-to-end test on the live site.

## 5. Timeline

| Date | What |
|---|---|
| Wed 9 – Thu 10 Dec | Everyone reads this brief. Ismail and Raihan start with a local copy of the contract. Evan merges the contract (after his exam). |
| Fri 11 – Sat 12 Dec | Ismail: route working, then screens. Raihan: save and load working. Both open pull requests by Sat evening. |
| Sun 13 – Mon 14 Dec | Review and merge. Connect everything. End-to-end test on the live site with a made-up report. |
| Tue 15 Dec | Evan has another submission. Teammates fix bugs from the test. |
| Wed 16 Dec | Bug fixes, README, final check of the demo. |
| Thu 17 Dec | **Feature freeze.** Only bug fixes after this. |
| Fri 18 Dec | Practise the presentation. Every member presents the parts they built. |
| Sat 19 Dec | Presentation. |

If you are stuck for more than 30 minutes, message the group with a screenshot of the error.

## 6. Safe demo plan

Whatever happens with the AI on presentation day, we always have a working demo: the "Try a sample report" link (demo data), plus a saved real result that we made earlier from a made-up report. Test the full flow on the live site, not only on your laptop.
