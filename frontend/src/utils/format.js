/** Formatting helpers. */

export const currency = (value) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

export const pct = (value) => `${value.toFixed(1)}%`;

export const date = (isoString) =>
  new Date(isoString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
