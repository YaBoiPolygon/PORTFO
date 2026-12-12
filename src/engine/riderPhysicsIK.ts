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
  edgeRoll: number; // +rad = toe-side (+Z local), -rad = heel-side (-Z local)
  airborne: boolean;
  grabBlend: number; // 0 = carving/riding, 1 = mid-air board edge grab
  crouch: number; // 0 = tall extended, 1 = deep compressed crouch
  sprayIntensity: number; // 0..1 snow kick-up strength
  spraySide: number; // +1 toe edge, -1 heel edge, 0 landing burst
  seatedBench: boolean;
  visible: boolean;
}

const _fwd = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _zFlat = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _zUnit = new THREE.Vector3(0, 0, 1);

/**
 * Evaluates a point (x, z) along the rider's actual S-turning path for z in [+60.5 .. -76].
 */
export function getRiderPathXZ(uPath: number): { x: number; z: number; sPhase: number; latOffset: number } {
  // uPath: 0 = Summit jump takeoff (Z=+58.5), 1 = Lower valley finish (Z=-74)
  const z = lerp(58.5, -74.0, uPath);
  const centerX = getMainPisteX(z);

  // Smooth S-turns active on upper slope (Z=+44..-7) and lower valley slope (Z=-37..-74),
  // straightening cleanly across the chalet ski-over roof ramp (Z=-8..-35)!
  const upperCarveMask = smoothstep(46.0, 41.0, z) * smoothstep(-8.5, -3.0, z);
  const lowerCarveMask = smoothstep(-35.5, -40.5, z);
  const carveMask = Math.max(upperCarveMask, lowerCarveMask);

  // 4 full rhythmic S-turns on upper mountain + 3 S-turns in lower valley
  const sPhase = (58.5 - z) * 0.245;
  const latOffset = Math.sin(sPhase) * 3.15 * carveMask;
  return { x: centerX + latOffset, z, sPhase, latOffset };
}

/**
 * Evaluates full continuous physics, gravity parabolas, landing shock compression,
 * and centripetal edge lean of the snowboarder across scroll progress t in [0..1].
 */
