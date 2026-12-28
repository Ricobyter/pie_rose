"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, Color, type ShaderMaterial } from "three";
import { theme } from "@/config/theme";
import { createParticleField } from "@/lib/particles";

const BOUNDS = [18, 12, 8] as const;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aScale;
  attribute float aPhase;
  attribute float aTint;
  varying float vAlpha;
  varying float vTint;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + aPhase) * 0.25;
    p.y += cos(uTime * 0.09 + aPhase * 1.7) * 0.3;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (26.0 / -mvPosition.z);

    vAlpha = 0.42 + 0.28 * sin(uTime * 0.45 + aPhase * 3.0);
    vTint = aTint;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uMain;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vTint;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float falloff = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(mix(uLight, uMain, vTint), falloff * vAlpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

interface AtmosphereParticlesProps {
  count: number;
  animate: boolean;
}

/**
 * Drifting dust, animated entirely on the GPU. The geometry and material are
 * declared in JSX, so React Three Fiber disposes them on unmount.
 */
export function AtmosphereParticles({ count, animate }: AtmosphereParticlesProps) {
  const material = useRef<ShaderMaterial>(null);
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const field = useMemo(() => createParticleField(count, BOUNDS), [count]);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uLight: { value: new Color(theme.colors.highlight) },
      uMain: { value: new Color(theme.colors.particle) },
      uOpacity: { value: theme.effects.particleOpacity },
    }),
    [],
  );

  useFrame((_, delta) => {
    const shader = material.current;
    if (!shader) return;
    shader.uniforms.uPixelRatio.value = pixelRatio;
    // Clamp so returning to a background tab does not jump the drift.
    if (animate) shader.uniforms.uTime.value += Math.min(delta, 0.1);
  });

  return (
    <points key={count} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[field.positions, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[field.scales, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[field.phases, 1]} />
        <bufferAttribute attach="attributes-aTint" args={[field.tints, 1]} />
      </bufferGeometry>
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
