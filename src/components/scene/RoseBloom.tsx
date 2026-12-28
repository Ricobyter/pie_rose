"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  PerspectiveCamera,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type ShaderMaterial,
} from "three";
import { theme } from "@/config/theme";
import type { FieldSlot } from "@/lib/digitFieldLayout";
import { createBloomPlan, createBloomSources, fieldDigitIndices } from "@/lib/roseBloom";
import { frameRose, HERO_VIEW, orbitPosition, ROSE_FOV, type Framing } from "@/lib/roseCamera";
import { getRose, type RoseGeometry } from "@/lib/roseGeometry";
import type { ExperiencePhase, TransitionValues } from "@/types/experience";
import { createBloomUniforms, RoseFlower, type Bloom } from "./RoseFlower";

/** The camera the landing screen and the digit field are seen with */
export const FIELD_CAMERA = { z: 8, fov: 50 };
const HEAD_LENGTH = 4;
/** Turn of the finished rose, degrees per second, eased in over a few seconds */
const SPIN_SPEED = 3;
const SPIN_EASE = 4;

interface RoseBloomProps {
  phase: ExperiencePhase;
  values: RefObject<TransitionValues>;
  /** The group whose children are laid out in field pixels */
  field: RefObject<Group | null>;
  text: string;
  slots: readonly FieldSlot[];
  count: number;
  /** Pixels at the bottom to keep the rose clear of */
  caption: number;
  animate: boolean;
}

