"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  PerspectiveCamera,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Group,
  type Mesh,
} from "three";
import { theme } from "@/config/theme";
import { createDigitGeometry, type DigitDetail } from "@/lib/digitGeometry";
import type { BloomPlan, BloomSources } from "@/lib/roseBloom";
import type { RoseGeometry } from "@/lib/roseGeometry";
import { roseFragmentShader, roseVertexShader } from "./roseShader";

/** Direction towards the key light, in world space: high, front-left. */
const KEY_LIGHT = new Vector3(-0.45, 0.8, 0.45).normalize();
/**
 * Digit height in device pixels at which bevels become worth drawing, and the
 * lower one at which they are dropped again, so the two do not flicker.
 */
const FULL_ABOVE = 30;
const LITE_BELOW = 26;

/** `flight` is the closed solid, for digits that may be seen from behind. */
type Level = DigitDetail | "flight";

/** Uniforms driven from outside while the rose assembles itself. */
export function createBloomUniforms() {
  const [top, middle, base] = theme.gradients.digits;
  return {
    uBloom: { value: 0 },
    uSettled: { value: 0 },
    uClock: { value: 0 },
    uField: { value: new Matrix4() },
    uFieldQuat: { value: new Vector4(0, 0, 0, 1) },
    uCloudScale: { value: new Vector3(1, 1, 1) },
    uEye: { value: new Vector3() },
    uFlatTop: { value: new Color(top) },
    uFlatMiddle: { value: new Color(middle) },
    uFlatBase: { value: new Color(base) },
    uOpacity: { value: 1 },
  };
}

export interface Bloom {
  plan: BloomPlan;
  /** Filled in when the bloom begins; `version` then changes. */
  sources: BloomSources & { version: number };
  uniforms: ReturnType<typeof createBloomUniforms>;
}

interface Batch {
  geometries: Partial<Record<Level, InstancedBufferGeometry>>;
  /** Copies the current sources into this digit's instances. */
  refill: () => void;
}

/**
 * One instanced geometry per digit, holding every place that digit appears.
 * All levels of detail share the same instance data.
 */
function createDigitBatches(rose: RoseGeometry, bloom?: Bloom): Batch[] {
  const places: number[][] = Array.from({ length: 10 }, () => []);
  rose.digits.forEach((digit, i) => places[digit].push(i));

  return places.map((indices, digit) => {
    const fill = (out: Float32Array, source: Float32Array, width: number) => {
      indices.forEach((i, n) => out.set(source.subarray(i * width, (i + 1) * width), n * width));
      return out;
    };
    const pick = (source: Float32Array, width: number) =>
      new InstancedBufferAttribute(fill(new Float32Array(indices.length * width), source, width), width);

    const info = new Float32Array(indices.length * 4);
    indices.forEach((i, n) =>
      info.set([rose.sizes[i], rose.tones[i], rose.heights[i], rose.rims[i]], n * 4),
    );
    const instances: Record<string, InstancedBufferAttribute> = {
      aPosition: pick(rose.positions, 3),
      aRight: pick(rose.right, 3),
      aUp: pick(rose.up, 3),
      aInfo: new InstancedBufferAttribute(info, 4),
    };
    if (bloom) {
      Object.assign(instances, {
        aCloud: pick(bloom.plan.cloud, 3),
        aTiming: pick(bloom.plan.timing, 4),
        aSpin: pick(bloom.plan.spin, 4),
        aQuat: pick(bloom.plan.orientation, 4),
        aSource: pick(bloom.sources.source, 4),
        aExtra: pick(bloom.sources.extra, 3),
      });
    }

    const build = (level: Level) => {
      const glyph = createDigitGeometry(digit, level === "full" ? "full" : "lite", level === "flight");
      const geometry = new InstancedBufferGeometry();
      geometry.setIndex(glyph.index);
      geometry.setAttribute("position", glyph.getAttribute("position"));
      geometry.setAttribute("normal", glyph.getAttribute("normal"));
      for (const [name, attribute] of Object.entries(instances)) {
        geometry.setAttribute(name, attribute);
      }
      geometry.instanceCount = indices.length;
      return geometry;
    };

    return {
      geometries: {
        full: build("full"),
        lite: build("lite"),
        ...(bloom && { flight: build("flight") }),
      },
      refill() {
        if (!bloom) return;
        fill(instances.aSource.array as Float32Array, bloom.sources.source, 4);
        fill(instances.aExtra.array as Float32Array, bloom.sources.extra, 3);
        instances.aSource.needsUpdate = true;
        instances.aExtra.needsUpdate = true;
      },
    };
  });
}

