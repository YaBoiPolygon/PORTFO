import * as THREE from 'three';
import {
  clamp,
  getMainPisteX,
  getMountainHeight,
  getTerrainNormal,
  lerp,
  smoothstep,
  SUMMIT_LIFT_ANCHOR,
} from './mountainMap';

export interface RiderPhysicsState {
  worldPos: THREE.Vector3;
  boardQuat: THREE.Quaternion;
  forwardDir: THREE.Vector3;
  edgeRoll: number;
  backflipPitch: number;
  airborne: boolean;
  grabBlend: number;
  crouch: number;
  sprayIntensity: number;
  spraySide: number;
  seatedBench: boolean;
  visible: boolean;
}

const _fwd = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _zFlat = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _flipQuat = new THREE.Quaternion();
const _shiftyQuat = new THREE.Quaternion();
const _yUnit = new THREE.Vector3(0, 1, 0);
const _zUnit = new THREE.Vector3(0, 0, 1);

export function getRiderPathXZ(uPath: number): { x: number; z: number; sPhase: number } {
  // uPath: 0 = Summit jump (Z=+58.5) -> 1 = Lower valley (Z=-62.0)
  const z = lerp(58.5, -62.0, uPath);
  const centerX = getMainPisteX(z);

  // Deep rhythmic S-turns on upper mountain (Z=+45..-3), straight line launching over the hut roof (Z=-4..-30),
  // resuming S-turns in the lower valley!
  const upperCarveMask = smoothstep(46.0, 41.0, z) * smoothstep(-4.5, 1.5, z);
  const lowerCarveMask = smoothstep(-31.0, -36.0, z);
  const carveMask = Math.max(upperCarveMask, lowerCarveMask);

  const sPhase = (58.5 - z) * 0.255;
  const latOffset = Math.sin(sPhase) * 3.35 * carveMask;
  return { x: centerX + latOffset, z, sPhase };
}

/**
 * Pure Scroll-Deterministic Bullet-Time Physics & Stunt Evaluator!
 * Zero wall-clock jitter: stopping scroll freezes the rider, board flex, backflip rotation,
 * and IK joints in a razor-sharp cinema snapshot!
 */
