import assert from "node:assert/strict";
import { test } from "node:test";
import { SoundScape } from "./sound.ts";

/** Just enough of an AudioContext to see what gets built and stopped. */
function fakeAudio() {
  const log = { contexts: 0, started: 0, stops: [] as number[], gains: [] as { value: number }[] };
  const param = (initial = 0) => {
    const p = {
      value: initial,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      cancelScheduledValues() {},
      setTargetAtTime(target: number) {
        p.value = target;
      },
    };
    return p;
  };
  const node = (extra: object = {}) => ({ ...extra, connect: (to: unknown) => to });
  const context = {
    currentTime: 0,
    destination: node(),
    createGain() {
      const gain = param(1);
      log.gains.push(gain);
      return node({ gain });
    },
    createBiquadFilter: () => node({ frequency: param(), type: "" }),
    createOscillator: () =>
      node({
        type: "",
        frequency: param(),
        detune: param(),
        start: () => log.started++,
        stop: (at: number) => log.stops.push(at),
      }),
    resume: async () => {},
    suspend: async () => {},
    close: async () => {},
  };
  return { log, create: () => (log.contexts++, context as unknown as AudioContext) };
}

test("nothing sounds before a user gesture, even once prepared", () => {
  const { log, create } = fakeAudio();
  const sound = new SoundScape(create);
  sound.play("digits");
  assert.equal(log.contexts, 0);
  sound.prepare();
  sound.play("bloom");
  sound.setHidden(false);
  assert.equal(log.started, 0);
  sound.unlock();
  sound.unlock();
  assert.equal(log.contexts, 1);
  assert.ok(log.started > 0);
});

test("muted: no context is made, and unmuting makes one", () => {
  const { log, create } = fakeAudio();
  const sound = new SoundScape(create);
  sound.setMuted(true);
  sound.unlock();
  assert.equal(log.contexts, 0);
  sound.setMuted(false);
  assert.equal(log.contexts, 1);
  sound.setMuted(true);
  assert.equal(log.gains[0].value, 0);
});

test("a replay goes back to the landing sound and ends every earlier voice", () => {
  const { log, create } = fakeAudio();
  const sound = new SoundScape(create);
  sound.unlock();
  for (const cue of ["activate", "digits", "bloom", "rose"] as const) sound.play(cue);
  const before = log.started;
  sound.play("landing");
  assert.ok(log.started > before, "the ambience starts again");
  // Only the two landing voices are left without a stop time.
  assert.ok(new Set(log.stops).size > 0);
  assert.ok(log.stops.length >= log.started - 2);
  assert.equal(log.contexts, 1, "replay reuses the one audio context");
});

test("a device without audio stays silent instead of failing", () => {
  const sound = new SoundScape(() => {
    throw new Error("no audio");
  });
  sound.unlock();
  sound.play("bloom");
});
