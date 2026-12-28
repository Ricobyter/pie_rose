"use client";

import { useEffect, useMemo, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PerspectiveCamera } from "three";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { DigitDetail } from "@/lib/digitGeometry";
import { fitDistance, HERO_VIEW, orbitPosition, ROSE_FOV } from "@/lib/roseCamera";
import { createRose } from "@/lib/roseGeometry";
import { readRoseProfile } from "@/lib/roseProfile";
import { RoseFlower } from "../scene/RoseFlower";
import { SceneBoundary } from "../scene/SceneBoundary";

/** Camera directions: polar angle from the flower axis, azimuth (degrees) */
const VIEWS = {
  hero: { ...HERO_VIEW, zoom: 1 },
  top: { polar: 2, azimuth: 0, zoom: 1 },
  side: { polar: 84, azimuth: 20, zoom: 1 },
  back: { polar: 55, azimuth: 200, zoom: 1 },
  close: { polar: 30, azimuth: 20, zoom: 0.3 },
  // Grazing the outer petals, where the thickness of each digit shows.
  macro: { polar: 74, azimuth: 20, zoom: 0.34 },
};
type View = keyof typeof VIEWS;
interface StageProps {
  count: number;
  view: View;
  spin: boolean;
  detail?: DigitDetail;
}

function Stage({ count, view, spin, detail }: StageProps) {
  const rose = useMemo(() => createRose(count), [count]);
  const size = useThree((state) => state.size);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const distance = fitDistance(rose.radius, size.width, size.height);

  useEffect(() => {
    const { polar, azimuth, zoom } = VIEWS[view];
    camera.position.set(...orbitPosition(polar, azimuth, distance * zoom));
    camera.lookAt(0, 0, 0);
    if (camera instanceof PerspectiveCamera) camera.updateProjectionMatrix();
    invalidate();
  }, [view, distance, camera, invalidate]);

  // Frame timing, readable from the console or a test script.
  useFrame(({ gl }) => {
    const stats = ((window as unknown as { __rose?: { frames: number; calls: number; triangles: number } }).__rose ??= {
      frames: 0,
      calls: 0,
      triangles: 0,
    });
    stats.frames++;
    stats.calls = gl.info.render.calls;
    stats.triangles = gl.info.render.triangles;
  });

  return (
    <>
      <RoseFlower rose={rose} distance={distance} detail={detail} />
      <OrbitControls makeDefault enablePan={false} autoRotate={spin} autoRotateSpeed={0.6} />
    </>
  );
}

export default function RosePreview() {
  const query = useMemo(() => new URLSearchParams(window.location.search), []);
  const reducedMotion = useReducedMotion();
  const profile = useMemo(() => readRoseProfile(), []);
  // ?lod=full or ?lod=lite fixes the level of detail, for comparing the two.
  const lod = query.get("lod");
  const detail = lod === "full" || lod === "lite" ? lod : undefined;
  const [view, setView] = useState<View>(() => {
    const asked = query.get("view") as View | null;
    return asked && asked in VIEWS ? asked : "hero";
  });
  const [count, setCount] = useState(() => Number(query.get("count")) || profile.count);
  const [rotate, setRotate] = useState(query.get("spin") !== "0");
  const spin = rotate && !reducedMotion;

  return (
    <main className="fixed inset-0">
      <div aria-hidden="true" className="atmosphere-glow absolute inset-0" />
      <div className="absolute inset-0">
        <SceneBoundary
          fallback={<p className="grid h-full place-items-center">WebGL is unavailable.</p>}
        >
          <Canvas
              camera={{ fov: ROSE_FOV, near: 0.05, far: 100, position: [0, 6, 6] }}
              dpr={[1, profile.maxDpr]}
              frameloop={spin ? "always" : "demand"}
              gl={{ antialias: true, alpha: true }}
            >
              <Stage count={count} view={view} spin={spin} detail={detail} />
          </Canvas>
        </SceneBoundary>
      </div>
      {query.get("ui") !== "0" && (
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 text-sm">
          {(Object.keys(VIEWS) as View[]).map((name) => (
            <button key={name} type="button" onClick={() => setView(name)} className="cursor-pointer border px-2 py-1" aria-pressed={name === view}>
              {name}
            </button>
          ))}
          {[2200, 2800, 4200, 6000].map((n) => (
            <button key={n} type="button" onClick={() => setCount(n)} className="cursor-pointer border px-2 py-1" aria-pressed={n === count}>
              {n}
            </button>
          ))}
          <button type="button" onClick={() => setRotate((on) => !on)} className="cursor-pointer border px-2 py-1" aria-pressed={spin}>
            spin
          </button>
          <span>{count} digits</span>
        </div>
      )}
    </main>
  );
}
