import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPi, getPiDecimals, MAX_PI_DECIMALS } from "./piDigits.ts";

const FIRST_100 =
  "1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679";

/**
 * Independent check with a different identity (Størmer):
 * π = 24·atan(1/8) + 8·atan(1/57) + 4·atan(1/239)
 */
function stormerDecimals(count: number): string {
  const one = 10n ** BigInt(count + 20);
  const atan = (x: bigint) => {
    let power = one / x;
    let sum = power;
    for (let k = 1n; power !== 0n; k++) {
      power /= x * x;
      sum += ((k % 2n ? -1n : 1n) * power) / (2n * k + 1n);
    }
    return sum;
  };
  const pi = 24n * atan(8n) + 8n * atan(57n) + 4n * atan(239n);
  return pi.toString().slice(1, count + 1);
}

test("matches the published first 100 decimals", () => {
  assert.equal(getPiDecimals(100), FIRST_100);
});

test("agrees with an independent formula for 10,000 decimals", () => {
  assert.equal(getPiDecimals(10_000), stormerDecimals(10_000));
});

test("has the Feynman point at decimal 762", () => {
  assert.equal(getPiDecimals(767).slice(761), "999999");
});

test("has the published digit frequencies over 10,000 decimals", () => {
  const counts = Array.from({ length: 10 }, () => 0);
  for (const digit of getPiDecimals(10_000)) counts[Number(digit)]++;
  assert.deepEqual(counts, [968, 1026, 1021, 974, 1012, 1046, 1021, 970, 948, 1014]);
});

test("shorter requests are prefixes, in any order", () => {
  const long = getPiDecimals(2_000);
  assert.equal(getPiDecimals(5), "14159");
  assert.equal(getPiDecimals(1_999), long.slice(0, 1_999));
  assert.equal(getPiDecimals(0), "");
});

test("supports the maximum count", () => {
  assert.equal(getPiDecimals(MAX_PI_DECIMALS).length, MAX_PI_DECIMALS);
});

test("formats the leading 3", () => {
  assert.equal(formatPi(0), "3");
  assert.equal(formatPi(2), "3.14");
});

test("rejects invalid counts", () => {
  for (const bad of [-1, 1.5, NaN, Infinity, MAX_PI_DECIMALS + 1]) {
    assert.throws(() => getPiDecimals(bad), RangeError);
  }
});
