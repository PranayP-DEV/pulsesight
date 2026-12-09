# PROJECT_RULES.md

## 1. Core Stack (Do Not Deviate)
- Framework: Next.js (App Router) + TypeScript (strict: true, noUncheckedIndexedAccess: true)
- Styling: Tailwind CSS (high-contrast WCAG AA+ tokens, prefers-reduced-motion)
- AI Engine: Google Gemini API via @google/genai (NEVER @google/generative-ai), called ONLY inside Next.js API routes
- Validation: Zod (strict request + Gemini JSON output validation)
- Charts & CSV: Custom pure-TS CSV parser + pure SVG charts (zero heavy libraries; keep repo < 1 MB)
- Testing: Vitest + React Testing Library + @vitest/coverage-v8
- Deployment: Vercel

## 2. Antigravity Workflow Rules
- Follow Karpathy's Guidelines: smallest working diff, no speculative abstractions, no unused files.
- Always use Context7 MCP to verify Next.js App Router, Tailwind, and @google/genai docs before coding.
- Cap Ralph Loop at 3-5 retry iterations per task. Stop and summarize if stuck.

## 3. PromptWars 6-Parameter Checklist
- Code Quality: Zero `any`, modular src/lib/, src/components/, src/app/api/, zero ESLint warnings.
- Security: GEMINI_API_KEY server-side only, Zod validation, CSV formula-injection sanitizer, 250 KB payload cap (413), IP rate limit (429), CSP + security headers in next.config.ts.
- Efficiency: Compute stats/anomalies locally first, send compact digest to Gemini in 1 Structured Output call, SHA-256 LRU cache on /api/analyze.
- Testing: Unit + API integration + accessibility tests via `npm test` (>80% coverage on src/lib/).
- Accessibility: Skip link, semantic landmarks, aria-live="polite", keyboard focus rings, SVG role="img" + semantic <table> data toggle.
- Alignment: Challenge 2: Intelligence & Prediction — Make Data Think.

## 4. Git Hygiene
- Commit directly to `main` only. Never create or push secondary branches.
