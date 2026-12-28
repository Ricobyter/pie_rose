"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
  type ShaderMaterial,
} from "three";
import type { FieldSlot } from "@/lib/digitFieldLayout";
import {
  ATLAS_CHARS,
  ATLAS_COLUMNS,
  ATLAS_FONT_SIZE,
  ATLAS_ROWS,
  CELL_BASELINE,
  CELL_HEIGHT,
  CELL_WIDTH,
  getGlyphAtlas,
} from "@/lib/glyphAtlas";
import type { GlyphPlacement, TransitionValues } from "@/types/experience";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  uniform float uUnfold;
  uniform float uFade;
  uniform vec2 uCell;
  attribute vec4 aFrom;   // xy, z, font scale
  attribute vec4 aTo;     // xy, z, font scale
  attribute vec4 aInfo;   // atlas index, delay, final alpha, head index or -1
  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    float p = smoothstep(0.0, 1.0, clamp((uUnfold - aInfo.y * 0.55) / 0.45, 0.0, 1.0));
    float flight = sin(p * 3.14159265);

    vec3 center = mix(aFrom.xyz, aTo.xyz, p);
    // Arc towards the viewer while travelling.
    center.z += flight * 90.0;
    center.y += flight * 28.0 * sin(aInfo.y * 18.0);
    // Each character floats on its own phase once it has arrived.
    float phase = aInfo.y * 97.0;
    center.x += sin(uTime * 0.5 + phase) * 1.6 * p;
    center.y += cos(uTime * 0.62 + phase * 1.3) * 2.4 * p;
    center.z += sin(uTime * 0.4 + phase * 2.1) * 9.0 * p;

    vec3 local = center + vec3(position.xy * uCell * mix(aFrom.w, aTo.w, p), 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local, 1.0);

    float column = mod(aInfo.x, ${ATLAS_COLUMNS}.0);
    float row = floor(aInfo.x / ${ATLAS_COLUMNS}.0);
    vUv = vec2(
      (column + uv.x) / ${ATLAS_COLUMNS}.0,
      1.0 - (row + 1.0 - uv.y) / ${ATLAS_ROWS}.0
    );

    // The head ("3.14") appears left to right; the rest fade in as they leave it.
    float head = aInfo.w < 0.0 ? 0.0 : clamp((uReveal - aInfo.w * 0.1) / 0.6, 0.0, 1.0);
    float arrival = aInfo.w < 0.0 ? smoothstep(0.0, 0.3, p) : head;
    float depthShade = mix(1.0, clamp(0.95 + center.z / 400.0, 0.65, 1.0), p);
    vAlpha = arrival * mix(1.0, aTo.w > 0.0 ? aInfo.z : 1.0, p) * depthShade * uFade;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 texel = texture2D(uAtlas, vUv);
    float alpha = texel.a * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(texel.rgb, alpha);
    #include <colorspace_fragment>
  }
`;

interface DigitFieldProps {
  /** The whole sequence, beginning with the head, e.g. "3.14159…" */
  text: string;
  /** Large layout of the first characters, shown before unfolding */
  head: readonly GlyphPlacement[];
  /** Final position of every character in `text` */
  slots: readonly FieldSlot[];
  fontFamily: string;
  values: RefObject<TransitionValues>;
  animate: boolean;
}

/**
 * All characters as one instanced draw call. The same instances form the large
 * 3.14 and then unfold into the field; motion is computed in the shader.
 */
export function DigitField({ text, head, slots, fontFamily, values, animate }: DigitFieldProps) {
  const atlas = useMemo(() => {
    const drawn = getGlyphAtlas(fontFamily);
    const texture = new CanvasTexture(drawn.canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return { ...drawn, texture };
  }, [fontFamily]);

  const geometry = useMemo(() => {
    const count = slots.length;
    const from = new Float32Array(count * 4);
    const to = new Float32Array(count * 4);
    const info = new Float32Array(count * 4);
    // Vertical distance from the baseline to a cell's centre, per font px.
    const lift = (CELL_BASELINE - CELL_HEIGHT / 2) / ATLAS_FONT_SIZE;
    const last = head[head.length - 1];

    slots.forEach((slot, i) => {
      const inHead = i < head.length;
      const glyph = inHead ? head[i] : last;
      const char = text[i];
      const centreX = glyph.x + (atlas.advances[glyph.char] * glyph.fontSize) / ATLAS_FONT_SIZE / 2;
      // Later characters start small, hidden behind the last head character.
      const fromSize = inHead ? glyph.fontSize : slot.fontSize;

      from.set(
        [
          centreX,
          glyph.baseline + lift * glyph.fontSize,
          inHead ? 0 : -40,
          fromSize / ATLAS_FONT_SIZE,
        ],
        i * 4,
      );
      to.set(
        [slot.x, slot.baseline + lift * slot.fontSize, slot.z, slot.fontSize / ATLAS_FONT_SIZE],
        i * 4,
      );
      info.set(
        [
          ATLAS_CHARS.indexOf(char),
          inHead ? 0 : (i - head.length) / (count - head.length),
          slot.alpha,
          inHead ? i : -1,
        ],
        i * 4,
      );
    });

    const plane = new PlaneGeometry(1, 1);
    const instanced = new InstancedBufferGeometry();
    instanced.setIndex(plane.getIndex());
    instanced.setAttribute("position", plane.getAttribute("position"));
    instanced.setAttribute("uv", plane.getAttribute("uv"));
    instanced.setAttribute("aFrom", new InstancedBufferAttribute(from, 4));
    instanced.setAttribute("aTo", new InstancedBufferAttribute(to, 4));
    instanced.setAttribute("aInfo", new InstancedBufferAttribute(info, 4));
    instanced.instanceCount = count;
    return instanced;
  }, [text, head, slots, atlas]);

  useEffect(() => () => atlas.texture.dispose(), [atlas]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uUnfold: { value: 0 },
      uFade: { value: 1 },
      uCell: { value: new Vector2(CELL_WIDTH, CELL_HEIGHT) },
      uAtlas: { value: atlas.texture },
    }),
    [atlas],
  );

  useFrame((_, delta) => {
    const shader = material.current;
    if (!shader) return;
    const u = shader.uniforms;
    if (animate) u.uTime.value += Math.min(delta, 0.1);
    u.uAtlas.value = atlas.texture;
    u.uReveal.value = values.current.reveal;
    u.uUnfold.value = values.current.unfold;
    u.uFade.value = values.current.fade;
  });

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
