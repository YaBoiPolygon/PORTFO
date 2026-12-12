import * as THREE from 'three';
import {
  CHALET_ANCHOR,
  clamp,
  getMountainHeight,
  lerp,
  smoothstep,
  SUMMIT_LIFT_ANCHOR,
} from './mountainMap';
import { evaluateSnowboarderPhysics } from './riderPhysicsIK';

export interface DroneCameraState {
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  roll: number;
  fov: number;
  photoPortalFade: number; // peaks softly at 0.902 during real-photo -> live-3D summit match-cut!
  sunsetMode: number; // 0 = daytime golden alpine, 1 = deep golden-hour sunset at summit lift
  insideLodge: number; // 0 = outdoor atmospheric fog, 1 = warm cozy chalet interior lighting
}

/**
 * Evaluates the continuous Close-Up Orbiting FPV Drone Camera across t in [0..1]:
 * 1. t=0.00: Close-up hero framing on mid-air grab (~55% screen height!) with "Pol TG" ice letters behind
 * 2. t=0.00..0.14: Full 310-degree orbital circle around the falling rider into landing!
 * 3. t=0.14..0.50: Tight dynamic weaving S-turn chase (2.5m-2.9m away, banking with turns & snow spray!)
 * 4. t=0.50..0.64: Rider jumps off chalet snow roof & keeps riding down valley while drone parts ways,
 *    sweeping a smooth 180-degree banked hook around the cliffside balcony and through the open window!
 * 5. t=0.64..0.902: Glides through warm lodge tables & curling steam of COR cocoa mug straight into real wall photo!
 * 6. t=0.902..1.00: Real wall photograph comes alive into the Final 3D Top-Lift Sunset Summit Scene!
 */
