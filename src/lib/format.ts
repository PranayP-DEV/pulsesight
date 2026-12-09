/** Shared keyboard focus ring utility for interactive controls. */
export const FOCUS_RING_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700";

/** Formats numeric metrics with optional unit prefix/suffix (USD, %, or custom). */
export function formatMetricValue(value: number, unit?: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return formatted;
  if (unit === "USD") return `$${formatted}`;
  if (unit === "%") return `${formatted}%`;
  return `${formatted} ${unit}`;
}
