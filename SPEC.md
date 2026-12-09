# SPEC.md — PulseSight (PromptWars Challenge 2: Intelligence & Prediction)

## 1. Objective
Build PulseSight, an operational intelligence and prediction web app that ingests two disconnected sources—(A) quantitative CSV time-series data and (B) unstructured qualitative logs/notes—detects statistical anomalies, forecasts future values with confidence intervals, simulates real-time "What-If" interventions, and uses the Google Gemini API (Structured Outputs) to correlate root causes and generate prioritized action plans.

## 2. Hard Constraints
- Stack: Next.js (App Router), TypeScript (strict: true, noUncheckedIndexedAccess: true), Tailwind CSS, Zod, @google/genai (NEVER @google/generative-ai), Vitest, React Testing Library.
- Zero heavy dependencies: Write custom pure-TS CSV parser and pure SVG charts. Keep total repo size under 1 MB.
- Single Git branch (`main`) only. Deployed on Vercel.
- Zero login walls. Must work immediately via 3 built-in 1-click scenarios plus custom CSV/text input.

## 3. Milestones

### Milestone 1: Pure Domain Engine & Security (`src/lib/`)
1. `src/lib/schemas.ts`: Zod schemas for `AnalyzeRequestSchema` (datasetName, csvText <= 200k chars, unstructuredNotes <= 50k chars, horizonDays 3..30) and `IntelligenceOutputSchema` (executiveSummary, crossSourceCorrelations[], riskForecast, recommendedActions[]).
2. `src/lib/parser.ts`: Pure TS RFC-4180 CSV parser (`date,value,category?`) + formula-injection sanitizer (`=`, `+`, `-`, `@`, `\t`, `\r`).
3. `src/lib/analytics.ts`: Mean, std dev, 7-point moving average, z-score anomaly detection (`|z| >= 2.0` warning, `>= 2.8` critical), least-squares linear regression 14-day forecast with 95% confidence bounds, and pure `simulateWhatIf(forecast, improvementPercent)`.
4. `src/lib/cache.ts`: Bounded in-memory SHA-256 LRU cache (50 entries) + sliding-window IP rate limiter (20 req / 60s).
5. `src/lib/gemini.ts`: Official `@google/genai` (`GoogleGenAI`) using `process.env.GEMINI_API_KEY`, sending only the compact statistical digest + notes with `responseMimeType: "application/json"` and `responseSchema`. Validate via Zod; fall back gracefully to deterministic intelligence (`mode: "deterministic-fallback"`) on any API/quota error.
6. `src/lib/demo-datasets.ts`: 3 tiny (~25-row) paired CSV + unstructured log scenarios (E-Commerce Revenue Shock, SaaS Churn Surge, Logistics Delay Cascade).

### Milestone 2: Hardened API & Headers
1. `next.config.ts`: Add `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `Content-Security-Policy`.
2. `src/app/api/analyze/route.ts`: Reject >250 KB (413), enforce rate limit (429), validate via Zod (400, no stack traces), check SHA-256 cache, run pipeline, return `{ analytics, intelligence, meta }`.

### Milestone 3: Accessible UI (`src/components/` & `src/app/`)
1. Semantic HTML5 landmarks, Skip-to-content link, strict `h1`/`h2`/`h3` hierarchy, WCAG AA+ contrast, visible keyboard focus rings.
2. `DataInputPanel.tsx`: 3 one-click scenario buttons, labeled CSV file upload, CSV + unstructured notes textareas, submit button with loading state.
3. `ForecastChart.tsx`: Pure responsive SVG chart (historical + anomalies + 14-day forecast + 95% CI band) with `role="img"`, dynamic `aria-label`, and keyboard-accessible Chart / Semantic `<table>` toggle.
4. `WhatIfSimulator.tsx`: Accessible range slider (-30% to +40%) recalculating forecast live client-side.
5. `AnomalyFeed.tsx` & `ActionPlanPanel.tsx`: Cross-linked anomalies, risk score meter, and prioritized action cards inside `aria-live="polite"`.

### Milestone 4: Tests (`tests/`)
1. `tests/parser.test.ts`: CSV edge cases + formula-injection security tests.
2. `tests/analytics.test.ts`: Z-score, regression slope, forecast bounds, What-If math.
3. `tests/api-analyze.test.ts`: Mocked Gemini 200, cache hit, 400, 413, 429, deterministic fallback.
4. `tests/accessibility.test.tsx`: Skip link, landmarks, labeled controls, Chart/Table toggle, `aria-live`.

## 4. Definition of Done
- `npm run lint` passes (0 warnings/errors).
- `npm test` passes 100% (>80% coverage on `src/lib/`).
- `npm run build` passes cleanly.
- Playwright confirms 0 console errors on desktop and mobile viewports.
