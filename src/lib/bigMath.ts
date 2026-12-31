/**
 * Arbitrary-precision decimal arithmetic backed exclusively by native BigInt.
 * A BigDec represents the exact rational value: value / 10^scale (where scale >= 0).
 * No IEEE-754 floating-point numbers are used in arithmetic, comparison, sqrt, or formatting.
 */

export interface BigDec {
  readonly value: bigint;
  readonly scale: number;
}

export const ZERO: BigDec = Object.freeze({ value: 0n, scale: 0 });
export const ONE: BigDec = Object.freeze({ value: 1n, scale: 0 });

/** Working fractional digits for non-terminating division and square root. */
export const WORK_SCALE = 36;

/** Stored fractional digits when serializing non-terminating calculated points back to inputs. */
export const INPUT_PROMOTE_SCALE = 24;

const POW10_CACHE = new Map<number, bigint>();

export function pow10(n: number): bigint {
  if (n <= 0) return 1n;
  const cached = POW10_CACHE.get(n);
  if (cached !== undefined) return cached;
  const result = 10n ** BigInt(n);
  POW10_CACHE.set(n, result);
  return result;
}

/** Parse a decimal or scientific-notation string directly into an exact BigDec. */
export function parseBigDec(raw: string): BigDec | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;

  const match = trimmed.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
  if (!match) return null;

  const signStr = match[1];
  const intPart = match[2] ?? '';
  const fracPart = match[3] ?? match[4] ?? '';
  const expStr = match[5];

  const digits = intPart + fracPart;
  if (digits.length === 0) return null;

  let exp = -fracPart.length;
  if (expStr !== undefined) {
    const parsedExp = Number.parseInt(expStr, 10);
    if (!Number.isSafeInteger(parsedExp) || Math.abs(parsedExp) > 10000) {
      return null;
    }
    exp += parsedExp;
  }

  let value = BigInt(digits);
  if (value === 0n) {
    return ZERO;
  }

  if (signStr === '-') {
    value = -value;
  }

  if (exp >= 0) {
    return { value: value * pow10(exp), scale: 0 };
  }

  return trimBigDec({ value, scale: -exp });
}

/** Remove redundant trailing fractional zeros without changing numerical value. */
export function trimBigDec(d: BigDec): BigDec {
  let { value, scale } = d;
  if (value === 0n) return ZERO;
  while (scale > 0 && value % 10n === 0n) {
    value /= 10n;
    scale -= 1;
  }
  return { value, scale };
}

/** Round half away from zero: round(numerator / denominator) for denominator > 0. */
function divRoundHalfAway(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) {
    throw new RangeError('Denominator must be positive');
  }
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

/** Rescale a BigDec to exactly targetScale fractional digits (rounds half away from zero if shrinking). */
export function rescale(d: BigDec, targetScale: number): BigDec {
  const safeScale = Math.max(0, Math.trunc(targetScale));
  if (d.scale === safeScale) return d;
  if (d.scale < safeScale) {
    return { value: d.value * pow10(safeScale - d.scale), scale: safeScale };
  }
  const factor = pow10(d.scale - safeScale);
  return { value: divRoundHalfAway(d.value, factor), scale: safeScale };
}

export function alignPair(a: BigDec, b: BigDec): [bigint, bigint, number] {
  const scale = Math.max(a.scale, b.scale);
  const av = a.scale === scale ? a.value : a.value * pow10(scale - a.scale);
  const bv = b.scale === scale ? b.value : b.value * pow10(scale - b.scale);
  return [av, bv, scale];
}

export function bdIsZero(a: BigDec): boolean {
  return a.value === 0n;
}

export function bdIsNegative(a: BigDec): boolean {
  return a.value < 0n;
}

export function bdNeg(a: BigDec): BigDec {
  return a.value === 0n ? ZERO : { value: -a.value, scale: a.scale };
}

export function bdAbs(a: BigDec): BigDec {
  return a.value < 0n ? { value: -a.value, scale: a.scale } : a;
}

export function bdCompare(a: BigDec, b: BigDec): -1 | 0 | 1 {
  const [av, bv] = alignPair(a, b);
  if (av < bv) return -1;
  if (av > bv) return 1;
  return 0;
}

export function bdEq(a: BigDec, b: BigDec): boolean {
  return bdCompare(a, b) === 0;
}

export function bdAdd(a: BigDec, b: BigDec): BigDec {
  const [av, bv, scale] = alignPair(a, b);
  return { value: av + bv, scale };
}

export function bdSub(a: BigDec, b: BigDec): BigDec {
  const [av, bv, scale] = alignPair(a, b);
  return { value: av - bv, scale };
}

export function bdMul(a: BigDec, b: BigDec): BigDec {
  if (a.value === 0n || b.value === 0n) return ZERO;
  return { value: a.value * b.value, scale: a.scale + b.scale };
}

/** Divide a / b rounded half away from zero to at least `outScale` fractional digits. */
export function bdDiv(a: BigDec, b: BigDec, outScale: number = WORK_SCALE): BigDec {
  if (b.value === 0n) {
    throw new RangeError('Division by zero');
  }
  if (a.value === 0n) return ZERO;

  const targetScale = Math.max(0, Math.trunc(outScale));
  const negative = (a.value < 0n) !== (b.value < 0n);
  const absA = a.value < 0n ? -a.value : a.value;
  const absB = b.value < 0n ? -b.value : b.value;

  // (absA / 10^a.scale) / (absB / 10^b.scale) * 10^targetScale
  const shift = targetScale + b.scale - a.scale;
  const num = shift >= 0 ? absA * pow10(shift) : absA;
  const den = shift >= 0 ? absB : absB * pow10(-shift);
  const q = divRoundHalfAway(num, den);

  if (q === 0n) return ZERO;
  return { value: negative ? -q : q, scale: targetScale };
}

