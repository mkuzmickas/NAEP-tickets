const cad = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(value: number): string {
  return cad.format(value);
}

export function formatPct(value: number, fractionDigits = 2): string {
  return `${value.toFixed(fractionDigits)}%`;
}

/**
 * Abbreviated currency for overview surfaces where the exact dollar
 * value is one hover / one detail-page click away. $16,860,189.96 ->
 * "$16.86M", $873,807.46 -> "$873.8K", $42.50 -> "$43". Keeps vendor
 * cards and summary strips readable at a glance without sacrificing
 * magnitude.
 *
 * Preserves the sign so a negative input reads "-$1.2M".
 */
export function formatMoneyShort(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

/** Same as formatMoneyShort but renders a leading "+" on positive
 *  values, so variance-style readouts read "+$1.2M" / "-$340K" / "$0".
 *  Zero is rendered without a sign. */
export function formatMoneyShortSigned(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 0.5) return '$0';
  const base = formatMoneyShort(value);
  return value > 0 ? `+${base}` : base;
}
