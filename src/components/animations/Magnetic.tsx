"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const PULL = 0.07;

/** Lets its content lean gently towards a hovering mouse pointer. */
export function Magnetic({ children, frozen }: { children: ReactNode; frozen: boolean }) {
  const zone = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add("(hover: hover) and (prefers-reduced-motion: no-preference)", () => {
      const area = zone.current;
      const element = target.current;
      if (!area || !element) return;

      const toX = gsap.quickTo(element, "x", { duration: 0.9, ease: "power3.out" });
      const toY = gsap.quickTo(element, "y", { duration: 0.9, ease: "power3.out" });

      const follow = (event: PointerEvent) => {
        // Hold still while the transformation owns the symbol.
        if (area.dataset.frozen === "true") return;
        const box = area.getBoundingClientRect();
        toX((event.clientX - box.left - box.width / 2) * PULL);
        toY((event.clientY - box.top - box.height / 2) * PULL);
      };
      const release = () => {
        if (area.dataset.frozen === "true") return;
        toX(0);
        toY(0);
      };

      area.addEventListener("pointermove", follow);
      area.addEventListener("pointerleave", release);

      return () => {
        area.removeEventListener("pointermove", follow);
        area.removeEventListener("pointerleave", release);
      };
    });

    return () => media.revert();
  });

  // The listening zone stays still; only the inner element moves.
  return (
    <div ref={zone} data-frozen={frozen}>
      <div ref={target}>{children}</div>
    </div>
  );
}
