import assert from "node:assert/strict";
import { test } from "node:test";
import { pickRoseProfile } from "./roseProfile.ts";

const desktop = { width: 1440, height: 900, cores: 8, memory: 8 };

test("asks less of smaller and weaker devices", () => {
  const counts = [
    pickRoseProfile(desktop),
    pickRoseProfile({ ...desktop, width: 820, height: 1180, touch: true }),
    pickRoseProfile({ ...desktop, cores: 4 }),
    pickRoseProfile({ ...desktop, width: 390, height: 844, touch: true }),
    pickRoseProfile({ width: 390, height: 844, memory: 3, touch: true }),
  ].map((profile) => profile.count);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  assert.equal(new Set(counts).size, counts.length);
});

test("a phone on its side is still a phone, and unknown traits are not penalised", () => {
  assert.deepEqual(pickRoseProfile({ width: 844, height: 390 }), pickRoseProfile({ width: 390, height: 844 }));
  assert.deepEqual(pickRoseProfile({ width: 1440, height: 900 }), pickRoseProfile(desktop));
});
