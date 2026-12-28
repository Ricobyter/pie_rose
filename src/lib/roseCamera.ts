/** The approved views of the rose. Shared by the preview and the experience. */

export const ROSE_FOV = 34;

/** Camera direction for the hero view: angle from the flower axis, and azimuth (degrees) */
export const HERO_VIEW = { polar: 40, azimuth: 20 };

/** Distance that fits the flower in both directions. */
export function fitDistance(radius: number, width: number, height: number): number {
  const vertical = (ROSE_FOV * Math.PI) / 360;
  const horizontal = Math.atan(Math.tan(vertical) * (width / height));
  return (radius * 1.16) / Math.sin(Math.min(vertical, horizontal));
}

/** A point `distance` from the origin, seen from the given angles in degrees. */
export function orbitPosition(polar: number, azimuth: number, distance: number): [number, number, number] {
  const p = (polar * Math.PI) / 180;
  const a = (azimuth * Math.PI) / 180;
  return [distance * Math.sin(p) * Math.sin(a), distance * Math.cos(p), distance * Math.sin(p) * Math.cos(a)];
}

export interface Framing {
  /** Camera distance from the flower's centre */
  distance: number;
  /** Pixels the picture is moved up, to clear the caption below */
  shift: number;
}

/** Room a digit takes around its centre, in flower units */
const DIGIT_MARGIN = 0.08;

/**
 * Places the hero view so the rose stays above a caption `caption` pixels tall
 * at every angle of its slow turn. Never closer than the approved view.
 */
export function frameRose(
  positions: Float32Array,
  radius: number,
  width: number,
  height: number,
  caption: number,
): Framing {
  const tanV = Math.tan((ROSE_FOV * Math.PI) / 360);
  const views = Array.from({ length: 12 }, (_, i) => {
    const eye = orbitPosition(HERO_VIEW.polar, HERO_VIEW.azimuth + i * 30, 1);
    const length = Math.hypot(eye[2], eye[0]);
    const right = [eye[2] / length, 0, -eye[0] / length];
    const up = [
      eye[1] * right[2] - eye[2] * right[1],
      eye[2] * right[0] - eye[0] * right[2],
      eye[0] * right[1] - eye[1] * right[0],
    ];
    return { eye, right, up };
  });

  /** Highest, lowest and widest extent on screen, as fractions of half a screen. */
  const extent = (distance: number) => {
    let top = -Infinity;
    let bottom = Infinity;
    let side = 0;
    for (const { eye, right, up } of views) {
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const y = positions[i + 1];
        const z = positions[i + 2];
        const depth = distance - (x * eye[0] + y * eye[1] + z * eye[2]);
        const across = x * right[0] + z * right[2];
        const above = x * up[0] + y * up[1] + z * up[2];
        top = Math.max(top, (above + DIGIT_MARGIN) / (depth * tanV));
        bottom = Math.min(bottom, (above - DIGIT_MARGIN) / (depth * tanV));
        side = Math.max(side, (Math.abs(across) + DIGIT_MARGIN) / ((depth * tanV * width) / height));
      }
    }
    return { top, bottom, side };
  };

  const margin = height * 0.04;
  const room = Math.max(height - margin - caption, height * 0.3);
  const fits = (distance: number) => {
    const { top, bottom, side } = extent(distance);
    return ((top - bottom) * height) / 2 <= room && side <= 0.95;
  };

  let distance = fitDistance(radius, width, height);
  if (!fits(distance)) {
    let near = distance;
    let far = distance * 4;
    for (let i = 0; i < 12; i++) {
      const middle = (near + far) / 2;
      if (fits(middle)) far = middle;
      else near = middle;
    }
    distance = far;
  }

  // Centre the flower in the space above the caption.
  const { top, bottom } = extent(distance);
  const centre = ((top + bottom) / 2) * (height / 2);
  return { distance, shift: (caption - margin) / 2 - centre };
}
