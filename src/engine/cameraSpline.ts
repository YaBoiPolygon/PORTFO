import * as THREE from 'three';
import { ICE_BLOCK_SPECS } from '../components/three/FallingIceBlocks3D';
import {
  CHALET_ANCHOR,
  clamp,
  getMainPisteX,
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

/**
 * Continuous C^∞ Scroll-Scrubbed FPV Cinema Camera Spline:
 * - Keyframe 1 (t = 0.00): Mid-air Method stunt framing "PORTFOLIO" on the snowboard base (right)
 *   + monumental 3D glacial ice "Pol TG" letters on the summit peak (left).
 * - Spin Reveal (t = 0.01..0.135): 180°+ camera spin around the falling rider revealing the bumpy valley.
 * - Keyframes 2, 3, 4 (t = 0.18, 0.30, 0.41): Dynamic S-turn chase framing the carving rider & frozen snow spray
 *   right alongside each newly-crashed Giant 3D Chiseled Ice Block ("POL TG", "KOREA UNIV.", "12+ BUILDS").
 * - Keyframe 5 (t = 0.44..0.642): Wide ~290° elevated circle around ALL 4 SIDES & pitched roof of the Alpine Ski Hut
 *   as the rider launches into a full 360° laid-out backflip over the roof — leveling onto the glowing front window
 *   and flying inside BEFORE he lands!
 * - Keyframes 6 & 7 (t = 0.642..0.902): Cozy cabin hearth & workshop wall -> sweeping arc around the steaming
 *   coffee/cocoa cup -> full-bleed zoom into the real framed summit painting.
 * - Keyframe 8 (t = 0.902..1.00): Match-cut into the live 3D Top-Lift Sunset Scene beside the waving stickman.
 */
export function evaluateDroneCamera(
  t: number,
  userOrbitX: number,
  userOrbitY: number,
  isPortraitMobile: boolean
): DroneCameraState {
  const rider = evaluateSnowboarderPhysics(t);
  const mobileDistMult = isPortraitMobile ? 1.34 : 1.0;

  // ACT 6: FINAL LIVE 3D SUMMIT LIFT SUNSET SCENE (matching summit-lift-photo.jpg!)
  if (t >= 0.902) {
    const uEnd = smoothstep(0.902, 0.985, t);
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.8;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.4;
    const benchY = getMountainHeight(benchX, benchZ);

    const camPos = new THREE.Vector3(
      benchX - lerp(1.15, 1.48, uEnd) + userOrbitX * 0.55,
      benchY + lerp(1.15, 1.28, uEnd) + userOrbitY * 0.3,
      benchZ + lerp(3.45, 3.98, uEnd) * mobileDistMult
    );
    const lookTarget = new THREE.Vector3(
      benchX - (isPortraitMobile ? 0.15 : 1.05) + userOrbitX * 0.2,
      benchY + 0.95 + userOrbitY * 0.15,
      benchZ - 2.6
    );

    const photoPortalFade = Math.exp(-Math.pow((t - 0.905) / 0.016, 2));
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

  // ACTS 4 & 5 (t = 0.642 .. 0.902): INSIDE COZY HUT -> WORKSHOP & HEARTH -> ORBIT STEAMING COFFEE -> ZOOM INTO PAINTING!
  if (t >= 0.642) {
    const uIn = clamp((t - 0.642) / (0.902 - 0.642), 0, 1);

    // Smooth forward progression X: 2.35 (inside window) -> 4.78 (coffee orbit dwell at t~0.80) -> 7.42 (full-bleed painting at t=0.902)
    const targetPhotoStopX = isPortraitMobile ? 6.82 : 7.42;
    const camX = lerp(2.35, targetPhotoStopX, Math.pow(uIn, 1.38));

    // Graceful lateral arc around the South-West rim of the Center Oak Coffee Table & Steaming Mug (mug is at X=5.47, Y=9.82, Z=-18.0)!
    const coffeeArcEnvelope = Math.sin(smoothstep(0.06, 0.86, uIn) * Math.PI);
    const centerLock = 1 - smoothstep(0.58, 0.92, uIn);
    const camZ =
      CHALET_ANCHOR.windowZ -
      coffeeArcEnvelope * 0.72 +
      userOrbitX * 0.38 * centerLock;

    // Skim warmly just above the curling coffee/cocoa steam (Y ~ 9.96m) before aligning dead-center on painting Y=10.15m!
    const mugSkimDip = Math.sin(smoothstep(0.22, 0.88, uIn) * Math.PI) * 0.24;
    const camY =
      lerp(10.32, CHALET_ANCHOR.pictureY, smoothstep(0.45, 0.96, uIn)) -
      mugSkimDip +
      userOrbitY * 0.18 * centerLock;

    // Look target transitions smoothly:
    // Early cabin (uIn < 0.35): wide view embracing roaring fireplace (+Z) & dining tables;
    // Coffee dwell (uIn ~ 0.55..0.72): frames steaming HeroCocoaMug (5.47, 9.75, -18.0) directly in lower foreground of the framed painting!
    // Final zoom (uIn -> 1.0): locks onto WallPictureFrame center (8.44, 10.15, -18.0)!
    const hearthBiasZ = (1 - smoothstep(0.0, 0.38, uIn)) * 0.85;
    const coffeeFocusWeight = Math.exp(-Math.pow((uIn - 0.58) / 0.18, 2)) * 0.42;

    const baseLookX = lerp(CHALET_ANCHOR.pictureX, 5.55, coffeeFocusWeight);
    const baseLookY = lerp(
      lerp(10.04, CHALET_ANCHOR.pictureY, smoothstep(0.35, 0.9, uIn)),
      9.78,
      coffeeFocusWeight
    );
    const baseLookZ =
      CHALET_ANCHOR.pictureZ + hearthBiasZ + userOrbitX * 0.22 * centerLock;

    const photoPortalFade = Math.exp(-Math.pow((t - 0.902) / 0.016, 2));

    return {
      pos: new THREE.Vector3(camX, camY, camZ),
      lookAt: new THREE.Vector3(baseLookX, baseLookY, baseLookZ),
      roll: -coffeeArcEnvelope * 0.035,
      fov: lerp(
        isPortraitMobile ? 58 : 51,
        isPortraitMobile ? 55 : 44,
        smoothstep(0.48, 1.0, uIn)
      ),
      photoPortalFade,
      sunsetMode: 0.3,
      insideLodge: 1,
    };
  }

  // ============================================================================
  // OUTDOOR CONTINUOUS SPLINE (t = 0.00 .. 0.642):
  // Analytically blends S-Turn Rider Chase (A) into Wide 360° Hut Circle & Window Dive (B)
  // so there is ZERO camera hitch anywhere!
  // ============================================================================

  // --- TRAJECTORY A: HERO "PORTFOLIO" STUNT -> 180° SPIN -> S-TURN ICE-BLOCK CHASE ---
  let orbitAngle: number;
  let dist: number;
  let heightOffset: number;
  let chaseRoll = 0;

  if (t < 0.135) {
    const uSpin = smoothstep(0.0, 0.135, t);
    // At t=0: angle = -0.82 rad (-X/-Z front-underside of snowboard!) at 3.35m distance
    // -> Frames the "PORTFOLIO" base graphic crisply on the right AND the huge 3D "Pol TG" ice letters on the left!
    orbitAngle = lerp(-0.82, Math.PI + 0.18, uSpin) + userOrbitX * 0.35;
    dist = lerp(3.38, 3.35, uSpin) * mobileDistMult;
    const highArc = Math.sin(uSpin * Math.PI) * 0.95;
    heightOffset = lerp(-0.22, 1.12, uSpin) + highArc + userOrbitY * 0.4;
    chaseRoll = Math.sin(uSpin * Math.PI) * 0.1;
  } else {
    // S-Turn Chase weaving smoothly to frame each Giant Falling 3D Ice Block opposite the rider!
    let blockAngleBias = 0;
    for (const spec of ICE_BLOCK_SPECS) {
      const w = Math.exp(-Math.pow((t - spec.settleT) / 0.048, 2));
      // Swing camera slightly opposite the ice block's sideOffset so rider & chiseled 3D ice face sit side-by-side!
      blockAngleBias += (spec.sideOffset < 0 ? 0.34 : -0.34) * w;
    }
    const uChase = clamp((t - 0.135) / 0.31, 0, 1);
    const naturalWeave = Math.sin(uChase * Math.PI * 3.2) * 0.22;

    orbitAngle = Math.PI + blockAngleBias + naturalWeave + userOrbitX * 0.34;
    dist = 3.45 * mobileDistMult;
    heightOffset = 1.15 + userOrbitY * 0.38;
    chaseRoll = -rider.edgeRoll * 0.14;
  }

  const chaseCamX = rider.worldPos.x + Math.sin(orbitAngle) * dist;
  const chaseCamZ = rider.worldPos.z - Math.cos(orbitAngle) * dist;
  const chaseFloorY = getMountainHeight(chaseCamX, chaseCamZ) + 0.85;
  const chaseCamY = Math.max(chaseFloorY, rider.worldPos.y + heightOffset);
  const chasePos = new THREE.Vector3(chaseCamX, chaseCamY, chaseCamZ);

  // Hero & Ice-Block Look Target for Trajectory A
  const heroBlend = 1 - smoothstep(0.0, 0.065, t);
  const chaseLook = new THREE.Vector3(
    rider.worldPos.x - heroBlend * (isPortraitMobile ? 0.55 : 1.05),
    rider.worldPos.y + lerp(0.68, 0.32, heroBlend),
    rider.worldPos.z + heroBlend * 1.65
  );

  for (const spec of ICE_BLOCK_SPECS) {
    const w = Math.exp(-Math.pow((t - spec.settleT) / 0.046, 2)) * 0.44;
    if (w > 0.005) {
      const bx = getMainPisteX(spec.z) + spec.sideOffset;
      const by = getMountainHeight(bx, spec.z) + 1.05;
      chaseLook.x = lerp(chaseLook.x, bx, w);
      chaseLook.y = lerp(chaseLook.y, by, w * 0.85);
      chaseLook.z = lerp(chaseLook.z, spec.z, w);
    }
  }

  // --- TRAJECTORY B: WIDE ~290° CIRCLE AROUND ALL 4 SIDES OF HUT + FULL BACKFLIP + WINDOW DIVE! ---
  const hutCenterX = 5.1;
  const hutCenterZ = CHALET_ANCHOR.cz; // -18.0

  // Phase 1 of B (t = 0.435 .. 0.578): Sweep ~290° around the entire hut:
  // theta: -0.32 rad (North-West uphill) -> +PI/2 (East slope) -> +PI (South valley) -> +1.5*PI (West Front Balcony!)
  const uCircle = smoothstep(0.435, 0.582, t);
  const theta = lerp(-0.28, Math.PI * 1.5, uCircle);
  const baseRadius = lerp(15.2, 13.8, uCircle) * (isPortraitMobile ? 1.14 : 1.0);

  const circleX = hutCenterX + Math.sin(theta) * baseRadius;
  const circleZ = hutCenterZ + Math.cos(theta) * baseRadius;
  const circleTerrainY = getMountainHeight(circleX, circleZ);
  const circleY = Math.max(
    circleTerrainY + 2.6,
    19.6 + Math.sin(uCircle * Math.PI) * 1.9
  );

  // Phase 2 of B (t = 0.562 .. 0.642): Level cleanly in front of West Balcony (Y -> 10.34m BEFORE X = -2.5m!)
  // and fly horizontally straight through the wide-open central casement window (X = +1.45, Y = 10.34, Z = -18.0)
  // while the snowboarder is STILL airborne descending from his backflip!
  const uDive = smoothstep(0.568, 0.642, t);
  const uDropY = smoothstep(0.556, 0.606, t);

  const hutCamX = lerp(circleX, 2.35, uDive);
  const hutCamZ = lerp(circleZ, CHALET_ANCHOR.windowZ, smoothstep(0.558, 0.602, t)) + userOrbitX * 0.3 * (1 - uDive);
  const hutCamY = lerp(circleY, 10.32, uDropY) + userOrbitY * 0.25 * (1 - uDive);
  const hutPos = new THREE.Vector3(hutCamX, hutCamY, hutCamZ);

  // Hut Orbit LookTarget:
  // During the wide 360° circle (t = 0.45..0.575), frame BOTH the pitched-roof ski hut center (5.1, 12.8, -18.0)
  // AND the backflipping snowboarder soaring at Y = 20.2m right above the snowy roof ridge!
  // Then as uDive -> 1 (t = 0.575..0.642), lock smoothly through the glowing open window into the warm cabin!
  const hutRoofMid = new THREE.Vector3(
    hutCenterX,
    rider.visible ? lerp(12.6, rider.worldPos.y * 0.48 + 7.2, 0.65) : 12.6,
    rider.visible ? lerp(hutCenterZ, rider.worldPos.z, 0.35) : hutCenterZ
  );
  const windowInteriorTarget = new THREE.Vector3(
    lerp(CHALET_ANCHOR.windowX + 1.8, CHALET_ANCHOR.pictureX, smoothstep(0.35, 1.0, uDive)),
    10.12,
    lerp(CHALET_ANCHOR.windowZ, CHALET_ANCHOR.pictureZ + 0.85, smoothstep(0.45, 1.0, uDive))
  );
  const hutLook = hutRoofMid.lerp(windowInteriorTarget, smoothstep(0.562, 0.618, t));
  const hutRoll = Math.sin(uCircle * Math.PI) * 0.11 * (1 - uDive);

  // Seamless blend weight between S-Turn Chase (A) and Wide 360° Hut Orbit (B)
  const wHut = smoothstep(0.425, 0.478, t);
  const finalPos = chasePos.lerp(hutPos, wHut);
  const finalLook = chaseLook.lerp(hutLook, wHut);
  const finalRoll = lerp(chaseRoll, hutRoll, wHut);

  // Slight dramatic speed-dash FOV swell right as we punch through the open casement window!
  const windowDashFov = Math.sin(smoothstep(0.585, 0.642, t) * Math.PI) * 6.5;

  return {
    pos: finalPos,
    lookAt: finalLook,
    roll: finalRoll,
    fov: (isPortraitMobile ? 58 : 46) + windowDashFov,
    photoPortalFade: 0,
    sunsetMode: smoothstep(0.42, 0.56, t) * 0.22,
    insideLodge: smoothstep(0.625, 0.642, t),
  };
}
