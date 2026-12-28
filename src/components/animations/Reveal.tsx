"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Entrance timeline for descendants marked `data-reveal`, in DOM order.
 * Their hidden starting state lives in globals.css, so nothing flashes before
 * hydration. useGSAP and matchMedia revert the timeline on unmount.
 */
export function Reveal({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({
          defaults: { duration: 2, ease: "power3.out" },
          delay: 0.2,
        });

        gsap.utils.toArray<HTMLElement>("[data-reveal]", scope.current).forEach((el, i) => {
          timeline.fromTo(
            el,
            { opacity: 0, y: 18, filter: "blur(12px)" },
            { opacity: 1, y: 0, filter: "blur(0px)", clearProps: "filter,transform" },
            i * 0.7,
          );
        });
      });

      return () => media.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} className="contents">
      {children}
    </div>
  );
}
