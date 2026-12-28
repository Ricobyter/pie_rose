"use client";

import { useCallback, useEffect, useState } from "react";
import { content } from "@/config/content";
import { Music } from "@/lib/music";
import { SoundScape, type Cue } from "@/lib/sound";
import type { ExperiencePhase } from "@/types/experience";

const CUES: Partial<Record<ExperiencePhase, Cue>> = {
  landing: "landing",
  transforming: "activate",
  digits: "digits",
  roseTransforming: "bloom",
  rose: "rose",
  leaving: "landing",
};

/** Follows the experience with sound, once the visitor has interacted. */
export function useSound(phase: ExperiencePhase) {
  const [sound] = useState(() => new SoundScape());
  const [music] = useState(() => new Music(content.music, (on) => sound.setReplaced(on)));
  const [muted, setMuted] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const audible = unlocked && !muted;

  useEffect(() => {
    const cue = CUES[phase];
    if (cue) sound.play(cue);
    if (phase === "landing") music.stop();
  }, [phase, sound, music]);

  // Opening the audio device can stall the page, so do it while the landing is
  // quiet. It stays silent until a click.
  useEffect(() => {
    const timer = setTimeout(() => sound.prepare(), 3200);
    return () => clearTimeout(timer);
  }, [sound]);

  useEffect(() => {
    const onVisibility = () => {
      sound.setHidden(document.hidden);
      music.setHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      sound.dispose();
      music.dispose();
    };
  }, [sound, music]);

  /** Call inside a click: browsers only allow audio to start from one. */
  const unlock = useCallback(() => {
    sound.unlock();
    music.start();
    setUnlocked(true);
  }, [sound, music]);

  const toggle = useCallback(() => {
    sound.setMuted(audible);
    music.setMuted(audible);
    setMuted(audible);
    setUnlocked(true);
  }, [sound, music, audible]);

  return { audible, unlock, toggle };
}
