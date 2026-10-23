export type MoneyInput = number | string | { toString(): string } | null | undefined;

const MAX_SAFE_CENTS = BigInt(Number.MAX_SAFE_INTEGER);
const DECIMAL_PATTERN = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;

function toDecimalString(value: MoneyInput): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toString() : null;
  }
  if (typeof value === "string") return value.trim();
  if (typeof value === "object" && typeof value.toString === "function") {
    const raw = value.toString();
    return raw === "[object Object]" ? null : raw;
  }
  return null;
}

export function toCents(value: MoneyInput): number | null {
  const raw = toDecimalString(value);
  if (!raw) return null;

  const match = DECIMAL_PATTERN.exec(raw);
  if (!match) return null;

  const negative = match[1] === "-";
  const whole = match[2] ?? "0";
  const fraction = match[3] ?? match[4] ?? "";
  const centsPart = (fraction + "00").slice(0, 2);
  const roundingDigit = fraction[2] ?? "0";

  let cents = BigInt(whole) * 100n + BigInt(centsPart);
  if (roundingDigit >= "5") cents += 1n;
  if (negative) cents = -cents;

  if (cents > MAX_SAFE_CENTS || cents < -MAX_SAFE_CENTS) return null;
  return Number(cents);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function centsToDecimalString(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("Money amount is outside the safe range");
  }

  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function roundMoney(value: MoneyInput): number {
  const cents = toCents(value);
  return cents === null ? NaN : fromCents(cents);
}

export function sumCents(values: readonly MoneyInput[]): number {
  return values.reduce<number>((total, value) => total + (toCents(value) ?? 0), 0);
}

export function sumMoney(values: readonly MoneyInput[]): number {
  return fromCents(sumCents(values));
}

export function multiplyCents(value: MoneyInput, quantity: number): number | null {
  const cents = toCents(value);
  if (cents === null || !Number.isSafeInteger(quantity) || quantity < 0) return null;

  const total = cents * quantity;
  if (!Number.isSafeInteger(total)) return null;
  return total;
}

export function moneyEquals(left: MoneyInput, right: MoneyInput): boolean {
  const leftCents = toCents(left);
  const rightCents = toCents(right);
  return leftCents !== null && rightCents !== null && leftCents === rightCents;
}

export function hasAtMostTwoDecimals(value: MoneyInput): boolean {
  const raw = toDecimalString(value);
  if (!raw) return false;

  const match = DECIMAL_PATTERN.exec(raw);
  if (!match) return false;

  const fraction = match[3] ?? match[4] ?? "";
  return fraction.length <= 2;
}

export function formatMoney(value: MoneyInput, currency = "ETB"): string {
  const cents = toCents(value);
  if (cents === null) return `${currency} 0.00`;
  const formatted = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