export function evaluateSnowboarderPhysics(t: number): RiderPhysicsState {
  // Final Live 3D Summit Lift Sunset Bench Pose (after zooming through wall photo at t >= 0.905)
  if (t >= 0.902) {
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.4;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.2;
    const benchY = getMountainHeight(benchX, benchZ);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.35, 0));
    return {
      worldPos: new THREE.Vector3(benchX, benchY, benchZ),
      boardQuat: q,
      forwardDir: new THREE.Vector3(0, 0, 1),
      edgeRoll: 0,
      airborne: false,
      grabBlend: 0,
      crouch: 0.45,
      sprayIntensity: 0,
      spraySide: 0,
      seatedBench: true,
      visible: true,
    };
  }

  // Hide outdoor slope rider once camera is deep inside enclosed lodge (t: 0.65 .. 0.902)
  if (t > 0.66) {
    return {
      worldPos: new THREE.Vector3(0, -100, 0),
      boardQuat: new THREE.Quaternion(),
      forwardDir: new THREE.Vector3(1, 0, 0),
      edgeRoll: 0,
      airborne: false,
      grabBlend: 0,
      crouch: 0,
      sprayIntensity: 0,
      spraySide: 0,
      seatedBench: false,
      visible: false,
    };
  }

  // Map scroll t (0.00 -> 0.66) smoothly onto continuous path parameter uPath (0.00 -> 1.00):
  // - t = 0.00..0.14 -> uPath = 0.01..0.115 (Main Summit Big-Air Jump & Gravity Fall to Z=+43.2)
  // - t = 0.14..0.46 -> uPath = 0.115..0.505 (4 Deep S-Turn Carves down onto Chalet Snow Roof Z=-8.4)
  // - t = 0.46..0.56 -> uPath = 0.505..0.720 (Ride Chalet Snow Roof -> Launch Roof Lip Z=-20.5 -> Land Lower Piste Z=-36.9)
  // - t = 0.56..0.66 -> uPath = 0.720..1.000 (Continue carving S-turns down lower valley as drone enters cabin!)
  let uPath: number;
  if (t < 0.14) {
    uPath = lerp(0.012, 0.115, t / 0.14);
  } else if (t < 0.46) {
    uPath = lerp(0.115, 0.505, (t - 0.14) / 0.32);
  } else if (t < 0.56) {
    uPath = lerp(0.505, 0.72, (t - 0.46) / 0.10);
  } else {
    uPath = lerp(0.72, 0.99, (t - 0.56) / 0.10);
  }

  const curr = getRiderPathXZ(uPath);
  const next = getRiderPathXZ(Math.min(1, uPath + 0.004));
  const prev = getRiderPathXZ(Math.max(0, uPath - 0.004));

  const groundY = getMountainHeight(curr.x, curr.z);
  const groundNextY = getMountainHeight(next.x, next.z);

  // 1. Parabolic Gravity Jump Arcs (Main Summit Jump + Chalet Roof Drop Jump)
  let airHeight = 0;
  let grabBlend = 0;
  let airborne = false;

  // Main Summit Big-Air Jump (t = 0.00 .. 0.138)
  if (t < 0.138) {
    airborne = true;
    const uJump = t / 0.138; // 0 at frozen apex-launch, 1 at touchdown
    // Smooth ballistic gravity curve: starts 3.7m high in mid-air, accelerates smoothly to tangent landing (0m at u=1)
    airHeight = Math.pow(1 - uJump, 1.75) * 3.55 + Math.sin(uJump * Math.PI) * 0.85;
    grabBlend = 1 - smoothstep(0.075, 0.128, t);
  }

  // Chalet Snow Roof Launch & Drop-Off (t = 0.492 .. 0.558, Z ~ -20.0 -> -36.5)
  if (t >= 0.492 && t <= 0.558) {
    airborne = true;
    const uRoof = (t - 0.492) / 0.066;
    // Parabolic pop off the chalet roof lip soaring above the steep snow ramp tongue!
    airHeight = Math.sin(uRoof * Math.PI) * 2.95;
    grabBlend = Math.sin(clamp((uRoof - 0.08) / 0.84, 0, 1) * Math.PI);
  }

  // 2. Compute 3D Velocity Tangent & Lateral Curvature for Authentic Centripetal Edge Roll!
  _fwd.set(next.x - curr.x, (groundNextY - groundY), next.z - curr.z);
  if (airborne) {
    // Tilt board pitch subtly along ballistic trajectory arc
    const epsT = 0.003;
    const airNext =
      t < 0.138
        ? Math.pow(1 - clamp((t + epsT) / 0.138, 0, 1), 1.75) * 3.55 +
          Math.sin(clamp((t + epsT) / 0.138, 0, 1) * Math.PI) * 0.85
        : t >= 0.492 && t <= 0.558
          ? Math.sin(clamp((t + epsT - 0.492) / 0.066, 0, 1) * Math.PI) * 2.95
          : 0;
    _fwd.y += airNext - airHeight;
  }
  _fwd.normalize();

  // Second derivative of lateral path -> centripetal carving acceleration!
  const d2x = next.x - 2 * curr.x + prev.x;
  let edgeRoll = 0;
  if (!airborne) {
    // When turning Toward -X while moving toward -Z, right-hand cross puts +Z toe edge on outside/inside:
    // Smoothly map lateral curvature into ±46 deg (0.80 rad) dynamic carving edge lean!
    edgeRoll = clamp(d2x * 165.0, -0.80, 0.80);
  } else {
    // Stylish mid-air method/indy board tweak tilt!
    edgeRoll = grabBlend * 0.52;
  }

  // 3. Orthonormal Basis Construction (Zero Gimbal Lock, 100% Flush Snow Contact!)
  if (airborne) {
    _norm.set(0, 1, 0);
  } else {
    _norm.copy(getTerrainNormal(curr.x, curr.z));
  }

  _zFlat.crossVectors(_fwd, _norm).normalize();
  // Re-orthogonalize surface normal perpendicular to forward vector
  _norm.crossVectors(_zFlat, _fwd).normalize();

  const cosR = Math.cos(edgeRoll);
  const sinR = Math.sin(edgeRoll);
  _yAxis.copy(_norm).multiplyScalar(cosR).addScaledVector(_zFlat, -sinR).normalize();
  _zAxis.copy(_norm).multiplyScalar(sinR).addScaledVector(_zFlat, cosR).normalize();

  _basisMat.makeBasis(_fwd, _yAxis, _zAxis);
  const boardQuat = new THREE.Quaternion().setFromRotationMatrix(_basisMat);

  // 4. Landing G-Force Shock Compression & Ollie Preload Crouch
  const mainLandShock = Math.exp(-Math.pow((t - 0.144) / 0.018, 2)) * 0.75;
  const roofPreload = Math.exp(-Math.pow((t - 0.486) / 0.014, 2)) * 0.65;
  const roofLandShock = Math.exp(-Math.pow((t - 0.562) / 0.016, 2)) * 0.72;
  const carveCompression = !airborne ? Math.abs(edgeRoll) * 0.36 : 0;
  const crouch = clamp(
    grabBlend * 0.82 + mainLandShock + roofPreload + roofLandShock + carveCompression,
    0.15,
    0.95
  );

  // 5. Snow Kick-Up Spray Physics (fires strongly on deep S-turn edge carves & landing impacts!)
  let sprayIntensity = 0;
  let spraySide = edgeRoll >= 0 ? 1 : -1;
  if (!airborne) {
    sprayIntensity = smoothstep(0.16, 0.62, Math.abs(edgeRoll));
    if (mainLandShock > 0.2 || roofLandShock > 0.2) {
      sprayIntensity = Math.max(sprayIntensity, 1.0);
      spraySide = 0; // dual-side landing powder explosion!
    }
  }

  return {
    worldPos: new THREE.Vector3(curr.x, groundY + airHeight + 0.015, curr.z),
    boardQuat,
    forwardDir: _fwd.clone(),
    edgeRoll,
    airborne,
    grabBlend,
    crouch,
    sprayIntensity,
    spraySide,
    seatedBench: false,
    visible: true,
  };
}

