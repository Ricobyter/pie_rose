import assert from "node:assert/strict";
import { test } from "node:test";
import { Music } from "./music.ts";

function fake(works = true) {
  const player = {
    loop: false,
    volume: 1,
    currentTime: 0,
    playing: false,
    async play() {
      if (!works) throw new Error("missing");
      player.playing = true;
    },
    pause() {
      player.playing = false;
    },
  };
  const states: boolean[] = [];
  const music = new Music("/a.mp3", (on) => states.push(on), () => player as unknown as HTMLAudioElement);
  return { player, music, states };
}

test("plays from the gesture, loops, mutes, and restarts on a new run", async () => {
  const { player, music, states } = fake();
  assert.equal(player.playing, false);
  music.start();
  await Promise.resolve();
  assert.ok(player.playing && player.loop);
  assert.deepEqual(states, [true]);
  music.setMuted(true);
  assert.equal(player.playing, false);
  music.setMuted(false);
  assert.ok(player.playing);
  player.currentTime = 40;
  music.start();
  assert.equal(player.currentTime, 0);
  music.setHidden(true);
  assert.equal(player.playing, false);
});

test("a missing file is reported so the synthesised sound stays", async () => {
  const { music, states } = fake(false);
  music.start();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(states, [false]);
});

test("only the tap on π starts it, not the sound button or the landing screen", () => {
  const { player, music } = fake();
  music.setMuted(false);
  music.setHidden(false);
  assert.equal(player.playing, false);
  music.start();
  music.stop();
  music.setMuted(false);
  music.setHidden(false);
  assert.equal(player.playing, false);
});

test("muted before the first tap stays silent", () => {
  const { player, music } = fake();
  music.setMuted(true);
  music.start();
  assert.equal(player.playing, false);
});
