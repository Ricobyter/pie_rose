"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TIMING } from "@/lib/timing";
import { createTransitionValues } from "@/lib/transition";
import type { ExperiencePhase, TransitionValues } from "@/types/experience";

gsap.registerPlugin(useGSAP);

interface Options {
  phase: ExperiencePhase;
  scope: RefObject<HTMLElement | null>;
  values: RefObject<TransitionValues>;
  onReset: () => void;
}

/**
 * Fades the finished scene away, puts every animated value back to its start,
 * and lets the landing fade in. The WebGL canvas stays where it is.
 */
export function useReplayTimeline({ phase, scope, values, onReset }: Options) {
  useGSAP(
    () => {
      const layers = gsap.utils.toArray<HTMLElement>("[data-morph='scene']", scope.current);
      if (phase === "leaving") {
        gsap.to(layers, {
          opacity: 0,
          duration: TIMING.leave,
          ease: "sine.inOut",
          onComplete: () => {
            // Nothing may still be writing the values that are about to be reset.
            gsap.killTweensOf(values.current);
            Object.assign(values.current, createTransitionValues());
            onReset();
          },
        });
      } else if (phase === "landing") {
        gsap.to(layers, { opacity: 1, duration: 1.2, ease: "sine.inOut" });
      }
    },
    { dependencies: [phase], scope },
  );
}
