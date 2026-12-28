"use client";

import { useMemo } from "react";
import { content } from "@/config/content";
import { createRoseStill } from "@/lib/roseStill";

/** Shown instead of the 3D rose when there is no WebGL. */
export function RoseStill({ caption }: { caption: number }) {
  const still = useMemo(() => createRoseStill(), []);

  return (
    <div className="rose-still" style={{ bottom: caption }}>
      <svg role="img" aria-label={content.fallbackAlt} viewBox={still.viewBox}>
        {still.digits.map((d, i) => (
          <text
            key={i}
            transform={d.transform}
            fill={`var(--theme-rose-${d.colour})`}
            opacity={d.opacity}
            y="0.5"
          >
            {d.digit}
          </text>
        ))}
      </svg>
      <p>{content.fallbackNote}</p>
    </div>
  );
}