export function evaluateSnowboarderPhysics(t: number): RiderPhysicsState {
  // Final Live 3D Top-Lift Sunset Scene (after zooming into the framed wall painting at t >= 0.905)
  if (t >= 0.902) {
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.8;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.4;
    const benchY = getMountainHeight(benchX, benchZ);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.35, 0));
    return {
      worldPos: new THREE.Vector3(benchX, benchY, benchZ),
      boardQuat: q,
      forwardDir: new THREE.Vector3(0, 0, 1),
      edgeRoll: 0,
      backflipPitch: 0,
      airborne: false,
      grabBlend: 0,
      crouch: 0.45,
      sprayIntensity: 0,
      spraySide: 0,
      seatedBench: true,
      visible: true,
    };
  }

  // Hide outdoor rider once camera is inside the hut (t > 0.65)
  if (t > 0.655) {
    return {
      worldPos: new THREE.Vector3(0, -100, 0),
      boardQuat: new THREE.Quaternion(),
      forwardDir: new THREE.Vector3(1, 0, 0),
      edgeRoll: 0,
      backflipPitch: 0,
      airborne: false,
      grabBlend: 0,
      crouch: 0,
      sprayIntensity: 0,
      spraySide: 0,
      seatedBench: false,
      visible: false,
    };
  }

  // Scroll t -> Path uPath mapping:
  // - t = 0.00..0.13 -> uPath = 0.012..0.118 (Hero Summit Jump showing "PORTFOLIO" base -> landing Z=+44.2)
  // - t = 0.13..0.46 -> uPath = 0.118..0.555 (Deep S-Turn Carves past 3 Giant Falling Ice Blocks to Hut Kicker Z=-8.4)
  // - t = 0.46..0.63 -> uPath = 0.555..0.775 (Launch Hut Kicker Z=-10.4 -> HUGE 360° BACKFLIP OVER HUT ROOF -> still descending as camera enters window!)
  // - t = 0.63..0.655 -> uPath = 0.775..0.840 (Touchdown down-valley)
  let uPath: number;
  if (t < 0.13) {
    uPath = lerp(0.012, 0.118, t / 0.13);
  } else if (t < 0.46) {
    uPath = lerp(0.118, 0.555, (t - 0.13) / 0.33);
  } else {
    uPath = lerp(0.555, 0.82, (t - 0.46) / 0.195);
  }

  const curr = getRiderPathXZ(uPath);
  const next = getRiderPathXZ(Math.min(1, uPath + 0.004));
  const prev = getRiderPathXZ(Math.max(0, uPath - 0.004));

  const groundY = getMountainHeight(curr.x, curr.z);
  const groundNextY = getMountainHeight(next.x, next.z);

  let airHeight = 0;
  let grabBlend = 0;
  let airborne = false;
  let backflipPitch = 0;

  // 1. Hero Summit Big-Air Stunt (t = 0.00 .. 0.128)
  if (t < 0.128) {
    airborne = true;
    const uJump = t / 0.128;
    airHeight = Math.pow(1 - uJump, 1.72) * 4.85 + Math.sin(uJump * Math.PI) * 0.95;
    grabBlend = 1 - smoothstep(0.075, 0.122, t);
  }

  // 2. HUT ROOF-CLEARING FULL 360° LAID-OUT BACKFLIP! (t = 0.482 .. 0.635, Z = -10.2 -> -33.0)
  // Notice: Hut roof ridge apex sits at Y = 15.36m (Z = -11.4..-24.6).
  // At t = 0.482 (Z = -10.4), takeoff Y = 16.0m; parabolic trajectory peaks at Y = 20.2m right over the hut roof (Z = -18.0 at t = 0.555)!
  // And at t = 0.61..0.63 (when our drone flies into the window!), the rider is STILL AIRBORNE descending off the far side of the hut!
  let absoluteAirY: number | null = null;
  if (t >= 0.482 && t <= 0.638) {
    airborne = true;
    const uRoof = clamp((t - 0.482) / (0.638 - 0.482), 0, 1);
    const takeoffY = 16.05;
    const landY = getMountainHeight(getRiderPathXZ(0.80).x, getRiderPathXZ(0.80).z);
    const baseLineY = lerp(takeoffY, landY, uRoof);
    const parabolaLift = Math.sin(uRoof * Math.PI) * 7.8;
    absoluteAirY = baseLineY + parabolaLift;

    // Full 360-degree (-2*PI) Wildcat / Laid-Out Backflip rotation peaking completely inverted right above the hut roof!
    const flipU = smoothstep(0.06, 0.92, uRoof);
    backflipPitch = -flipU * Math.PI * 2;
    grabBlend = Math.sin(clamp((uRoof - 0.05) / 0.9, 0, 1) * Math.PI) * 0.92;
  }

  // Velocity tangent vector
  _fwd.set(next.x - curr.x, groundNextY - groundY, next.z - curr.z).normalize();

  // Edge roll: At Hero t=0, aggressive +1.18 rad (+68 deg) Method tweak tilts the bottom of the board ("PORTFOLIO") squarely at camera!
  const d2x = next.x - 2 * curr.x + prev.x;
  let edgeRoll = 0;
  if (!airborne) {
    edgeRoll = clamp(d2x * 175.0, -0.82, 0.82);
  } else if (t < 0.128) {
    // Hero Method Air Stunt exposing "PORTFOLIO" on underside of snowboard!
    const heroTweak = 1 - smoothstep(0.0, 0.095, t);
    edgeRoll = heroTweak * 1.22 + grabBlend * 0.22;
  } else {
    edgeRoll = grabBlend * 0.24;
  }

  if (airborne) {
    _norm.set(0, 1, 0);
  } else {
    _norm.copy(getTerrainNormal(curr.x, curr.z));
  }

  _zFlat.crossVectors(_fwd, _norm).normalize();
  _norm.crossVectors(_zFlat, _fwd).normalize();

  const cosR = Math.cos(edgeRoll);
  const sinR = Math.sin(edgeRoll);
  _yAxis.copy(_norm).multiplyScalar(cosR).addScaledVector(_zFlat, -sinR).normalize();
  _zAxis.copy(_norm).multiplyScalar(sinR).addScaledVector(_zFlat, cosR).normalize();

  _basisMat.makeBasis(_fwd, _yAxis, _zAxis);
  const boardQuat = new THREE.Quaternion().setFromRotationMatrix(_basisMat);

  // Mid-air Hero Method Shifty Yaw (-0.82 rad) at t=0 so the underside "PORTFOLIO" base faces squarely at the hero lens, untwisting cleanly before touchdown!
  if (t < 0.105) {
    const heroShiftyYaw = -0.82 * (1 - smoothstep(0.0, 0.102, t));
    _shiftyQuat.setFromAxisAngle(_yUnit, heroShiftyYaw);
    boardQuat.premultiply(_shiftyQuat);
  }

  // Apply 360° Backflip pitch around board's local Z (toe-to-heel axis -> Wildcat/Backflip pitch over tail!)
  if (Math.abs(backflipPitch) > 0.001) {
    _flipQuat.setFromAxisAngle(_zUnit, -backflipPitch);
    boardQuat.multiply(_flipQuat);
  }

  const mainLandShock = Math.exp(-Math.pow((t - 0.135) / 0.016, 2)) * 0.76;
  const roofPreload = Math.exp(-Math.pow((t - 0.476) / 0.013, 2)) * 0.68;
  const carveCompression = !airborne ? Math.abs(edgeRoll) * 0.36 : 0;
  const crouch = clamp(
    grabBlend * 0.85 + mainLandShock + roofPreload + carveCompression,
    0.16,
    0.95
  );

  let sprayIntensity = 0;
  let spraySide = edgeRoll >= 0 ? 1 : -1;
  if (!airborne) {
    sprayIntensity = smoothstep(0.14, 0.58, Math.abs(edgeRoll));
    if (mainLandShock > 0.2) {
      sprayIntensity = 1.0;
      spraySide = 0;
    }
  }

  const finalY = absoluteAirY !== null ? absoluteAirY : groundY + airHeight + 0.015;

  return {
    worldPos: new THREE.Vector3(curr.x, finalY, curr.z),
    boardQuat,
    forwardDir: _fwd.clone(),
    edgeRoll,
    backflipPitch,
    airborne,
    grabBlend,
    crouch,
    sprayIntensity,
    spraySide,
    seatedBench: false,
    visible: true,
  };
}