function resetCamera(camera: PerspectiveCamera) {
  camera.position.set(0, 0, FIELD_CAMERA.z);
  camera.lookAt(0, 0, 0);
  camera.fov = FIELD_CAMERA.fov;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

/**
 * The mutable side of the bloom: what is captured when it starts, and what
 * changes every frame. Kept outside React, which never needs to re-render for it.
 */
class BloomController implements Bloom {
  readonly plan: Bloom["plan"];
  readonly sources: Bloom["sources"];
  readonly uniforms = createBloomUniforms();
  private captured = false;
  private spin = 0;
  private settledFor = 0;
  private readonly start = new Vector3();
  private startSize = 0;

  constructor(private readonly rose: RoseGeometry, sourceCount: number) {
    this.plan = createBloomPlan(rose, sourceCount);
    this.sources = {
      source: new Float32Array(rose.count * 4),
      extra: new Float32Array(rose.count * 3),
      version: 0,
    };
  }

  /** Freezes the field exactly as it is on screen. Only the first call counts. */
  capture(pixels: Group, text: string, slots: readonly FieldSlot[]) {
    if (this.captured) return;
    this.captured = true;
    const u = this.uniforms;
    pixels.updateWorldMatrix(true, false);
    u.uField.value.copy(pixels.matrixWorld);
    const turn = pixels.getWorldQuaternion(new Quaternion());
    u.uFieldQuat.value.set(turn.x, turn.y, turn.z, turn.w);
    // The field's mesh comes first; its clock drives the floating.
    u.uClock.value = (pixels.children[0] as Mesh<never, ShaderMaterial>).material.uniforms.uTime.value;
    createBloomSources(text, slots, HEAD_LENGTH, this.rose.count, this.sources);
    this.sources.version++;

    const dot = slots[text.indexOf(".")];
    this.start.set(dot.x, dot.baseline + 0.06 * dot.fontSize, dot.z).applyMatrix4(pixels.matrixWorld);
    this.startSize = 0.05 * dot.fontSize * u.uField.value.getMaxScaleOnAxis();
  }

  /** Advances the shader and the camera to match the timeline's values. */
  update(
    camera: PerspectiveCamera,
    v: TransitionValues,
    { settled, spinning, framing, width, height, delta }: FrameState,
  ) {
    const narrow = width < height;
    const { distance, shift } = framing;
    const u = this.uniforms;
    u.uBloom.value = v.bloom;
    u.uSettled.value = settled ? 1 : 0;
    u.uOpacity.value = v.emerge;
    u.uCloudScale.value.set(narrow ? 0.55 : 1, narrow ? 1.3 : 0.92, 0.92);
    u.uEye.value.set(...orbitPosition(HERO_VIEW.polar, HERO_VIEW.azimuth, distance));

    if (settled && spinning) {
      const step = Math.min(delta, 0.1);
      this.settledFor += step;
      this.spin += step * SPIN_SPEED * Math.min(this.settledFor / SPIN_EASE, 1);
    }

    // Pull back for the cloud, then come round and down to the hero view.
    const cloudDistance = narrow ? 13.5 : 11.5;
    const pulled = FIELD_CAMERA.z + (cloudDistance - FIELD_CAMERA.z) * v.pull;
    camera.position.set(
      ...orbitPosition(
        90 + (HERO_VIEW.polar - 90) * v.orbit,
        HERO_VIEW.azimuth * v.orbit + this.spin,
        pulled + (distance - pulled) * v.orbit,
      ),
    );
    camera.lookAt(0, 0, 0);
    const fov = FIELD_CAMERA.fov + (ROSE_FOV - FIELD_CAMERA.fov) * v.orbit;
    camera.fov = fov;
    // Raise the picture as the flower settles, to leave room for the words.
    camera.setViewOffset(width, height, 0, shift * v.orbit, width, height);
  }

  /** The decimal point drifts to the heart of the flower and goes out. */
  fadePoint(dot: Mesh, seconds: number, visible: boolean) {
    const gone = Math.min(seconds / 4, 1);
    dot.visible = visible && gone < 1;
    dot.position.copy(this.start).multiplyScalar(1 - gone * gone);
    dot.scale.setScalar(this.startSize * (1 - 0.7 * gone));
    (dot.material as MeshBasicMaterial).opacity = 1 - gone;
  }
}

interface FrameState {
  settled: boolean;
  spinning: boolean;
  framing: Framing;
  width: number;
  height: number;
  delta: number;
}

/**
 * The finished rose, built ahead of time and kept hidden until the field sets
 * out towards it. Owns the camera from then on.
 */
export function RoseBloom({
  phase,
  values,
  field,
  text,
  slots,
  count,
  caption,
  animate,
}: RoseBloomProps) {
  const sourceCount = useMemo(() => fieldDigitIndices(text).filter((k) => k >= 0).length, [text]);
  const rose = useMemo(() => getRose(count), [count]);
  const bloom = useMemo(() => new BloomController(rose, sourceCount), [rose, sourceCount]);

  const size = useThree((state) => state.size);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const framing = useMemo(
    () => frameRose(rose.positions, rose.radius, size.width, size.height, caption),
    [rose, size.width, size.height, caption],
  );

  // Compile the shader now, so the first frame of the bloom does not stall.
  useEffect(() => {
    void gl.compileAsync(scene, camera);
  }, [gl, scene, camera, bloom]);

  // A replay unmounts the rose: hand the camera back as the landing expects it.
  useEffect(
    () => () => {
      if (!(camera instanceof PerspectiveCamera)) return;
      resetCamera(camera);
    },
    [camera],
  );

  const root = useRef<Group>(null);
  const point = useRef<Mesh>(null);
  const pointColor = useMemo(() => new Color(theme.colors.highlight), []);

  useFrame(({ camera }, delta) => {
    const node = root.current;
    const pixels = field.current;
    const blooming = phase === "roseTransforming" || phase === "rose" || phase === "leaving";
    if (!node || !blooming || !(camera instanceof PerspectiveCamera)) return;

    // The field is gone once the rose is complete; by then this has run.
    if (pixels) bloom.capture(pixels, text, slots);
    const v = values.current;
    bloom.update(camera, v, {
      settled: phase !== "roseTransforming",
      spinning: animate,
      framing,
      width: size.width,
      height: size.height,
      delta,
    });
    node.visible = v.emerge > 0;
    if (point.current) bloom.fadePoint(point.current, v.bloom, animate);
  });

  return (
    <>
      <group ref={root} visible={false}>
        <RoseFlower rose={rose} distance={framing.distance} bloom={bloom} />
      </group>
      <mesh ref={point} visible={false}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial color={pointColor} transparent depthWrite={false} />
      </mesh>
    </>
  );
}
