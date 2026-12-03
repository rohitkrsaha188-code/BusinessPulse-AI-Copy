const INR = "₹";

export function formatCurrency(val: number | null | undefined): string {
  if (val === null || val === undefined) return "N/A";
  if (Math.abs(val) >= 10_000_000) return `${INR}${(val / 10_000_000).toFixed(2)} Cr`;
  if (Math.abs(val) >= 100_000)   return `${INR}${(val / 100_000).toFixed(2)} L`;
  if (Math.abs(val) >= 1_000)     return `${INR}${(val / 1_000).toFixed(1)}K`;
  return `${INR}${val.toFixed(2)}`;
}

/** Short version for chart axis ticks */
export function formatCurrencyShort(val: number): string {
  if (Math.abs(val) >= 10_000_000) return `${INR}${(val / 10_000_000).toFixed(1)}Cr`;
  if (Math.abs(val) >= 100_000)    return `${INR}${(val / 100_000).toFixed(1)}L`;
  if (Math.abs(val) >= 1_000)      return `${INR}${(val / 1_000).toFixed(0)}K`;
  return `${INR}${val.toFixed(0)}`;
}

export function formatPercent(val: number | null | undefined): string {
  if (val === null || val === undefined) return "N/A";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1)}%`;
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined) return "N/A";
  return new Intl.NumberFormat("en-IN").format(Math.round(val));
}

export function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
