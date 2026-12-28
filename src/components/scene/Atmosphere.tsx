"use client";

import dynamic from "next/dynamic";
import { SceneBoundary } from "./SceneBoundary";
import type { SceneProps } from "./SceneCanvas";

// Client-only, and split out so three.js does not delay the first paint.
const SceneCanvas = dynamic(() => import("./SceneCanvas"), { ssr: false });

/** Full-screen backdrop: CSS glow and vignette, plus the WebGL particle field. */
export function Atmosphere(props: SceneProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0">
      <div className="atmosphere-glow absolute inset-0" />
      <div data-morph="bloom-glow" className="bloom-glow absolute inset-0 opacity-0" />
      <div data-morph="scene" className="absolute inset-0">
        <SceneBoundary>
          <SceneCanvas {...props} />
        </SceneBoundary>
      </div>
      <div className="atmosphere-vignette absolute inset-0" />
    </div>
  );
}