export function evaluateDroneCamera(
  t: number,
  userOrbitX: number,
  userOrbitY: number,
  isPortraitMobile: boolean
): DroneCameraState {
  const rider = evaluateSnowboarderPhysics(t);
  const mobileDistMult = isPortraitMobile ? 1.38 : 1.0;

  // ACT 6: FINAL LIVE 3D SUMMIT LIFT SUNSET SCENE (matching summit-lift-photo.jpg composition!)
  if (t >= 0.902) {
    const uEnd = smoothstep(0.902, 0.985, t);
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.4;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.2;
    const benchY = getMountainHeight(benchX, benchZ);

    // Camera stands slightly front-left of bench looking across wooden top-lift shelter, chairlift line & waving stickman!
    const camPos = new THREE.Vector3(
      benchX - lerp(1.05, 1.35, uEnd) + userOrbitX * 0.55,
      benchY + lerp(1.12, 1.24, uEnd) + userOrbitY * 0.3,
      benchZ + lerp(3.35, 3.85, uEnd) * mobileDistMult
    );
    const lookTarget = new THREE.Vector3(
      benchX - (isPortraitMobile ? 0.15 : 0.95) + userOrbitX * 0.2,
      benchY + 1.02 + userOrbitY * 0.15,
      benchZ - 2.4
    );

    const photoPortalFade = Math.exp(-Math.pow((t - 0.905) / 0.014, 2));
    return {
      pos: camPos,
      lookAt: lookTarget,
      roll: 0,
      fov: isPortraitMobile ? 58 : 45,
      photoPortalFade,
      sunsetMode: 1,
      insideLodge: 0,
    };
  }

  // ACT 1 -> ACT 3A (t = 0.00 .. 0.515): CLOSE-UP ORBITING DRONE AROUND SNOWBOARDER!
  if (t <= 0.515) {
    let orbitAngle: number;
    let dist: number;
    let heightOffset: number;
    let bankRoll = 0;

    if (t < 0.14) {
      // Full 215-degree Helicopter/FPV Circle Around Rider During Main Jump & Gravity Fall!
      // Starts at -0.42 rad (downslope-front-left looking UPHILL +Z across grabbed board directly at Pol TG ice monument!)
      // -> circles smoothly around the falling rider to +3.22 rad (uphill behind his shoulder looking DOWNHILL -Z at the resort & chalet!)
      const uCircle = smoothstep(0.0, 0.14, t);
      orbitAngle = lerp(-0.42, 3.22, uCircle) + userOrbitX * 0.42;
      dist = lerp(2.45, 2.82, uCircle) * mobileDistMult;
      heightOffset = lerp(0.12, 0.88, smoothstep(0.03, 0.13, t)) + userOrbitY * 0.5;
      bankRoll = Math.sin(uCircle * Math.PI) * 0.13;
    } else {
      // Tight Weaving S-Turn FPV Chase (t = 0.14 .. 0.515): Rider fills ~50-58% of screen height!
      const uChase = (t - 0.14) / 0.375;
      // Camera swings dynamically around the rider's carving turns instead of stiff dead-behind tracking!
      const weave = Math.sin(uChase * Math.PI * 4.2) * 0.82 * (1 - smoothstep(0.82, 0.98, uChase));
      orbitAngle = Math.PI + weave + userOrbitX * 0.42; // ~PI = uphill (+Z) chasing downhill (-Z)
      dist = lerp(2.62, 2.95, Math.abs(Math.sin(uChase * Math.PI * 2))) * mobileDistMult;
      heightOffset = 0.78 + Math.abs(weave) * 0.22 + userOrbitY * 0.45;
      bankRoll = -rider.edgeRoll * 0.18;
    }

    const camX = rider.worldPos.x + Math.sin(orbitAngle) * dist;
    const camZ = rider.worldPos.z - Math.cos(orbitAngle) * dist;
    const minSnowClearance = getMountainHeight(camX, camZ) + 0.68;
    const camY = Math.max(minSnowClearance, rider.worldPos.y + heightOffset);

    // Frame rider torso/board prominently (~50%+ screen height), biased slightly toward Pol TG at t=0
    const heroUpBias = (1 - smoothstep(0.0, 0.05, t)) * 0.45;
    const lookTarget = new THREE.Vector3(
      rider.worldPos.x,
      rider.worldPos.y + 0.74 + heroUpBias,
      rider.worldPos.z + (1 - smoothstep(0.0, 0.06, t)) * 1.15
    );

    return {
      pos: new THREE.Vector3(camX, camY, camZ),
      lookAt: lookTarget,
      roll: bankRoll,
      fov: isPortraitMobile ? 60 : 47,
      photoPortalFade: 0,
      sunsetMode: smoothstep(0.38, 0.52, t) * 0.25,
      insideLodge: 0,
    };
  }

  // ACT 3B (t = 0.515 .. 0.645): PARTING WAYS AFTER ROOF JUMP -> SWEEPING 180-DEG HOOK INTO CHALET WINDOW!
  if (t < 0.645) {
    const uHook = (t - 0.515) / 0.13;
    const s = smoothstep(0, 1, uHook);

    // Cubic Bezier 3D Drone Flight Path:
    // P0: Above chalet snow roof lip where we part ways with rider (6.8, 15.2, -22.5)
    // P1: Swooping wide left out over the rocky cliffside & valley (-4.8, 12.6, -24.5)
    // P2: Banking 180 deg right in front of the glowing 2nd-story balcony (-4.2, 10.25, -18.0)
    // P3: Gliding cleanly THROUGH the open central French-casement window into the lounge (+2.25, 10.2, -18.0)!
    const p0 = new THREE.Vector3(6.8, 15.2, -22.5);
    const p1 = new THREE.Vector3(-4.8, 12.5, -24.2);
    const p2 = new THREE.Vector3(-4.4, 10.22, -18.0);
    const p3 = new THREE.Vector3(2.25, 10.22, -18.0);

    const inv = 1 - s;
    const camPos = new THREE.Vector3()
      .addScaledVector(p0, inv * inv * inv)
      .addScaledVector(p1, 3 * inv * inv * s)
      .addScaledVector(p2, 3 * inv * s * s)
      .addScaledVector(p3, s * s * s);

    camPos.z += userOrbitX * 0.45 * (1 - s);
    camPos.y += userOrbitY * 0.35;

    // LookAt smoothly transitions from watching the rider land & carve down the lower valley (uHook < 0.35)
    // -> swinging onto the chalet's glowing open window & warm interior picture wall (uHook > 0.35)!
    const watchRiderBlend = 1 - smoothstep(0.05, 0.48, uHook);
    const windowTarget = new THREE.Vector3(
      lerp(CHALET_ANCHOR.windowX, CHALET_ANCHOR.pictureX, smoothstep(0.45, 1.0, uHook)),
      10.15,
      CHALET_ANCHOR.windowZ
    );
    const riderTarget = rider.visible
      ? rider.worldPos.clone().add(new THREE.Vector3(0, 0.8, 0))
      : windowTarget;

    const lookTarget = windowTarget.clone().lerp(riderTarget, watchRiderBlend);
    const bankRoll = Math.sin(s * Math.PI) * 0.16;

    return {
      pos: camPos,
      lookAt: lookTarget,
      roll: bankRoll,
      fov: (isPortraitMobile ? 60 : 48) + Math.sin(smoothstep(0.55, 1.0, uHook) * Math.PI) * 8,
      photoPortalFade: 0,
      sunsetMode: 0.25,
      insideLodge: smoothstep(0.76, 0.98, uHook),
    };
  }

  // ACT 4 & 5 (t = 0.645 .. 0.902): INSIDE COZY HUT -> PAST TABLES & STEAMING COCOA CUP -> ZOOM INTO REAL WALL PHOTOGRAPH!
  const uIn = clamp((t - 0.645) / (0.902 - 0.645), 0, 1);
  // X travels smoothly from +2.25 (just inside window) -> +5.1 (skimming right over center oak table & steaming COR mug!)
  // -> +7.18 (filling 100% of viewport with the 2.88m x 1.62m 16:9 real photograph at X = +8.44!)
  // Wait: check exact optical full-bleed distance for 1.62m tall 16:9 photo at fov=45 deg:
  // d = (1.62 / 2) / tan(22.5 deg) = 0.81 / 0.4142 = 1.955m -> X = 8.44 - 1.95 = 6.49m (or closer 7.25m so photo fills frame edge-to-edge)!
  const targetPhotoStopX = isPortraitMobile ? 6.65 : 7.12;
  const camX = lerp(2.25, targetPhotoStopX, smoothstep(0, 1, uIn));

  // Gentle lateral weave early in cabin to show fireplace (north +Z) & workshop (south -Z), centering dead-on picture!
  const centerLock = 1 - smoothstep(0.45, 0.86, uIn);
  const camZ =
    CHALET_ANCHOR.windowZ +
    Math.sin(uIn * Math.PI * 1.5) * 0.68 * centerLock +
    userOrbitX * 0.55 * centerLock;

  // Dip gently near table height (Y ~ 9.88) as skimming past the steaming hot chocolate mug (uIn ~ 0.52), then align cleanly to picture center (Y = 10.15)!
  const mugSkimDip = Math.sin(smoothstep(0.2, 0.82, uIn) * Math.PI) * 0.24;
  const camY = lerp(10.22, 10.15, smoothstep(0.5, 1.0, uIn)) - mugSkimDip + userOrbitY * 0.25 * centerLock;

  const lookZ =
    CHALET_ANCHOR.pictureZ +
    Math.sin(uIn * Math.PI * 1.4) * 0.85 * centerLock +
    userOrbitX * 0.35 * centerLock;
  const lookY = lerp(10.02, CHALET_ANCHOR.pictureY, smoothstep(0.35, 0.88, uIn));

  const photoPortalFade = Math.exp(-Math.pow((t - 0.902) / 0.014, 2));

  return {
    pos: new THREE.Vector3(camX, camY, camZ),
    lookAt: new THREE.Vector3(CHALET_ANCHOR.pictureX, lookY, lookZ),
    roll: 0,
    fov: lerp(isPortraitMobile ? 60 : 50, isPortraitMobile ? 58 : 45, smoothstep(0.5, 1.0, uIn)),
    photoPortalFade,
    sunsetMode: 0.3,
    insideLodge: 1,
  };
}
