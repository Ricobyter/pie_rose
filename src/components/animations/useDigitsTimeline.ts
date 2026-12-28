"use client";

import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TIMING } from "@/lib/timing";
import type { ExperiencePhase, TransitionValues } from "@/types/experience";

gsap.registerPlugin(useGSAP);


interface Options {
  phase: ExperiencePhase;
  scope: RefObject<HTMLElement | null>;
  values: RefObject<TransitionValues>;
  onExpand: () => void;
}

/** Waits on 3.14, then unfolds it into the digit field. */
export function useDigitsTimeline({ phase, scope, values, onExpand }: Options) {
  useGSAP(
    () => {
      if (phase === "number") {
        gsap.delayedCall(TIMING.numberHold, onExpand);
        return;
      }
      if (phase !== "digits") return;

      const v = values.current;
      const number = scope.current?.querySelector("[data-morph='fallback']");
      const list = scope.current?.querySelector("[data-morph='fallback-digits']");

      if (number && list) {
        gsap
          .timeline()
          .to(number, { opacity: 0, duration: 0.8, ease: "sine.inOut" })
          .to(list, { opacity: 1, duration: 1.2, ease: "sine.inOut" });
        return;
      }

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // No travel: fade out 3.14, then fade in the finished field.
        gsap
          .timeline()
          .to(v, { fade: 0, duration: 0.5, ease: "sine.inOut" })
          .set(v, { unfold: 1 })
          .to(v, { fade: 1, duration: 0.8, ease: "sine.inOut" });
        return;
      }

      gsap.to(v, { unfold: 1, duration: TIMING.unfold, ease: "power1.inOut" });
    },
    { dependencies: [phase], scope },
  );
}
