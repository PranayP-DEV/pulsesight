import Link from "next/link";
import { FOCUS_RING_CLASS } from "@/lib/format";

/**
 * Accessible 404 Not Found page with a direct link back to the workbench.
 */
export default function NotFound(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <section
        aria-labelledby="not-found-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <p className="font-mono text-xs font-semibold tracking-wide text-indigo-700 uppercase">
          HTTP 404
        </p>
        <h1
          id="not-found-heading"
          className="mt-2 text-2xl font-bold text-slate-900"
        >
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-700">
          The requested route does not exist in PulseSight. Return to the main intelligence workbench to analyze time-series data.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className={`inline-flex min-h-9 items-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 ${FOCUS_RING_CLASS}`}
          >
            Back to Workbench
          </Link>
        </div>
      </section>
    </div>
  );
}