interface RoseFlowerProps {
  rose: RoseGeometry;
  /** Camera distance to the flower's centre at rest, for depth shading */
  distance: number;
  /** Fixes the level of detail instead of following the camera */
  detail?: DigitDetail;
  /** Present when the rose assembles itself from the digit field */
  bloom?: Bloom;
}

/** The rose: nothing but solid digits, in ten instanced draw calls. */
export function RoseFlower({ rose, distance, detail, bloom }: RoseFlowerProps) {
  const batches = useMemo(() => createDigitBatches(rose, bloom), [rose, bloom]);
  useEffect(
    () => () => batches.forEach(({ geometries }) => Object.values(geometries).forEach((g) => g.dispose())),
    [batches],
  );

  const material = useMemo(() => {
    const [heart, body, outer, highlight] = theme.gradients.rose.map((hex) => new Color(hex));
    return new ShaderMaterial({
      defines: bloom ? { BLOOM: "" } : {},
      uniforms: {
        uLight: { value: KEY_LIGHT },
        uHeart: { value: heart },
        uBody: { value: body },
        uOuter: { value: outer },
        uHighlight: { value: highlight },
        uGlow: { value: theme.effects.glowIntensity },
        uDistance: { value: 1 },
        uRadius: { value: 1 },
        uOpacity: { value: 1 },
        ...bloom?.uniforms,
      },
      vertexShader: roseVertexShader,
      fragmentShader: roseFragmentShader,
    });
  }, [bloom]);
  useEffect(() => () => material.dispose(), [material]);

  const group = useRef<Group>(null);
  const filled = useRef(0);
  const [level, setLevel] = useState<Level>(bloom ? "flight" : "lite");
  const height = useMemo(() => rose.sizes.reduce((a, b) => a + b, 0) / rose.count, [rose]);

  useFrame(({ camera, size, viewport }) => {
    const mesh = group.current?.children[0] as Mesh<InstancedBufferGeometry, ShaderMaterial> | undefined;
    if (!mesh) return;
    mesh.material.uniforms.uDistance.value = distance;
    mesh.material.uniforms.uRadius.value = rose.radius;
    // Blend only while fading in; a settled rose stays opaque.
    mesh.material.transparent = mesh.material.uniforms.uOpacity.value < 1;

    if (bloom && filled.current !== bloom.sources.version) {
      filled.current = bloom.sources.version;
      batches.forEach((batch) => batch.refill());
    }

    if (bloom && !bloom.uniforms.uSettled.value) return setLevel("flight");
    if (detail) return setLevel(detail);
    if (!(camera instanceof PerspectiveCamera)) return;
    const visible = 2 * camera.position.length() * Math.tan((camera.fov * Math.PI) / 360);
    const pixels = (height / visible) * size.height * viewport.dpr;
    setLevel((current) =>
      pixels > FULL_ABOVE ? "full" : pixels < LITE_BELOW || current === "flight" ? "lite" : current,
    );
  });

  return (
    <group ref={group}>
      {batches.map(({ geometries }, digit) => (
        <mesh
          key={digit}
          geometry={geometries[level] ?? geometries.lite}
          material={material}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
