/**
 * Shaders for the rose's digits. Without `BLOOM` this is the settled rose. With
 * it, each digit is flown from the digit field to that same place: at the end of
 * the flight every value equals the settled one.
 */
import { DIGIT_THICKNESS } from "@/lib/digitGeometry";
import { PETAL_COUNT } from "@/lib/roseGeometry";

export const roseVertexShader = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uHeart;
  uniform vec3 uBody;
  uniform vec3 uOuter;
  uniform vec3 uHighlight;
  uniform float uGlow;
  uniform float uDistance;
  uniform float uRadius;
  attribute vec3 aPosition;
  attribute vec3 aRight;
  attribute vec3 aUp;
  attribute vec4 aInfo;   // size, tone, height on petal, rim
  varying vec3 vColor;

#ifdef BLOOM
  uniform float uBloom;    // seconds into the bloom
  uniform float uSettled;  // 1 once the rose is complete
  uniform float uClock;    // the field's floating clock when the bloom began
  uniform mat4 uField;     // the field's pixels to world space
  uniform vec4 uFieldQuat;
  uniform vec3 uCloudScale;
  uniform vec3 uEye;       // where the camera will come to rest
  uniform vec3 uFlatTop;
  uniform vec3 uFlatMiddle;
  uniform vec3 uFlatBase;
  attribute vec4 aSource;  // field position and figure height, in field pixels
  attribute vec3 aExtra;   // field brightness, floating phase, 1 if in the field
  attribute vec3 aCloud;
  attribute vec4 aTiming;  // leaves, expansion time, sets out, travel time
  attribute vec4 aSpin;    // tumbling axis and angle
  attribute vec4 aQuat;    // final orientation

  float ease(float x) {
    x = clamp(x, 0.0, 1.0);
    return x * x * (3.0 - 2.0 * x);
  }
  // Leans the cloud's disc back towards the viewer.
  vec3 tilt(vec3 p) {
    return vec3(p.x, p.y * 0.574 - p.z * 0.819, p.y * 0.819 + p.z * 0.574);
  }
  vec3 turnY(vec3 p, float a) {
    return vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
  }
  vec4 combine(vec4 a, vec4 b) {
    return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
  }
  vec3 turn(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }
