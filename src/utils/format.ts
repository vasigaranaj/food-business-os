/** Round to exact penny (2 decimal places) avoiding -0 */
export function roundPenny(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatMoney(
  value: number,
  options?: { currency?: string; compact?: boolean; signed?: boolean }
): string {
  const currency = options?.currency ?? 'USD';
  const safe = Number.isFinite(value) ? roundPenny(value) : 0;
  const abs = Math.abs(safe);

  if (options?.compact && abs >= 10000) {
    const sign = safe < 0 ? '−' : options?.signed && safe > 0 ? '+' : '';
    const symbol = currencySymbol(currency);
    if (abs >= 1_000_000) {
      return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    }
    return `${sign}${symbol}${(abs / 1000).toFixed(1)}k`;
  }

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);

  if (safe < 0) return `−${formatted}`;
  if (options?.signed && safe > 0) return `+${formatted}`;
  return formatted;
}

export function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? '$';
  } catch {
    return '$';
  }
}

export function formatPct(value: number, digits = 1, signed = false): string {
  if (!Number.isFinite(value)) return '0.0%';
  const abs = Math.abs(value).toFixed(digits);
  if (value < 0) return `−${abs}%`;
  if (signed && value > 0) return `+${abs}%`;
  return `${abs}%`;
}

export function formatCents(dollarsOfRevenue: number): string {
  if (!Number.isFinite(dollarsOfRevenue)) return '0.0¢';
  const cents = dollarsOfRevenue * 100;
  return `${cents.toFixed(1)}¢`;
}

export function formatNum(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPayback(months: number | null): string {
  if (months === null || !Number.isFinite(months) || months <= 0) return 'Never';
  if (months > 240) return '20+ yrs';
  const wholeMonths = Math.floor(months);
  const days = Math.round((months - wholeMonths) * 30);
  if (wholeMonths === 0) return `${Math.max(1, days)} days`;
  if (days === 0) return `${wholeMonths} mo`;
  return `${wholeMonths} mo ${days}d`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