const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikKnee = new THREE.Vector3();
const _ikSegDir = new THREE.Vector3();
const _ikQuat = new THREE.Quaternion();

export function solveTwoBoneLegIK(
  hipPos: THREE.Vector3,
  anklePos: THREE.Vector3,
  poleVector: THREE.Vector3,
  len1: number,
  len2: number,
  thighObj: THREE.Object3D,
  shinObj: THREE.Object3D
): void {
  _ikDir.subVectors(anklePos, hipPos);
  const rawDist = _ikDir.length();
  const maxReach = len1 + len2 - 0.004;
  const minReach = Math.abs(len1 - len2) + 0.04;
  const d = clamp(rawDist, minReach, maxReach);

  if (rawDist > 0.0001) {
    _ikDir.divideScalar(rawDist);
  } else {
    _ikDir.set(0, -1, 0);
  }

  _ikPole.copy(poleVector).addScaledVector(_ikDir, -poleVector.dot(_ikDir));
  if (_ikPole.lengthSq() < 0.0001) {
    _ikPole.set(0, 0, 1);
  } else {
    _ikPole.normalize();
  }

  const cosAlpha = clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  _ikKnee
    .copy(hipPos)
    .addScaledVector(_ikDir, Math.cos(alpha) * len1)
    .addScaledVector(_ikPole, Math.sin(alpha) * len1);

  thighObj.position.copy(hipPos);
  _ikSegDir.subVectors(_ikKnee, hipPos).normalize();
  _ikQuat.setFromUnitVectors(_zUnit, _ikSegDir);
  thighObj.quaternion.copy(_ikQuat);

  shinObj.position.copy(_ikKnee);
  _ikSegDir.subVectors(anklePos, _ikKnee).normalize();
  _ikQuat.setFromUnitVectors(_zUnit, _ikSegDir);
  shinObj.quaternion.copy(_ikQuat);
}
