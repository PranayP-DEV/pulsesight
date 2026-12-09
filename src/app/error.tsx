"use client";

import { FOCUS_RING_CLASS } from "@/lib/format";

export interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global Next.js App Router error boundary with accessible recovery action.
 */
export default function GlobalError({
  error,
  reset,
}: ErrorBoundaryProps): React.JSX.Element {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <section
        aria-labelledby="error-heading"
        role="alert"
        className="rounded-xl border border-rose-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase">
          Runtime Recovery
        </p>
        <h1
          id="error-heading"
          className="mt-2 text-2xl font-bold text-slate-900"
        >
          Something went wrong rendering PulseSight
        </h1>
        <p className="mt-2 text-sm text-slate-700">
          {error.message || "An unexpected client rendering error occurred."}
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={reset}
            className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 ${FOCUS_RING_CLASS}`}
          >
            Try again
          </button>
        </div>
      </section>
    </div>
  );
}
