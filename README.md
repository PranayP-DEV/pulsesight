# PulseSight

**PromptWars Challenge Theme:** Challenge 2: Intelligence & Prediction — Make Data Think

## What It Does
PulseSight fuses raw quantitative CSV time-series data with unstructured operational logs, runs deterministic z-score anomaly detection and 14-day trend forecasting, simulates real-time What-If interventions, and uses the Google Gemini API (Structured Outputs) to correlate root causes and generate prioritized action plans.

## Google Tools Used
- **Google Antigravity** (primary development environment)
- **Google Gemini API** via `@google/genai` & **Google AI Studio**

## Local Setup
1. Copy `.env.example` to `.env.local` and add your `GEMINI_API_KEY`.
2. Run `npm install`
3. Run `npm run dev`

## Running Tests
Run `npm test` to execute the Vitest unit, integration, and accessibility test suite.
