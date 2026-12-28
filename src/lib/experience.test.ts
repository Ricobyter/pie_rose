import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "../config/content.ts";
import type { ExperiencePhase } from "../types/experience";
import {
  experienceReducer,
  initialExperience,
  showsQuote,
  type ExperienceAction,
  type ExperienceState,
} from "./experienceMachine.ts";
import { JOURNEY_SECONDS, TIMING } from "./timing.ts";
import { createTransitionValues } from "./transition.ts";

const origin = { fontFamily: "serif", fontSize: 100, x: 0, baseline: 0 };
const journey: ExperienceAction[] = [
  { type: "begin", origin },
  { type: "complete" },
  { type: "expand" },
  { type: "bloom" },
  { type: "bloomed" },
];
const run = (actions: ExperienceAction[], from: ExperienceState = initialExperience) =>
  actions.reduce(experienceReducer, from);

test("the journey is brisk, with only brief rests on 3.14 and the flat field", () => {
  assert.ok(JOURNEY_SECONDS >= 15 && JOURNEY_SECONDS <= 18, `${JOURNEY_SECONDS}`);
  assert.ok(TIMING.numberHold >= 0.5 && TIMING.numberHold <= 1, "3.14 can still be read");
  assert.ok(TIMING.digitsHold <= 0.5);
  assert.ok(TIMING.bloom >= 7 && TIMING.bloom <= 8);
});

test("the quote appears only once the rose is complete", () => {
  const phases: ExperiencePhase[] = [];
  journey.reduce((state, action) => {
    phases.push(state.phase);
    return experienceReducer(state, action);
  }, initialExperience);
  assert.deepEqual(phases.map(showsQuote), [false, false, false, false, false]);
  assert.ok(showsQuote(run(journey).phase));
  assert.ok(!showsQuote(run([{ type: "replay" }], run(journey)).phase));
  assert.equal(content.quote, "Even infinity finds its way to bloom.");
});

test("replay returns to a clean landing, and the journey can be made again", () => {
  let state = initialExperience;
  for (let i = 1; i <= 3; i++) {
    state = run(journey, state);
    assert.equal(state.phase, "rose");
    state = run([{ type: "replay" }], state);
    assert.equal(state.phase, "leaving");
    state = run([{ type: "reset" }], state);
    assert.deepEqual(state, { phase: "landing", origin: null, run: i });
  }
});

test("replay and other steps are ignored out of turn", () => {
  for (let length = 0; length < journey.length; length++) {
    const state = run(journey.slice(0, length));
    assert.equal(experienceReducer(state, { type: "replay" }), state);
    assert.equal(experienceReducer(state, { type: "reset" }), state);
  }
  const done = run(journey);
  assert.equal(experienceReducer(done, { type: "bloom" }), done);
});

test("replay starts from untouched animation values", () => {
  const used = createTransitionValues();
  used.unfold = used.bloom = used.orbit = 1;
  Object.assign(used, createTransitionValues());
  assert.deepEqual(used, createTransitionValues());
});
