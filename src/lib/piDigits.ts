/**
 * Decimal digits of π, computed with integer arithmetic. No React, no Three.js.
 *
 * Method: Machin's formula, π = 16·atan(1/5) − 4·atan(1/239), with each arctan
 * summed as its Taylor series in BigInt fixed point.
 *
 * Correctness: every integer division truncates by less than one unit in the
 * last place, and there are fewer than 2 terms per requested digit, so the
 * total error is under 40 units per digit. We compute extra guard digits and,
 * if the result is close enough to a carry that the error could change a
 * returned digit, recompute with more. Returned digits are therefore exact
 * (truncated, not rounded). Cost grows quadratically with the digit count.
 */

export const MAX_PI_DECIMALS = 20_000;

/** atan(1/x) scaled by `one`. */
function arctanInverse(x: bigint, one: bigint): bigint {
  const square = x * x;
  let power = one / x;
  let sum = power;

  for (let n = 3n, sign = -1n; power !== 0n; n += 2n, sign = -sign) {
    power /= square;
    sum += (sign * power) / n;
  }

  return sum;
}

function computeDecimals(count: number): string {
  for (let guard = 12; ; guard *= 2) {
    const one = 10n ** BigInt(count + guard);
    const pi = 16n * arctanInverse(5n, one) - 4n * arctanInverse(239n, one);

    const unit = 10n ** BigInt(guard);
    const remainder = pi % unit;
    const error = BigInt(40 * (count + guard));

    if (remainder > error && remainder < unit - error) {
      return (pi / unit).toString().slice(1);
    }
  }
}

let cache = "";

/**
 * The first `count` digits after the decimal point, e.g. 5 → "14159".
 * @throws RangeError unless count is an integer from 0 to MAX_PI_DECIMALS.
 */
export function getPiDecimals(count: number): string {
  if (!Number.isInteger(count) || count < 0 || count > MAX_PI_DECIMALS) {
    throw new RangeError(
      `count must be an integer from 0 to ${MAX_PI_DECIMALS}, got ${count}`,
    );
  }

  if (count > cache.length) cache = computeDecimals(count);
  return cache.slice(0, count);
}

/** π written out with `count` decimals, e.g. 2 → "3.14". */
export function formatPi(count: number): string {
  return count === 0 ? "3" : `3.${getPiDecimals(count)}`;
}
