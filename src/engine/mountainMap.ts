import * as THREE from 'three';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Bullet-Time Keyframe Time-Dilation Remap:
 * Creates gentle slow-motion dwell zones right at our key snapshots
 * (Hero Stunt 0.00, Ice Block 1 ~0.18, Ice Block 2 ~0.30, Ice Block 3 ~0.41,
 * Hut 360 Backflip ~0.53, Workshop ~0.68, Coffee/Cocoa ~0.81, Painting -> Summit ~0.95)
 * so swiping/scrolling feels like scrubbing between poised cinema video keyframes!
 */
const DWELL_CENTERS = [0.18, 0.30, 0.41, 0.53, 0.69, 0.81];

export function remapBulletTimeScroll(rawT: number): number {
  let t = clamp(rawT, 0, 1);
  for (const c of DWELL_CENTERS) {
    const dist = t - c;
    // Subtle local S-inflection compressing velocity by ~45% right inside ±0.032 of each keyframe!
    t -= 0.011 * Math.sin(clamp(dist / 0.036, -1, 1) * Math.PI);
  }
  return clamp(t, 0, 1);
}

export const CHALET_ANCHOR = {
  cx: 5.5,
  cz: -18.0,
  groundFloorY: 5.0,
  loungeFloorY: 8.6,
  windowX: 1.45,
  windowY: 10.2,
  windowZ: -18.0,
  pictureX: 8.44,
  pictureY: 10.15,
  pictureZ: -18.0,
};

export const SUMMIT_LIFT_ANCHOR = {
  topX: 14.0,
  topZ: 68.0,
  botX: 38.0,
  botZ: -72.0,
};

