"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { fieldDecimals, layoutDigitField } from "@/lib/digitFieldLayout";
import { layoutLine } from "@/lib/digitLayout";
import { sampleGlyphs } from "@/lib/glyphRaster";
import { PI_SHORT } from "@/lib/pi";
import { formatPi } from "@/lib/piDigits";
import { createRandom } from "@/lib/random";
import type { ExperiencePhase, SymbolOrigin, TransitionValues } from "@/types/experience";
import { DigitField } from "./DigitField";
import { MorphParticles } from "./MorphParticles";
import { FIELD_CAMERA, RoseBloom } from "./RoseBloom";

/** How far the camera eases in while π becomes 3.14, world units */
const PUSH_DEPTH = 0.4;

interface TransformationProps {
  phase: ExperiencePhase;
  /** Digits in the finished rose */
  roseCount: number;
  caption: number;
  origin: SymbolOrigin;
  values: RefObject<TransitionValues>;
  particleCount: number;
  animate: boolean;
}

/**
 * Everything that turns π into digits, and the digits into the rose. Field
 * children work in CSS pixels; the group scales them into world units on the
 * z = 0 plane.
 */
export function Transformation({
  phase,
  roseCount,
  caption,
  origin,
  values,
  particleCount,
  animate,
}: TransformationProps) {
  const size = useThree((state) => state.size);
  const group = useRef<Group>(null);
  const pixels = useRef<Group>(null);
  const time = useRef(0);
  const { fontFamily } = origin;

  const digits = useMemo(
    () => layoutLine(PI_SHORT, fontFamily, size.width, size.height),
    [fontFamily, size.width, size.height],
  );

  const blooming = phase === "roseTransforming" || phase === "rose" || phase === "leaving";
  // Once the digits set out, their number is fixed, whatever the window does.
  const [locked, setLocked] = useState<number | null>(null);
  const live = fieldDecimals(size.width, size.height);
  if (blooming && locked === null) setLocked(live);
  const decimals = locked ?? live;
  const text = useMemo(() => formatPi(decimals), [decimals]);
  const slots = useMemo(
    () => layoutDigitField(text.length, size.width, size.height),
    [text, size.width, size.height],
  );

  // π is sampled once, where it was on screen at the moment of the click.
  const [startSize] = useMemo(() => [size], [origin]); // eslint-disable-line react-hooks/exhaustive-deps
  const source = useMemo(
    () =>
      sampleGlyphs(
        [{ char: "π", ...origin }],
        fontFamily,
        startSize.width,
        startSize.height,
        particleCount,
        createRandom(3),
      ),
    [origin, fontFamily, startSize, particleCount],
  );
  const target = useMemo(
    () => sampleGlyphs(digits, fontFamily, size.width, size.height, particleCount, createRandom(14)),
    [digits, fontFamily, size.width, size.height, particleCount],
  );

  // World units per CSS pixel on the z = 0 plane, for the resting camera.
  const pixel = (2 * FIELD_CAMERA.z * Math.tan((FIELD_CAMERA.fov * Math.PI) / 360)) / size.height;

  useFrame(({ camera }, delta) => {
    // From here the field holds still and the rose owns the camera.
    if (blooming) return;
    const { push, settle, unfold } = values.current;
    // In on 3.14, then back out as the field spreads.
    camera.position.z = FIELD_CAMERA.z - push * (1 - unfold) * PUSH_DEPTH;

    const node = group.current;
    if (!node || !animate) return;
    time.current += Math.min(delta, 0.1);
    const t = time.current;
    node.position.y = Math.sin(t * 0.7) * 9 * pixel * settle;
    // A slight turn reveals the depth of the particle layer.
    // The field turns a little further than 3.14 did, to show its depth.
    node.rotation.y = Math.sin(t * 0.23) * (0.07 + 0.05 * unfold) * settle;
    node.rotation.x = Math.sin(t * 0.47) * 0.025 * settle;
  });

  return (
    <>
      {phase !== "rose" && phase !== "leaving" && (
        <group ref={group}>
          <group ref={pixels} scale={pixel}>
            <DigitField
              text={text}
              head={digits}
              slots={slots}
              fontFamily={fontFamily}
              values={values}
              animate={animate && !blooming}
            />
            {animate && !blooming && (
              <MorphParticles source={source} target={target} values={values} />
            )}
          </group>
        </group>
      )}
      {/* Built while 3.14 rests, long before it is needed. */}
      {phase !== "transforming" && (
        <RoseBloom
          phase={phase}
          values={values}
          field={pixels}
          text={text}
          slots={slots}
          count={roseCount}
          caption={caption}
          animate={animate}
        />
      )}
    </>
  );
}
