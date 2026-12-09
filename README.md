# PulseSight

**PromptWars Challenge 2: Intelligence & Prediction — "Make Data Think"**

PulseSight fuses quantitative CSV time-series data with unstructured operational logs to detect statistical anomalies, project linear forecasts with 95% confidence bounds, and simulate client-side "What-If" interventions. Using Google Gemini Structured Outputs (`@google/genai`) with deterministic fallback, it links outliers to qualitative root causes and generates prioritized action plans.

- **Live Demo:** https://pulsesight-ashy.vercel.app
- **GitHub Repository:** https://github.com/PranayP-DEV/pulsesight

---

## Architecture & Pipeline

1. **RFC-4180 CSV Parser & Sanitizer (`src/lib/parser.ts`)**
   Parses `date,value,category?` inputs (`parseRfc4180Rows`, `parseTimeSeriesCsv`) with BOM stripping, quoted-field handling, `Date.parse` and finite-number checks (minimum 3 rows), and CWE-1236 formula-injection neutralization (`sanitizeCsvCell` on `=`, `+`, `-`, `@`, `\t`, `\r`).
2. **Statistical Engine & What-If Simulator (`src/lib/analytics.ts`)**
   Computes mean, sample standard deviation, 7-point trailing moving average, z-score anomalies (`|z| >= 2.0` warning, `|z| >= 2.8` critical), least-squares linear regression forecasts (3–30 day horizon, default 14) with 95% prediction intervals, and pure client-side `simulateWhatIf`.
3. **Hardened API, Cache & Rate Limiter (`src/lib/cache.ts`, `src/app/api/analyze/route.ts`)**
   Enforces a 250 KB payload cap, per-IP sliding-window rate limiting (`analyzeRateLimiter`), Zod validation, `maxDuration = 30`, and a bounded 50-entry SHA-256 LRU cache (`analysisCache`) returning `X-Cache: HIT` or `X-Cache: MISS`.
4. **Structured AI Synthesis & Fallback (`src/lib/gemini.ts`, `src/lib/fallback.ts`, `src/lib/schemas.ts`)**
   Calls `GoogleGenAI` (`@google/genai`, `gemini-3.5-flash-lite`, 25s timeout) server-side with only the compact statistical digest and clipped notes (`<= 12,000` chars), enforcing `responseMimeType: "application/json"`, `responseSchema`, and `IntelligenceOutputSchema` Zod validation. Falls back to `deterministic-fallback` (`src/lib/fallback.ts`) when `GEMINI_API_KEY` is absent or an API/validation error occurs.

---

## Key Features (Challenge 2)

- **Zero-Login Workbench & 1-Click Scenarios (`src/lib/demo-datasets.ts`, `src/components/DataInputPanel.tsx`):** Auto-loads on mount with 3 built-in 25-row scenarios (*E-Commerce Revenue Shock*, *SaaS Churn Surge*, *Logistics Delay Cascade*) plus CSV file upload (up to 200 KB) and custom CSV/notes input.
- **Pure SVG Interactive Forecast Chart (`src/components/ForecastChart.tsx`):** Plots historical values, 7-point moving average, distinct warning/critical anomaly markers, 95% confidence band, linear forecast, and What-If overlay with keyboard/mouse inspection tooltips.
- **Zero-API-Call What-If Simulator (`src/components/WhatIfSimulator.tsx`):** Interactive `-30%` to `+40%` range slider with `-15%`, `0%`, `+15%`, `+30%` presets and Reset button recalculating projected deltas purely client-side.
- **Root-Cause Anomaly Feed (`src/components/AnomalyFeed.tsx`):** Pairs detected z-score outliers with matching qualitative log clues and confidence levels, with a clean empty-anomaly state.
- **Executive Action Plan (`src/components/ActionPlanPanel.tsx`):** Displays executive summary, risk score (`0–100`), model provenance badge (`Gemini AI` vs `Deterministic Fallback`), cache status (`HIT` / `MISS`), and ranked `P0`/`P1`/`P2` action cards with `role="progressbar"` confidence indicators.

---

## Security & Performance

- **Payload Cap:** Rejects requests exceeding `250 * 1024` bytes (250 KB) with HTTP `413`.
- **Rate Limiting:** Sliding-window per-IP limiter (`20` requests per `60s`) returning HTTP `429` with `Retry-After`.
- **Input & Output Validation:** Strict Zod schemas (`AnalyzeRequestSchema`, `IntelligenceOutputSchema`) returning HTTP `400` field errors without stack traces.
- **Server-Only Secrets:** `GEMINI_API_KEY` is read strictly on the server inside `src/lib/gemini.ts`.
- **Security Headers (`next.config.ts`):** Sets `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Minimal Dependency Footprint:** Production dependencies are limited to `next`, `react`, `react-dom`, `zod`, and `@google/genai` (zero external chart or CSV libraries).

---

## Accessibility (WCAG 2.1 AA)

- **Navigation & Landmarks:** Skip-to-main-content link (`#main-content`), semantic `<header>`, `<main>`, `<section>`, and `<footer>` landmarks, and structured heading hierarchy.
- **Chart / Table Dual View:** 1-click `aria-pressed` toggle switching between the accessible SVG (`role="img"`, `aria-label`, `<title>`, `<desc>`) and a semantic HTML `<table>` (`<caption>`, `<th scope="col">`).
- **Contrast & Focus:** High-contrast `slate-50` / `white` / `slate-900` / `slate-700` / `indigo-700` palette with visible `focus-visible` rings on all interactive controls.
- **Forms & Live Regions:** Explicit `<label htmlFor>`, `aria-describedby`, `aria-invalid`, `role="alert"` error banners, `aria-live="polite"` status/simulator regions, `role="progressbar"` confidence meters, and `@media (prefers-reduced-motion: reduce)` in `src/app/globals.css`.

---

## Verification & Test Coverage

| Check | Command | Verified Result |
| --- | --- | --- |
| Unit, API & A11y Tests | `npm test` | Passed — 5 suites, 28/28 tests (`tests/parser.test.ts`, `tests/analytics.test.ts`, `tests/cache-fallback.test.ts`, `tests/api-analyze.test.ts`, `tests/accessibility.test.tsx`) |
| Domain Coverage (`src/lib/`) | `npm run test:coverage` | Passed — 93.11% statements, 72.18% branches, 92.06% functions, 93.85% lines |
| TypeScript Strict Check | `npx tsc --noEmit` | Passed — exit 0 (`strict: true`, `noUncheckedIndexedAccess: true`) |
| ESLint | `npm run lint` | Passed — exit 0 (0 errors, 0 warnings) |
| Production Build | `npm run build` | Passed — exit 0 (`/` static, `/api/analyze` dynamic) |

---

## Local Setup

```bash
git clone https://github.com/PranayP-DEV/pulsesight.git
cd pulsesight
npm install
```

Copy `.env.example` to `.env.local` and set your key (optional — when `GEMINI_API_KEY` is omitted, `/api/analyze` automatically uses `deterministic-fallback`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Start the development server:

```bash
npm run dev
```
