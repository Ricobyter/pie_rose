"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TIMING } from "@/lib/timing";
import type { ExperiencePhase, TransitionValues } from "@/types/experience";

gsap.registerPlugin(useGSAP);

interface Options {
  phase: ExperiencePhase;
  /** Without WebGL the rose is a still image, cross-faded in */
  webgl: boolean;
  scope: RefObject<HTMLElement | null>;
  values: RefObject<TransitionValues>;
  onBloom: () => void;
  onBloomed: () => void;
}

/**
 * The great transformation. `bloom` is the clock every digit reads; `pull` and
 * `orbit` move the camera.
 */
export function useBloomTimeline({ phase, webgl, scope, values, onBloom, onBloomed }: Options) {
  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (phase === "digits") {
        // With reduced motion the field arrives in a short cross-fade.
        gsap.delayedCall((reduced || !webgl ? 1.3 : TIMING.unfold) + TIMING.digitsHold, onBloom);
        return;
      }
      if (phase !== "roseTransforming") return;

      const v = values.current;
      const glow = scope.current?.querySelector("[data-morph='bloom-glow']") ?? null;

      if (!webgl) {
        const list = scope.current?.querySelector("[data-morph='fallback-digits']") ?? null;
        const timeline = gsap.timeline({ onComplete: onBloomed });
        if (list) timeline.to(list, { opacity: 0, duration: 0.8, ease: "sine.inOut" });
        // Leave the still time to appear.
        timeline.to({}, { duration: 1.6 });
        return;
      }

      if (reduced) {
        // No travel: the field fades out, then the finished rose fades in.
        gsap.set(v, { emerge: 0 });
        gsap
          .timeline({ onComplete: onBloomed })
          .to(v, { fade: 0, duration: 0.8, ease: "sine.inOut" })
          .set(v, { bloom: TIMING.bloom, orbit: 1 })
          .to(v, { emerge: 1, duration: 1.4, ease: "sine.inOut" });
        return;
      }

      const timeline = gsap
        .timeline({ onComplete: onBloomed })
        // The digits' own clock: eased per digit in the shader.
        .to(v, { bloom: TIMING.bloom, duration: TIMING.bloom, ease: "none" }, 0)
        // The solid digits start on top of the flat ones, which then dissolve.
        .to(v, { fade: 0, duration: 1.1, ease: "sine.inOut" }, 0.1)
        .to(v, { pull: 1, duration: 2.8, ease: "sine.inOut" }, 0)
        // One long, soft orbit that comes to rest as the last petals close.
        .to(v, { orbit: 1, duration: TIMING.bloom - 1.4, ease: "sine.inOut" }, 1.4);
      if (glow) {
        timeline
          .to(glow, { opacity: 1, duration: 2.5, ease: "sine.inOut" }, 0)
          .to(glow, { opacity: 0, duration: 2.5, ease: "sine.inOut" }, TIMING.bloom - 2.5);
      }
    },
    { dependencies: [phase, webgl], scope },
  );
}
