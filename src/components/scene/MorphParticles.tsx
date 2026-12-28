"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type ShaderMaterial,
} from "three";
import { theme } from "@/config/theme";
import { createMorphSeeds } from "@/lib/morphField";
import type { TransitionValues } from "@/types/experience";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDisperse;
  uniform float uConverge;
  uniform float uSpread;
  attribute vec3 aDrift;
  attribute vec2 aTarget;
  attribute vec3 aSeed;
  varying float vTone;
  varying float vTwinkle;

  // Each particle starts a little later than the one before it.
  float staggered(float progress, float delay) {
    return smoothstep(0.0, 1.0, clamp((progress - delay * 0.3) / 0.7, 0.0, 1.0));
  }

  void main() {
    float out_ = staggered(uDisperse, aSeed.x);
    float in_ = staggered(uConverge, aSeed.y);

    vec3 scattered = position + aDrift * uSpread;
    vec3 p = mix(position, scattered, out_);
    p = mix(p, vec3(aTarget, aDrift.z * 14.0), in_);

    // A gentle swirl while in flight, and a slow shimmer at rest.
    float flight = sin(in_ * 3.14159265);
    p.xy += vec2(-aDrift.y, aDrift.x) * flight * uSpread * 0.45;
    p.x += sin(uTime * 0.8 + aSeed.x * 6.283) * 2.5 * out_;
    p.y += cos(uTime * 0.7 + aSeed.y * 6.283) * 2.5 * out_;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (2.5 + aSeed.z * aSeed.z * 4.0) * uPixelRatio * (8.0 / -mvPosition.z);

    // Independent of size: mostly the two reds, a few highlights.
    vTone = fract(aSeed.z * 7.13);
    vTwinkle = 0.75 + 0.25 * sin(uTime * 2.0 + aSeed.x * 40.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uDeep;
  uniform vec3 uMain;
  uniform vec3 uLight;
  varying float vTone;
  varying float vTwinkle;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float falloff = smoothstep(0.5, 0.05, d);
    vec3 color = mix(uDeep, uMain, step(0.28, vTone));
    color = mix(color, uLight, step(0.85, vTone));
    gl_FragColor = vec4(color, falloff * vTwinkle * uOpacity);
    #include <colorspace_fragment>
  }
`;

interface MorphParticlesProps {
  /** xy pairs on the π glyph */
  source: Float32Array;
  /** xy pairs on the digits */
  target: Float32Array;
  values: RefObject<TransitionValues>;
}

export function MorphParticles({ source, target, values }: MorphParticlesProps) {
  const material = useRef<ShaderMaterial>(null);
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const size = useThree((state) => state.size);
  const count = source.length / 2;

  const { drift, seeds } = useMemo(() => createMorphSeeds(count), [count]);
  // Built and disposed here: attributes declared as JSX children are detached
  // before their geometry is disposed, which leaves their GPU buffers behind.
  const geometry = useMemo(() => {
    const xyz = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      xyz[i * 3] = source[i * 2];
      xyz[i * 3 + 1] = source[i * 2 + 1];
    }
    return new BufferGeometry()
      .setAttribute("position", new BufferAttribute(xyz, 3))
      .setAttribute("aDrift", new BufferAttribute(drift, 3))
      .setAttribute("aTarget", new BufferAttribute(target, 2))
      .setAttribute("aSeed", new BufferAttribute(seeds, 3));
  }, [source, target, drift, seeds, count]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uDisperse: { value: 0 },
      uConverge: { value: 0 },
      uSpread: { value: 0 },
      uOpacity: { value: 0 },
      uDeep: { value: new Color(theme.colors.primary) },
      uMain: { value: new Color(theme.colors.particle) },
      uLight: { value: new Color(theme.colors.highlight) },
    }),
    [],
  );

  useFrame((_, delta) => {
    const shader = material.current;
    if (!shader) return;
    const u = shader.uniforms;
    u.uTime.value += Math.min(delta, 0.1);
    u.uPixelRatio.value = pixelRatio;
    u.uSpread.value = Math.min(size.width, size.height) * 0.24;
    u.uDisperse.value = values.current.disperse;
    u.uConverge.value = values.current.converge;
    // The shimmer on 3.14 clears as soon as it starts to unfold.
    const resting = Math.max(1 - values.current.unfold * 6, 0) * values.current.fade;
    u.uOpacity.value = values.current.particles * resting * theme.effects.particleOpacity;
  });

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
