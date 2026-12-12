import * as THREE from 'three';
import {
  getIceBlockWorldAnchor,
  ICE_BLOCK_SPECS,
} from '../components/three/FallingIceBlocks3D';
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
  photoPortalFade: number;
  sunsetMode: number;
  insideLodge: number;
}

export function evaluateDroneCamera(
  t: number,
  userOrbitX: number,
  userOrbitY: number,
  isPortraitMobile: boolean
): DroneCameraState {
  const rider = evaluateSnowboarderPhysics(t);
  const mobileDistMult = isPortraitMobile ? 1.35 : 1.0;

  // ACT 6: FINAL LIVE 3D SUMMIT LIFT SUNSET SCENE (frames waving stickman, bench & propped "PORTFOLIO" snowboard on right + Contact card on left!)
  if (t >= 0.902) {
    const uEnd = smoothstep(0.902, 0.985, t);
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.8;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.4;
    const benchY = getMountainHeight(benchX, benchZ);

    const camPos = new THREE.Vector3(
      benchX - lerp(1.05, 1.25, uEnd) + userOrbitX * 0.55,
      benchY + lerp(1.22, 1.34, uEnd) + userOrbitY * 0.3,
      benchZ + lerp(4.25, 4.92, uEnd) * mobileDistMult
    );
    const lookTarget = new THREE.Vector3(
      benchX - (isPortraitMobile ? 0.05 : 0.65) + userOrbitX * 0.2,
      benchY + 0.96 + userOrbitY * 0.15,
      benchZ - 2.4
    );

    const photoPortalFade = Math.exp(-Math.pow((t - 0.905) / 0.015, 2));
    return {
      pos: camPos,
      lookAt: lookTarget,
      roll: 0,
      fov: isPortraitMobile ? 58 : 46,
      photoPortalFade,
      sunsetMode: 1,
      insideLodge: 0,
    };
  }

  // ACTS 4 & 5 (t = 0.642 .. 0.902): INSIDE COZY HUT -> TABLES & FIREPLACE -> ORBIT STEAMING COFFEE -> ZOOM INTO PAINTING!
  if (t >= 0.642) {
    const uIn = clamp((t - 0.642) / (0.902 - 0.642), 0, 1);

    const targetPhotoStopX = isPortraitMobile ? 6.82 : 7.42;
    const camX = lerp(2.25, targetPhotoStopX, Math.pow(uIn, 1.38));

    // Graceful lateral arc around the Center Oak Coffee Table & Steaming Mug (mug at X=5.47, Y=9.82, Z=-18.0)
    const coffeeArcEnvelope = Math.sin(smoothstep(0.06, 0.86, uIn) * Math.PI);
    const centerLock = 1 - smoothstep(0.58, 0.92, uIn);
    const camZ =
      CHALET_ANCHOR.windowZ -
      coffeeArcEnvelope * 0.68 +
      userOrbitX * 0.38 * centerLock;

    // Keep camera slightly higher (Y ~ 10.12m) over the mug so we see BOTH dark rich cocoa liquid inside the cup AND rising steam wisps!
    const mugSkimDip = Math.sin(smoothstep(0.24, 0.86, uIn) * Math.PI) * 0.16;
    const camY =
      lerp(10.34, CHALET_ANCHOR.pictureY, smoothstep(0.45, 0.96, uIn)) -
      mugSkimDip +
      userOrbitY * 0.18 * centerLock;

    const hearthBiasZ = (1 - smoothstep(0.0, 0.38, uIn)) * 0.72;
    const coffeeFocusWeight = Math.exp(-Math.pow((uIn - 0.58) / 0.18, 2)) * 0.36;

    const baseLookX = lerp(CHALET_ANCHOR.pictureX, 5.65, coffeeFocusWeight);
    const baseLookY = lerp(
      lerp(10.02, CHALET_ANCHOR.pictureY, smoothstep(0.35, 0.9, uIn)),
      9.85,
      coffeeFocusWeight
    );
    const baseLookZ =
      CHALET_ANCHOR.pictureZ + hearthBiasZ + userOrbitX * 0.22 * centerLock;

    const photoPortalFade = Math.exp(-Math.pow((t - 0.902) / 0.015, 2));

    return {
      pos: new THREE.Vector3(camX, camY, camZ),
      lookAt: new THREE.Vector3(baseLookX, baseLookY, baseLookZ),
      roll: -coffeeArcEnvelope * 0.03,
      fov: lerp(
        isPortraitMobile ? 58 : 52,
        isPortraitMobile ? 55 : 44,
        smoothstep(0.48, 1.0, uIn)
      ),
      photoPortalFade,
      sunsetMode: 0.3,
      insideLodge: 1,
    };
  }

  // ============================================================================
  // OUTDOOR CONTINUOUS SPLINE (t = 0.00 .. 0.642)
  // ============================================================================

  // --- TRAJECTORY A: HERO "PORTFOLIO" STUNT + "Pol TG" MONUMENT -> 180° SPIN -> S-TURN ICE-BLOCK CHASE ---
  let orbitAngle: number;
  let dist: number;
  let heightOffset: number;
  let chaseRoll = 0;

  if (t < 0.135) {
    const uSpin = smoothstep(0.0, 0.135, t);
    // At t=0: orbitAngle = -0.38 rad, dist = 4.45m, camY = 44.0m (well above kicker mound!)
    // Looking uphill (+Z): +X is SCREEN-LEFT ("Pol TG" ice monument at X=+2.45, Z=65.2)
    // and Rider + "PORTFOLIO" snowboard underside sit cleanly on SCREEN-RIGHT (~63% X) completely unclipped!
    orbitAngle = lerp(-0.38, Math.PI + 0.12, uSpin) + userOrbitX * 0.32;
    dist = lerp(4.48, 3.85, uSpin) * mobileDistMult;
    const highArc = Math.sin(uSpin * Math.PI) * 0.85;
    heightOffset = lerp(0.18, 1.18, uSpin) + highArc + userOrbitY * 0.38;
    chaseRoll = Math.sin(uSpin * Math.PI) * 0.09;
  } else {
    let blockDistBoost = 0;
    for (const spec of ICE_BLOCK_SPECS) {
      const w = Math.exp(-Math.pow((t - spec.settleT) / 0.048, 2));
      blockDistBoost += 0.95 * w;
    }
    const uChase = clamp((t - 0.135) / 0.31, 0, 1);
    const naturalWeave = Math.sin(uChase * Math.PI * 3.0) * 0.16;

    orbitAngle = Math.PI + naturalWeave + userOrbitX * 0.32;
    dist = (3.75 + blockDistBoost) * mobileDistMult;
    heightOffset = 1.24 + blockDistBoost * 0.22 + userOrbitY * 0.36;
    chaseRoll = -rider.edgeRoll * 0.13;
  }

  const chaseCamX = rider.worldPos.x + Math.sin(orbitAngle) * dist;
  const chaseCamZ = rider.worldPos.z - Math.cos(orbitAngle) * dist;
  const chaseFloorY = getMountainHeight(chaseCamX, chaseCamZ) + 0.95;
  const chaseCamY = Math.max(chaseFloorY, rider.worldPos.y + heightOffset);
  const chasePos = new THREE.Vector3(chaseCamX, chaseCamY, chaseCamZ);

  // At t=0: aim +1.18m toward +X (SCREEN-LEFT when looking +Z!) so rider sits cleanly on right-third
  // and giant "Pol TG" 3D ice monument sits cleanly on left-third!
  const heroBlend = 1 - smoothstep(0.0, 0.072, t);
  const chaseLook = new THREE.Vector3(
    rider.worldPos.x + heroBlend * (isPortraitMobile ? 0.65 : 1.18),
    rider.worldPos.y + lerp(0.72, 0.42, heroBlend),
    rider.worldPos.z + heroBlend * 1.45
  );

  // At each Ice Block Keyframe (0.18, 0.30, 0.41), center lookTarget precisely halfway between
  // the carving snowboarder and the chiseled 3D Ice Block so BOTH sit side-by-side in-frame with zero clipping!
  for (const spec of ICE_BLOCK_SPECS) {
    const w = Math.exp(-Math.pow((t - spec.settleT) / 0.048, 2));
    if (w > 0.005) {
      const anchor = getIceBlockWorldAnchor(spec);
      const midX = (rider.worldPos.x + anchor.worldX) * 0.5;
      const midY = (rider.worldPos.y + 0.75 + anchor.settledCenterY) * 0.5;
      const midZ = (rider.worldPos.z + anchor.worldZ) * 0.5;
      chaseLook.x = lerp(chaseLook.x, midX, w * 0.92);
      chaseLook.y = lerp(chaseLook.y, midY, w * 0.88);
      chaseLook.z = lerp(chaseLook.z, midZ, w * 0.92);
    }
  }

  // --- TRAJECTORY B: EYE-LEVEL WIDE ~290° CIRCLE AROUND ALL 4 SIDES OF HUT + 360° BACKFLIP + WINDOW DIVE! ---
  const hutCenterX = 5.1;
  const hutCenterZ = CHALET_ANCHOR.cz; // -18.0

  const uCircle = smoothstep(0.435, 0.582, t);
  const theta = lerp(-0.26, Math.PI * 1.5, uCircle);
  const baseRadius = lerp(16.6, 14.5, uCircle) * (isPortraitMobile ? 1.15 : 1.0);

  const circleX = hutCenterX + Math.sin(theta) * baseRadius;
  const circleZ = hutCenterZ + Math.cos(theta) * baseRadius;
  const circleTerrainY = getMountainHeight(circleX, circleZ);
  // Eye-level helicopter elevation (~15.4..16.8m) so all 4 log-and-stone walls, glowing windows, pitched snow roof,
  // AND the backflipping snowboarder above the roof ridge frame together dramatically!
  const circleY = Math.max(
    circleTerrainY + 2.2,
    15.4 + Math.sin(uCircle * Math.PI) * 1.4
  );

  const uDive = smoothstep(0.568, 0.642, t);
  const uDropY = smoothstep(0.556, 0.606, t);

  const hutCamX = lerp(circleX, 2.25, uDive);
  const hutCamZ =
    lerp(circleZ, CHALET_ANCHOR.windowZ, smoothstep(0.558, 0.602, t)) +
    userOrbitX * 0.3 * (1 - uDive);
  const hutCamY = lerp(circleY, 10.34, uDropY) + userOrbitY * 0.25 * (1 - uDive);
  const hutPos = new THREE.Vector3(hutCamX, hutCamY, hutCamZ);

  const flipFocus = smoothstep(0.47, 0.505, t) * (1 - smoothstep(0.545, 0.575, t));
  const hutRoofMid = new THREE.Vector3(
    rider.visible ? lerp(hutCenterX, rider.worldPos.x, flipFocus * 0.35) : hutCenterX,
    rider.visible ? lerp(12.2, (12.2 + rider.worldPos.y) * 0.52, 0.85) : 12.2,
    rider.visible ? lerp(hutCenterZ, rider.worldPos.z, 0.42) : hutCenterZ
  );
  const windowInteriorTarget = new THREE.Vector3(
    lerp(CHALET_ANCHOR.windowX + 1.8, CHALET_ANCHOR.pictureX, smoothstep(0.35, 1.0, uDive)),
    10.12,
    lerp(CHALET_ANCHOR.windowZ, CHALET_ANCHOR.pictureZ + 0.72, smoothstep(0.45, 1.0, uDive))
  );
  const hutLook = hutRoofMid.lerp(windowInteriorTarget, smoothstep(0.562, 0.618, t));
  const hutRoll = Math.sin(uCircle * Math.PI) * 0.1 * (1 - uDive);

  const wHut = smoothstep(0.425, 0.478, t);
  const finalPos = chasePos.lerp(hutPos, wHut);
  const finalLook = chaseLook.lerp(hutLook, wHut);
  const finalRoll = lerp(chaseRoll, hutRoll, wHut);

  const windowDashFov = Math.sin(smoothstep(0.585, 0.642, t) * Math.PI) * 6.5;

  return {
    pos: finalPos,
    lookAt: finalLook,
    roll: finalRoll,
    fov: (isPortraitMobile ? 58 : 47) + windowDashFov,
    photoPortalFade: 0,
    sunsetMode: smoothstep(0.42, 0.56, t) * 0.22,
    insideLodge: smoothstep(0.625, 0.642, t),
  };
}