function hash2(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export function getMainPisteX(z: number): number {
  if (z > -5) {
    const u = clamp((68 - z) / 73, 0, 1);
    const base = lerp(-8.0, 5.1, smoothstep(0, 1, u));
    const sWave = Math.sin(u * Math.PI * 2.0) * 3.8 * Math.sin(u * Math.PI);
    return base - sWave;
  }
  if (z >= -33) {
    const u = clamp((-5 - z) / 28, 0, 1);
    return lerp(5.1, 10.4, smoothstep(0, 1, u));
  }
  const u = clamp((-33 - z) / 52, 0, 1);
  return lerp(10.4, 18.0, u) + Math.sin(u * Math.PI * 1.5) * 4.5;
}

export function getLeftPisteX(z: number): number {
  const u = clamp((64 - z) / 140, 0, 1);
  return lerp(-11.0, -18.0, smoothstep(0, 0.55, u)) + Math.sin(u * Math.PI * 2.6) * 5.2 + smoothstep(0.6, 1.0, u) * 18.0;
}

/**
 * Pronounced, Physically Defined Alpine Hill & Snow Mogul Topography:
 * - Sculpted ski rollers, banked S-turn snow berms, mogul pillows & wind-drifts so snow slopes
 *   cast crisp grazing blue shadows and every hill/bump is 100% readable!
 * - Clear standalone courtyard & cliff terrace around the 4-sided Alpine Log Hut (Z = -10..-26)
 *   plus a sculpted snow kicker ramp right uphill of the hut roof (Z = -4..-10) launching the rider
 *   cleanly OVER the pitched gable hut roof in a full 360° backflip!
 */
export function getMountainHeight(x: number, z: number): number {
  const slopeU = clamp((z + 95) / 180, 0, 1);
  let h = lerp(-9.5, 43.5, Math.pow(slopeU, 1.08));

  const pisteX = getMainPisteX(z);
  const distMain = Math.abs(x - pisteX);
  const leftPisteX = getLeftPisteX(z);
  const distLeft = Math.abs(x - leftPisteX);

  // 1. Macro Mountain Ridges, Gullies & Defined Off-Piste Mogul Bumps!
  const groomMask = smoothstep(2.8, 9.5, Math.min(distMain, distLeft));
  const macroRidge = (fbm2(x * 0.032 + 11.3, z * 0.032 + 7.1, 4) - 0.45) * 14.2;
  const medDunes = (fbm2(x * 0.095 + 3.7, z * 0.095 + 19.4, 3) - 0.48) * 4.6;
  // Pronounced rounded alpine snow moguls & wind-drifts along piste margins (cast crisp grazing shadows!)
  const mogulBumps =
    Math.sin(x * 0.55 + fbm2(x * 0.15, z * 0.15, 2) * 3.0) *
    Math.cos(z * 0.48) *
    1.15 *
    smoothstep(2.2, 6.0, distMain) *
    (1 - smoothstep(16.0, 28.0, distMain));

  // Gentle ski-run undulating rollers even along the piste + banked outer berms!
  const pisteRollers = Math.sin(z * 0.19) * 0.55 * (1 - groomMask);
  const bankedBerm = Math.pow(clamp((distMain - 2.2) / 4.5, 0, 1), 1.4) * 1.85 * (1 - smoothstep(7, 13, distMain));

  h += (macroRidge + medDunes) * groomMask + mogulBumps + pisteRollers + bankedBerm;

  // 2. Dramatic Twin Craggy Summit Peaks behind Pol TG Ice Monument
  const peak1 = Math.max(0, 1 - Math.hypot((x + 16) * 0.85, z - 84) / 26);
  h += Math.pow(peak1, 1.65) * 22.0;

  const peak2 = Math.max(0, 1 - Math.hypot((x - 6) * 0.9, z - 88) / 24);
  h += Math.pow(peak2, 1.7) * 18.0;

  // 3. Summit Big-Air Tabletop Kicker Ramp (Z = +63..+56)
  if (z > 53 && z < 69) {
    const lat = Math.exp(-Math.pow((x - getMainPisteX(61)) / 4.2, 2));
    const rampProfile =
      z >= 60.5
        ? smoothstep(68.5, 60.5, z) * 2.85
        : smoothstep(54.5, 60.5, z) * 2.85;
    h += lat * rampProfile;
  }

  // 4. Sculpted Chalet Roof-Launch Snow Kicker Ramp right uphill of the Hut (Z = -2.5 .. -10.8)
  // Ramps smoothly up to Y = 15.6m at Z = -10.5 so the snowboarder launches high OVER the pitched A-frame hut roof!
  if (z < -1.5 && z > -11.6) {
    const lat = Math.exp(-Math.pow((x - 5.1) / 4.0, 2));
    const kickerY = lerp(14.8, 16.0, smoothstep(-3.0, -10.4, z));
    const blend = smoothstep(-1.5, -4.5, z) * (1 - smoothstep(-10.6, -11.5, z)) * lat;
    h = lerp(h, kickerY, blend);
  }

  // 5. Standalone / Cliffside Hut Terrace Pad (X = -8.5..+11.5, Z = -11.0..-26.5 -> level snow yard at Y = 5.0m!)
  // Because the terrain levels cleanly to Y = 5.0m all around the 4 walls of the hut, our wide 360° drone orbit
  // sees ALL FOUR LOG-AND-STONE WALLS, THE PITCHED SNOWY GABLE ROOF, ICICLES, BALCONY, AND GLOWING WINDOWS!
  if (x > -9.5 && x < 12.2 && z < -10.6 && z > -27.2) {
    const padMask =
      smoothstep(-9.5, -5.0, x) *
      (1 - smoothstep(9.6, 12.2, x)) *
      smoothstep(-27.2, -24.2, z) *
      (1 - smoothstep(-12.2, -10.6, z));
    h = lerp(h, CHALET_ANCHOR.groundFloorY, padMask * 0.96);
  }

  return h;
}

export function getTerrainNormal(x: number, z: number, eps = 0.35): THREE.Vector3 {
  const hL = getMountainHeight(x - eps, z);
  const hR = getMountainHeight(x + eps, z);
  const hD = getMountainHeight(x, z - eps);
  const hU = getMountainHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

export const LIFT_TOWER_FRACTIONS = [0.0, 0.23, 0.48, 0.74, 1.0];

export function getLiftPointAt(u: number, sideOffset = 1.15): THREE.Vector3 {
  const clamped = clamp(u, 0, 1);
  const x = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, clamped) + sideOffset;
  const z = lerp(SUMMIT_LIFT_ANCHOR.topZ, SUMMIT_LIFT_ANCHOR.botZ, clamped);

  let segIdx = 0;
  for (let i = 0; i < LIFT_TOWER_FRACTIONS.length - 1; i++) {
    if (clamped >= LIFT_TOWER_FRACTIONS[i]) segIdx = i;
  }
  const u0 = LIFT_TOWER_FRACTIONS[segIdx];
  const u1 = LIFT_TOWER_FRACTIONS[segIdx + 1];
  const localU = clamp((clamped - u0) / Math.max(0.001, u1 - u0), 0, 1);

  const x0 = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, u0);
  const z0 = lerp(SUMMIT_LIFT_ANCHOR.topZ, SUMMIT_LIFT_ANCHOR.botZ, u0);
  const h0 = getMountainHeight(x0, z0) + (segIdx === 0 ? 4.2 : 7.4);

  const x1 = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, u1);
  const z1 = lerp(SUMMIT_LIFT_ANCHOR.topZ, SUMMIT_LIFT_ANCHOR.botZ, u1);
  const h1 = getMountainHeight(x1, z1) + (segIdx + 1 === LIFT_TOWER_FRACTIONS.length - 1 ? 4.2 : 7.4);

  const sag = Math.sin(localU * Math.PI) * 1.15;
  const y = lerp(h0, h1, localU) - sag;
  return new THREE.Vector3(x, y, z);
}
