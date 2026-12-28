"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { getGlyphAtlas } from "@/lib/glyphAtlas";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { getRose } from "@/lib/roseGeometry";
import { readRoseProfile } from "@/lib/roseProfile";
import type { ExperiencePhase, SymbolOrigin, TransitionValues } from "@/types/experience";
import { AtmosphereParticles } from "./AtmosphereParticles";
import { Transformation } from "./Transformation";

export interface SceneProps {
  phase: ExperiencePhase;
  origin: SymbolOrigin | null;
  values: RefObject<TransitionValues>;
  /** Pixels at the bottom to keep the rose clear of */
  caption: number;
  onReady: () => void;
}

/**
 * The single WebGL canvas of the experience. Later scene content mounts here
 * so that only one GL context ever exists.
 */
export default function SceneCanvas({ phase, origin, values, caption, onReady }: SceneProps) {
  const reducedMotion = useReducedMotion();
  const compact = window.matchMedia("(max-width: 640px)").matches;
  const rose = useMemo(() => readRoseProfile(), []);

  // Build the rose once the entrance has finished, long before it is wanted.
  useEffect(() => {
    const timer = setTimeout(() => getRose(rose.count), 3000);
    return () => clearTimeout(timer);
  }, [rose.count]);

  // Draw the digit atlas while idle, so the click does not stall on it.
  useEffect(() => {
    const timer = setTimeout(async () => {
      await document.fonts.ready;
      const glyph = document.querySelector(".pi-glyph");
      if (glyph) getGlyphAtlas(getComputedStyle(glyph).fontFamily);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Canvas
      camera={{ position: [0, 0, 8], fov: 50 }}
      dpr={[1, rose.maxDpr]}
      // With reduced motion, render on demand except while cross-fading.
      frameloop={
        reducedMotion && (phase === "landing" || phase === "number" || phase === "rose")
          ? "demand"
          : "always"
      }
      onCreated={onReady}
      // Smoothed edges matter: the rose is thousands of small solid figures.
      gl={{ antialias: true, alpha: true }}
    >
      <AtmosphereParticles count={compact ? 350 : 800} animate={!reducedMotion} />
      {origin && (
        <Transformation
          phase={phase}
          roseCount={rose.count}
          caption={caption}
          origin={origin}
          values={values}
          particleCount={compact ? 1600 : 3200}
          animate={!reducedMotion}
        />
      )}
    </Canvas>
  );
}
