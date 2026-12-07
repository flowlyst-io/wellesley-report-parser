// Exact decimal arithmetic on BigInt. The conversion adds many amounts and rounds
// once, when a figure is written; adding floats or pre-rounded cents could differ
// by a cent from that.

export type Dec = { units: bigint; scale: number };

const DEC_PATTERN = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/;

const pow10 = (n: number): bigint => 10n ** BigInt(n);

export function parseDec(s: string): Dec {
  const match = DEC_PATTERN.exec(s);
  const intPart = match?.[2] ?? "";
  const fracPart = match?.[3] ?? "";
  if (!match || intPart + fracPart === "") {
    throw new Error(`not a decimal number: ${JSON.stringify(s)}`);
  }
  let units = BigInt(intPart + fracPart);
  if (match[1] === "-") units = -units;
  const scale = fracPart.length - Number(match[4] ?? 0);
  if (scale < 0) return { units: units * pow10(-scale), scale: 0 };
  return { units, scale };
}

// String(number) is the shortest round-trip form, the same digits Python's
// repr gives, so this equals Decimal(str(float)).
export function decFromNumber(n: number): Dec {
  return parseDec(String(n));
}

function align(a: Dec, b: Dec): [bigint, bigint, number] {
  const scale = Math.max(a.scale, b.scale);
  return [a.units * pow10(scale - a.scale), b.units * pow10(scale - b.scale), scale];
}

export function add(a: Dec, b: Dec): Dec {
  const [x, y, scale] = align(a, b);
  return { units: x + y, scale };
}

export function neg(a: Dec): Dec {
  return { units: -a.units, scale: a.scale };
}

export function sub(a: Dec, b: Dec): Dec {
  return add(a, neg(b));
}

export function abs(a: Dec): Dec {
  return a.units < 0n ? neg(a) : a;
}

export function cmp(a: Dec, b: Dec): -1 | 0 | 1 {
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function isZero(a: Dec): boolean {
  return a.units === 0n;
}

export const ZERO: Dec = { units: 0n, scale: 0 };

// ROUND_HALF_UP: a tie goes away from zero, as Python's Decimal does.
export function formatMoney(d: Dec): string {
  const negative = d.units < 0n;
  let cents = negative ? -d.units : d.units;
  if (d.scale < 2) {
    cents *= pow10(2 - d.scale);
  } else if (d.scale > 2) {
    const divisor = pow10(d.scale - 2);
    const remainder = cents % divisor;
    cents /= divisor;
    if (remainder * 2n >= divisor) cents += 1n;
  }
  const digits = cents.toString().padStart(3, "0");
  const body = `${digits.slice(0, -2)}.${digits.slice(-2)}`;
  return negative && cents !== 0n ? `-${body}` : body;
}