#endif

  void main() {
    float height = aInfo.x;
    float tone = aInfo.y;
    float rise = aInfo.z;
    float rim = aInfo.w;

    // Stand on the petal's tangent plane, turned towards whichever side the
    // viewer is on so the digit never reads mirrored.
    vec3 eye = cameraPosition;
#ifdef BLOOM
    // In flight, aim for the resting view so no digit flips over on the way.
    if (uSettled < 0.5) eye = uEye;
#endif
    vec3 facing = cross(aRight, aUp);
    vec3 centre = (modelMatrix * vec4(aPosition, 1.0)).xyz;
    float side = dot(mat3(modelMatrix) * facing, eye - centre) < 0.0 ? -1.0 : 1.0;
    vec3 right = aRight * side;
    facing *= side;

    float raise = ${(DIGIT_THICKNESS * 0.35).toFixed(4)};
    vec3 local = aPosition
      + (right * position.x + aUp * position.y + facing * (position.z + raise)) * height;
    vec3 bent = right * normal.x + aUp * normal.y + facing * normal.z;

#ifdef BLOOM
    float t = uBloom;
    float inField = aExtra.z;
    float away = ease((t - aTiming.x) / aTiming.y);    // field → cloud
    float home = ease((t - aTiming.z) / aTiming.w);    // cloud → rose
    if (uSettled < 0.5) {
      // Anticipation: floating grows and the sheet begins to wind.
      float wake = smoothstep(0.0, 1.4, t);
      float clock = uClock + t;
      float phase = aExtra.y;
      float sway = 1.0 + 2.5 * wake;
      vec3 p = aSource.xyz;
      p.x += sin(clock * 0.5 + phase) * 1.6 * sway;
      p.y += cos(clock * 0.62 + phase * 1.3) * 2.4 * sway;
      p.z += sin(clock * 0.4 + phase * 2.1) * 9.0 * sway;
      float wind = 0.45 * wake * wake / (1.0 + length(p.xy) / 260.0);
      p.xy = mat2(cos(wind), sin(wind), -sin(wind), cos(wind)) * p.xy;
      vec3 start = (uField * vec4(p, 1.0)).xyz;

      // Expansion into a turning spiral, then home by way of the opened
      // petal: a petal gathers in its own shape, wide, and folds closed.
      vec3 cloud = tilt(turnY(aCloud, -0.55 * max(t - 0.8, 0.0))) * uCloudScale;
      vec3 opened = aPosition * vec3(1.9, 1.0, 1.9) + vec3(0.0, 0.3, 0.0);
      float rest = 1.0 - home;
      vec3 path = mix(start, cloud, away) * rest * rest
        + opened * 2.0 * home * rest
        + aPosition * home * home;
      path = turnY(path, -1.6 * home * rest);

      float pixel = length(uField[0].xyz);
      float flying = aInfo.x * 1.4;
      float size = inField > 0.5 ? mix(aSource.w * pixel, flying, away) : flying * away;
      size = mix(size, aInfo.x, home);

      vec4 goal = side < 0.0 ? combine(aQuat, vec4(0.0, 1.0, 0.0, 0.0)) : aQuat;
      if (dot(goal, uFieldQuat) < 0.0) goal = -goal;
      vec4 q = normalize(mix(uFieldQuat, goal, home));
      float tumble = aSpin.w * away * (1.0 - home);
      q = combine(q, vec4(aSpin.xyz * sin(tumble * 0.5), cos(tumble * 0.5)));

      // Flat figures in the field gain their thickness as they wake.
      float thick = inField > 0.5 ? mix(0.05, 1.0, smoothstep(0.2, 1.2, t)) : 1.0;
      local = path + turn(q, vec3(position.xy, (position.z + raise) * thick)) * size;
      bent = turn(q, normal);
    }
#endif

    vec4 world = modelMatrix * vec4(local, 1.0);
    vec4 view = viewMatrix * world;
    gl_Position = projectionMatrix * view;

    vec3 n = normalize(mat3(modelMatrix) * bent);
    vec3 toEye = normalize(cameraPosition - world.xyz);

    // 1 on the flat faces, 0 on the sides, between on the bevel.
    float flatness = abs(normal.z);
    float bevel = step(0.2, flatness) * step(flatness, 0.97);
    float wall = 1.0 - step(0.2, flatness);

    float key = max(dot(n, uLight), 0.0);
    float fill = max(dot(n, toEye), 0.0);
    float light = 0.22 + 0.82 * key + 0.3 * fill;
    float shine = pow(max(dot(n, normalize(uLight + toEye)), 0.0), 28.0);

    vec3 color = mix(uHeart, uBody, smoothstep(0.0, 0.5, tone));
    color = mix(color, uOuter, 0.45 * smoothstep(0.55, 1.0, tone));
    // Rim digits draw the outline of each petal.
    color = mix(color, uOuter, rim * 0.45);
    color = mix(color, uHighlight, rim * 0.16 * tone * tone);
    color *= light * mix(1.0, 0.42, wall);
    color += uOuter * shine * (0.08 + 0.4 * bevel) * uGlow;

    // With nothing behind the digits, light alone separates the petals:
    // each fades towards its base under a bright rim, neighbours differ in
    // strength, and a petal seen from outside is darker than one seen within.
    float shade = mix(mix(0.18, 0.86, smoothstep(0.1, 0.85, rise)), 1.34, rim);
    shade *= mix(0.76, 1.18, fract(floor(tone * ${PETAL_COUNT - 1}.0 + 0.5) * 0.618034));
    shade *= side < 0.0 ? 0.66 : 1.0;
    // The fade spans the whole flower from afar and narrows as the camera
    // closes in, so the layers behind the one in view fall back into the dark.
    float range = length(cameraPosition);
    float near = range - uRadius * 0.6;
    float span = uRadius * clamp(range / uDistance, 0.4, 1.0);
    vColor = color * shade * mix(1.18, 0.14, smoothstep(near, near + span, -view.z));

#ifdef BLOOM
    if (uSettled < 0.5) {
      // The field's own gradient, then soft rose light, then the final shading.
      float down = clamp(0.5 - position.y, 0.0, 1.0);
      vec3 flatColor = down < 0.32
        ? mix(uFlatTop, uFlatMiddle, down / 0.32)
        : mix(uFlatMiddle, uFlatBase, clamp((down - 0.32) / 0.53, 0.0, 1.0));
      float distant = mix(1.1, 0.4, smoothstep(range - uRadius, range + uRadius * 2.5, -view.z));
      vec3 flight = mix(uBody, uOuter, tone) * light * mix(1.0, 0.45, wall) * distant
        + uOuter * shine * 0.25 * uGlow;
      float volume = inField > 0.5 ? smoothstep(0.2, 1.4, t) : 1.0;
      vec3 moving = mix(flatColor * aExtra.x, flight, volume);
      if (inField < 0.5) moving *= smoothstep(0.0, 0.9, t - aTiming.x);
      // Digits still waiting in the spiral recede, so the forming flower reads.
      moving *= 1.0 - 0.45 * away * (1.0 - smoothstep(0.0, 0.5, home));
      vColor = mix(moving, vColor, smoothstep(0.25, 1.0, home));
    }
#endif
  }
`;

export const roseFragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4(vColor, uOpacity);
    #include <colorspace_fragment>
  }
`;
