import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulseSight | Operational Intelligence & Forecast Workbench",
  description:
    "Correlate quantitative time-series data with unstructured operational logs to detect anomalies, forecast risk, and simulate What-If interventions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-indigo-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-indigo-900"
        >
          Skip to main content
        </a>

        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-700 text-white"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 12h4l3-7 4 14 3-7h4" />
                </svg>
              </div>
              <div>
                <p className="text-base font-bold tracking-tight text-slate-900">
                  PulseSight
                </p>
                <p className="text-xs font-medium text-slate-700">
                  Intelligence &amp; Prediction Engine
                </p>
              </div>
            </div>
            <p className="text-xs font-medium text-slate-700">
              Cross-Source Anomaly Detection &bull; 95% CI Forecasting &bull; What-If Simulation
            </p>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white py-4">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-700 sm:px-6 lg:px-8">
            <p>PulseSight Operational Intelligence Workbench</p>
            <p>WCAG 2.1 AA+ Accessible &bull; Local Statistical Engine + Gemini Structured Outputs</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
