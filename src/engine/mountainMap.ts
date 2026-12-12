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
 * Chalet World Anchor (Center-Right Cliffside Lodge matching reference map):
 * - Built into cliff at X = +6.0, Z = -18.0
 * - 2nd-story interior floor sits at Y = +8.6
 * - Snow-covered ski-over roof slopes seamlessly from uphill (Z = -7, Y = +15.1)
 *   across roof deck (Z = -18, Y = +13.6) down snow ramp tongue (Z = -33, Y = +5.0)!
 * - Glowing 2-story cliffside windows & wooden balcony face LEFT (-X, at X = +1.4) overlooking the valley!
 */
export const CHALET_ANCHOR = {
  cx: 5.5,
  cz: -18.0,
  groundFloorY: 5.0,
  loungeFloorY: 8.6,
  windowX: 1.45,
  windowY: 10.15,
  windowZ: -18.0,
  pictureX: 8.55,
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

/**
 * Main Piste Centerline X(z) winding from Summit Big-Air Kicker (Z=+64, X=-7.5)
 * through wide S-curves onto the Chalet Snow Roof (Z=-18, X=+6.8) and down Lower Run (Z=-75, X=+16).
 */
export function getMainPisteX(z: number): number {
  if (z > -6) {
    // Upper slope from Z=+68 (X=-8.0) curving gracefully right toward chalet uphill roof entry (Z=-6, X=+6.4)
    const u = clamp((68 - z) / 74, 0, 1);
    const base = lerp(-8.0, 6.4, smoothstep(0, 1, u));
    const sWave = Math.sin(u * Math.PI * 2.0) * 3.6 * Math.sin(u * Math.PI);
    return base - sWave;
  }
  if (z >= -34) {
    // Straight across the snow-blanketed chalet roof ramp (Z=-6..-34, X=+6.4 -> +10.8)
    const u = clamp((-6 - z) / 28, 0, 1);
    return lerp(6.4, 10.8, smoothstep(0, 1, u));
  }
  // Lower valley sweeping runout (Z=-34..-85)
  const u = clamp((-34 - z) / 51, 0, 1);
  return lerp(10.8, 18.0, u) + Math.sin(u * Math.PI * 1.5) * 4.5;
}

/**
 * Secondary Left Scenic Piste X(z) visible on the left side of the mountain (matching reference map).
 */
export function getLeftPisteX(z: number): number {
  const u = clamp((64 - z) / 140, 0, 1);
  return lerp(-11.0, -18.0, smoothstep(0, 0.55, u)) + Math.sin(u * Math.PI * 2.6) * 5.2 + smoothstep(0.6, 1.0, u) * 18.0;
}

/**
 * Continuous Master Alpine Elevation Function Y(x, z) matching uploaded resort map:
 * - Summit craggy peaks behind Z=+72 rising to Y=+54m
 * - Big-Air Summit Park Kicker at (X=-8, Z=+62)
 * - Smooth groomed ski piste preventing bumpy jitter under carving snowboard
 * - Built-in Cliffside Chalet hollow pocket + seamless ski-over snow roof ramp!
 */
export function getMountainHeight(x: number, z: number): number {
  // Base macro mountain gradient descending from Z=+85 (Y=+44) to Z=-95 (Y=-9)
  const slopeU = clamp((z + 95) / 180, 0, 1);
  let h = lerp(-9.5, 43.5, Math.pow(slopeU, 1.08));

  // Cross-mountain ridge crown (higher along center-left summit & right chairlift ridge, cliff drop left of chalet)
  const pisteX = getMainPisteX(z);
  const distMain = Math.abs(x - pisteX);
  const leftPisteX = getLeftPisteX(z);
  const distLeft = Math.abs(x - leftPisteX);

  // Natural rugged FBM mountain undulations outside groomed runs
  const groomMask = smoothstep(3.8, 11.5, Math.min(distMain, distLeft));
  const macroNoise = (fbm2(x * 0.028 + 11.3, z * 0.028 + 7.1, 4) - 0.45) * 11.5;
  const cragDetail = (fbm2(x * 0.09 + 3.7, z * 0.09 + 19.4, 3) - 0.5) * 3.2;
  h += (macroNoise + cragDetail) * groomMask;

  // Dramatic Twin Summit Craggy Peaks behind Pol TG monument (Z = +70..+105)
  const peak1Dist = Math.hypot((x + 16) * 0.85, (z - 84) * 1.0);
  const peak1 = Math.max(0, 1 - peak1Dist / 26);
  h += Math.pow(peak1, 1.65) * 21.0;

  const peak2Dist = Math.hypot((x - 6) * 0.9, (z - 88) * 1.0);
  const peak2 = Math.max(0, 1 - peak2Dist / 24);
  h += Math.pow(peak2, 1.7) * 17.5;

  // Summit Big-Air Tabletop Kicker Ramp at (X = -8, Z = +63..+57)
  if (z > 53 && z < 69) {
    const lat = Math.exp(-Math.pow((x - getMainPisteX(61)) / 4.2, 2));
    const rampProfile =
      z >= 60.5
        ? smoothstep(68.5, 60.5, z) * 2.65 // smooth launch ramp rising to lip at Z=60.5
        : smoothstep(54.5, 60.5, z) * 2.65; // steep knuckle tapering into landing slope
    h += lat * rampProfile;
  }

  // CLIFFSIDE BUILT-IN CHALET & SKI-OVER SNOW ROOF RAMP (Z = -4 .. -36, X = -2 .. +14)
  // 1) Left-side courtyard bench & cliff drop outside chalet glowing windows (X = -7 .. +1.4, Z = -11 .. -26)
  if (x > -9.5 && x < 2.2 && z < -9.0 && z > -27.5) {
    const courtyardBlend =
      smoothstep(-9.5, -5.0, x) *
      (1 - smoothstep(0.9, 2.2, x)) *
      smoothstep(-27.5, -23.5, z) *
      (1 - smoothstep(-12.5, -9.0, z));
    h = lerp(h, CHALET_ANCHOR.groundFloorY, courtyardBlend * 0.92);
  }

  // 2) Continuous Ski-Over Snow Roof Draping Over Chalet (X = +1.6 .. +12.2, Z = -5 .. -35)
  if (x >= 0.8 && x <= 13.5 && z <= -4.0 && z >= -36.5) {
    const latRoof = smoothstep(0.8, 3.2, x) * (1 - smoothstep(10.8, 13.5, x));
    const longBlend = smoothstep(-36.5, -31.5, z) * (1 - smoothstep(-7.5, -4.0, z));
    const roofMask = latRoof * longBlend;

    if (roofMask > 0.001) {
      let targetRoofY: number;
      if (z >= -20.5) {
        // Gentle ski-over snow roof deck from Z=-5 (Y=15.4) to Roof Launch Lip Z=-20.5 (Y=13.7)
        const ru = clamp((-5.0 - z) / 15.5, 0, 1);
        targetRoofY = lerp(15.4, 13.7, ru);
      } else {
        // Steep snow ramp tongue draping off front-right roof down to lower run Z=-34 (Y=4.8)
        const du = clamp((-20.5 - z) / 13.5, 0, 1);
        targetRoofY = lerp(13.7, 4.8, smoothstep(0, 1, du));
      }
      // Subtle pitched crown along X=+6.6
      const gableCrown = Math.max(0, 1 - Math.abs(x - 6.6) / 5.5) * 0.75;
      h = lerp(h, targetRoofY + gableCrown, roofMask);
    }
  }

  return h;
}

/**
 * Computes terrain surface normal at (x, z) for rock-vs-snow shading, tree grounding & board pitch/roll.
 */
export function getTerrainNormal(x: number, z: number, eps = 0.35): THREE.Vector3 {
  const hL = getMountainHeight(x - eps, z);
  const hR = getMountainHeight(x + eps, z);
  const hD = getMountainHeight(x, z - eps);
  const hU = getMountainHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

/**
 * Evaluates exact 3D point along the Right-Ridge Chairlift Line (Top Station -> Bottom Station)
 * including realistic catenary cable sag between the 5 support pylons.
 */
export const LIFT_TOWER_FRACTIONS = [0.0, 0.23, 0.48, 0.74, 1.0];

export function getLiftPointAt(u: number, sideOffset = 1.15): THREE.Vector3 {
  const clamped = clamp(u, 0, 1);
  const x = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, clamped) + sideOffset;
  const z = lerp(SUMMIT_LIFT_ANCHOR.topZ, SUMMIT_LIFT_ANCHOR.botZ, clamped);

  // Interpolate between tower sheave tops so cable clears every ridge cleanly!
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
