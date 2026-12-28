"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SYMBOL_SCALE } from "@/lib/transition";
import type { ExperiencePhase, TransitionValues } from "@/types/experience";

gsap.registerPlugin(useGSAP);

interface Options {
  phase: ExperiencePhase;
  scope: RefObject<HTMLElement | null>;
  values: RefObject<TransitionValues>;
  onComplete: () => void;
}

/**
 * The π → 3.14 timeline (TIMING.transform, about 4.4 s). It animates DOM elements marked
 * `data-morph` and the shared values read by the WebGL scene.
 */
export function useTransformationTimeline({ phase, scope, values, onComplete }: Options) {
  const running = phase === "transforming";

  useGSAP(
    () => {
      if (!running) return;

      const v = values.current;
      const timeline = gsap.timeline({ onComplete });
      const symbol = "[data-morph='symbol']";
      const hint = "[data-morph='hint']";
      const fallback = scope.current?.querySelector("[data-morph='fallback']");

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // No movement: a plain cross-fade.
        gsap.set(v, { disperse: 1, converge: 1 });
        timeline
          .to([symbol, hint], { opacity: 0, duration: 0.6, ease: "sine.inOut" })
          .to(v, { reveal: 1, duration: 0.8, ease: "sine.inOut" }, 0.4);
        if (fallback) timeline.to(fallback, { opacity: 1, duration: 0.8 }, 0.4);
        return;
      }

      // A: the symbol swells and the camera leans in.
      timeline
        .to(hint, { opacity: 0, y: 10, duration: 0.5, ease: "power2.out" }, 0)
        .to(symbol, { scale: SYMBOL_SCALE, duration: 0.75, ease: "power2.inOut" }, 0)
        // The camera eases in throughout; the digit field later draws it back.
        .to(v, { push: 1, duration: 3.6, ease: "sine.inOut" }, 0);

      if (fallback) {
        timeline
          .to(symbol, { opacity: 0, duration: 1.2, ease: "sine.inOut" }, 0.75)
          .to(fallback, { opacity: 1, duration: 1.6, ease: "sine.inOut" }, 1.6);
        return;
      }

      // B: solid glyph hands over to particles, which drift apart.
      timeline
        .to(v, { particles: 1, duration: 0.4, ease: "sine.out" }, 0.7)
        .to(symbol, { opacity: 0, duration: 0.55, ease: "sine.inOut" }, 0.85)
        .to(v, { disperse: 1, duration: 1.25, ease: "power2.inOut" }, 0.85)
        // C: the particles gather into the digits.
        .to(v, { converge: 1, duration: 1.7, ease: "power2.inOut" }, 1.85)
        // D: solid digits take over, leaving a faint shimmer behind.
        .to(v, { reveal: 1, duration: 1.1, ease: "sine.inOut" }, 3.2)
        .to(v, { particles: 0.16, duration: 1.1, ease: "sine.inOut" }, 3.3)
        .to(v, { settle: 1, duration: 1.2, ease: "sine.in" }, 3.2);
    },
    { dependencies: [running], scope },
  );
}