/**
 * Analytical 2-Bone Inverse Kinematics Solver in Root Space:
 * Connects `hipRootPos` -> `kneeRootPos` -> `ankleRootPos` with exact thigh/shin lengths
 * and aims `thighObj` & `shinObj` (+Z bone axis) cleanly with zero joint gaps!
 */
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

  // Orthogonalize poleVector relative to hip->ankle line
  _ikPole.copy(poleVector).addScaledVector(_ikDir, -poleVector.dot(_ikDir));
  if (_ikPole.lengthSq() < 0.0001) {
    _ikPole.set(0, 0, 1);
  } else {
    _ikPole.normalize();
  }

  // Law of cosines for interior hip angle alpha
  const cosAlpha = clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  _ikKnee
    .copy(hipPos)
    .addScaledVector(_ikDir, Math.cos(alpha) * len1)
    .addScaledVector(_ikPole, Math.sin(alpha) * len1);

  // Place & orient Thigh (hip -> knee)
  thighObj.position.copy(hipPos);
  _ikSegDir.subVectors(_ikKnee, hipPos).normalize();
  _ikQuat.setFromUnitVectors(_zUnit, _ikSegDir);
  thighObj.quaternion.copy(_ikQuat);

  // Place & orient Shin (knee -> ankle)
  shinObj.position.copy(_ikKnee);
  _ikSegDir.subVectors(anklePos, _ikKnee).normalize();
  _ikQuat.setFromUnitVectors(_zUnit, _ikSegDir);
  shinObj.quaternion.copy(_ikQuat);
}