/** Exact integer square root: floor(sqrt(n)) for n >= 0 using Newton's method. */
export function bigIntSqrt(n: bigint): bigint {
  if (n < 0n) {
    throw new RangeError('Square root of negative bigint');
  }
  if (n < 2n) return n;

  // Fast initial guess based on bit length / hex string length
  const hexLen = n.toString(16).length;
  let x = 1n << BigInt((hexLen * 4 + 1) >> 1);
  while (true) {
    const next = (x + n / x) >> 1n;
    if (next >= x) return x;
    x = next;
  }
}

/** Square root of non-negative BigDec rounded half away from zero to `outScale` fractional digits. */
export function bdSqrt(a: BigDec, outScale: number = WORK_SCALE): BigDec {
  if (a.value < 0n) {
    throw new RangeError('Square root of negative number');
  }
  if (a.value === 0n) return ZERO;

  const targetScale = Math.max(0, Math.trunc(outScale));
  // Compute one extra guard digit for proper half-away-from-zero rounding
  const guardScale = targetScale + 1;
  const expShift = 2 * guardScale - a.scale;

  let scaled: bigint;
  if (expShift >= 0) {
    scaled = a.value * pow10(expShift);
  } else {
    scaled = divRoundHalfAway(a.value, pow10(-expShift));
  }

  const rootWithGuard = bigIntSqrt(scaled);
  // Check whether floor(sqrt(scaled)) is slightly closer to root+1 via midpoint check
  const rounded = divRoundHalfAway(rootWithGuard, 10n);
  return { value: rounded, scale: targetScale };
}

export function bdFromBigInt(v: bigint): BigDec {
  return v === 0n ? ZERO : { value: v, scale: 0 };
}

/**
 * Serialize a BigDec to an exact plain decimal string (no scientific notation, no trailing zeros).
 * Optionally limit fractional digits when promoting calculated results back to editable inputs.
 */
export function bdToString(d: BigDec, maxScale?: number): string {
  const effective =
    maxScale !== undefined && d.scale > maxScale ? rescale(d, maxScale) : d;
  const trimmed = trimBigDec(effective);
  if (trimmed.value === 0n) return '0';

  const negative = trimmed.value < 0n;
  const absVal = negative ? -trimmed.value : trimmed.value;
  const digits = absVal.toString(10);

  if (trimmed.scale === 0) {
    return negative ? `-${digits}` : digits;
  }

  const padded = digits.padStart(trimmed.scale + 1, '0');
  const splitIdx = padded.length - trimmed.scale;
  const intPart = padded.slice(0, splitIdx);
  const fracPart = padded.slice(splitIdx);
  return `${negative ? '-' : ''}${intPart}.${fracPart}`;
}

function addGroupingCommas(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Format a BigDec with fixed decimals and comma grouping using pure BigInt rounding (never -0.00). */
export function bdFormatFixed(d: BigDec, decimals: number): string {
  const safeDecimals = Math.min(8, Math.max(0, Math.round(decimals)));
  const rounded = rescale(d, safeDecimals);
  if (rounded.value === 0n) {
    return safeDecimals === 0 ? '0' : `0.${'0'.repeat(safeDecimals)}`;
  }

  const negative = rounded.value < 0n;
  const absVal = negative ? -rounded.value : rounded.value;
  const digits = absVal.toString(10);

  if (safeDecimals === 0) {
    return `${negative ? '-' : ''}${addGroupingCommas(digits)}`;
  }

  const padded = digits.padStart(safeDecimals + 1, '0');
  const splitIdx = padded.length - safeDecimals;
  const intPart = addGroupingCommas(padded.slice(0, splitIdx));
  const fracPart = padded.slice(splitIdx);
  return `${negative ? '-' : ''}${intPart}.${fracPart}`;
}

/** Format a BigDec with explicit leading + / - sign and comma grouping (never +0.00 / -0.00). */
export function bdFormatSignedFixed(d: BigDec, decimals: number): string {
  const safeDecimals = Math.min(8, Math.max(0, Math.round(decimals)));
  const rounded = rescale(d, safeDecimals);
  if (rounded.value === 0n) {
    return safeDecimals === 0 ? '0' : `0.${'0'.repeat(safeDecimals)}`;
  }
  const formatted = bdFormatFixed(bdAbs(rounded), safeDecimals);
  return rounded.value > 0n ? `+${formatted}` : `-${formatted}`;
}

/** Format a BigDec as a plain ungrouped decimal string with fixed decimals (suitable for copy/paste). */
export function bdFormatPlain(d: BigDec, decimals: number): string {
  const safeDecimals = Math.min(8, Math.max(0, Math.round(decimals)));
  const rounded = rescale(d, safeDecimals);
  if (rounded.value === 0n) {
    return safeDecimals === 0 ? '0' : `0.${'0'.repeat(safeDecimals)}`;
  }

  const negative = rounded.value < 0n;
  const absVal = negative ? -rounded.value : rounded.value;
  const digits = absVal.toString(10);

  if (safeDecimals === 0) {
    return `${negative ? '-' : ''}${digits}`;
  }

  const padded = digits.padStart(safeDecimals + 1, '0');
  const splitIdx = padded.length - safeDecimals;
  const intPart = padded.slice(0, splitIdx);
  const fracPart = padded.slice(splitIdx);
  return `${negative ? '-' : ''}${intPart}.${fracPart}`;
}
