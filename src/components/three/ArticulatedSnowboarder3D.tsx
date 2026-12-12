import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getMountainHeight, lerp } from '../../engine/mountainMap';
import { PbrMaterialSet } from '../../engine/pbrTextures';
import {
  evaluateSnowboarderPhysics,
  solveTwoBoneLegIK,
} from '../../engine/riderPhysicsIK';

useGLTF.preload('./models/snowboarder.glb');

interface ArticulatedSnowboarder3DProps {
  progressRef: React.MutableRefObject<number>;
  pbr: PbrMaterialSet;
}

const HISTORY_SLICES = 24;
const PARTICLES_PER_SLICE = 28;
const SPRAY_PARTICLES = HISTORY_SLICES * PARTICLES_PER_SLICE;

function applyRiderPbrMaterials(rootObj: THREE.Object3D, pbr: PbrMaterialSet) {
  rootObj.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const matName = (node.material as THREE.Material | undefined)?.name ?? '';
    if (matName === 'PBR_MATTE_STICKMAN') {
      node.material = pbr.matteCharcoalStickmanMat;
    } else if (matName === 'PBR_BOARD_PORTFOLIO_BASE') {
      node.material = pbr.boardBasePortfolioMat;
    }
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

export function ArticulatedSnowboarder3D({ progressRef, pbr }: ArticulatedSnowboarder3DProps) {
  const gltf = useGLTF('./models/snowboarder.glb');
  const rootRef = useRef<THREE.Group>(null);
  const sprayPointsRef = useRef<THREE.Points>(null);
  const proppedBoardRef = useRef<THREE.Group>(null);

  // Clone articulated hierarchy, bind matte-velvet neoprene + "PORTFOLIO" base graphic, & cache IK sockets!
  const rig = useMemo(() => {
    const root = gltf.scene.clone(true);
    applyRiderPbrMaterials(root, pbr);
    return {
      root,
      boardRoot: root.getObjectByName('BoardRoot')!,
      pelvis: root.getObjectByName('Pelvis')!,
      hipFront: root.getObjectByName('HipFront')!,
      hipRear: root.getObjectByName('HipRear')!,
      ankleFront: root.getObjectByName('BindingFront_AnkleSocket')!,
      ankleRear: root.getObjectByName('BindingRear_AnkleSocket')!,
      spine: root.getObjectByName('Spine')!,
      chest: root.getObjectByName('Chest')!,
      headPivot: root.getObjectByName('HeadPivot')!,
      shoulderFront: root.getObjectByName('ShoulderFront')!,
      elbowFront: root.getObjectByName('ElbowFront')!,
      shoulderRear: root.getObjectByName('ShoulderRear')!,
      elbowRear: root.getObjectByName('ElbowRear')!,
      thighFront: root.getObjectByName('ThighFront')!,
      shinFront: root.getObjectByName('ShinFront')!,
      thighRear: root.getObjectByName('ThighRear')!,
      shinRear: root.getObjectByName('ShinRear')!,
      seatedBootFront: root.getObjectByName('ShinFront_SeatedBoot'),
      seatedBootRear: root.getObjectByName('ShinRear_SeatedBoot'),
    };
  }, [gltf, pbr]);

  // Separate Propped Snowboard + Bindings clone for the Final Summit Lift Bench scene!
  const proppedBoard = useMemo(() => {
    const board = gltf.scene.getObjectByName('BoardRoot')!.clone(true);
    applyRiderPbrMaterials(board, pbr);
    return board;
  }, [gltf, pbr]);

  // Precomputed deterministic per-particle seeds for 100% Bullet-Time Frozen Snow Spray!
  const spraySeeds = useMemo(() => {
    const positions = new Float32Array(SPRAY_PARTICLES * 3);
    const alongBoard = new Float32Array(SPRAY_PARTICLES);
    const outSpeed = new Float32Array(SPRAY_PARTICLES);
    const upSpeed = new Float32Array(SPRAY_PARTICLES);
    const backSpeed = new Float32Array(SPRAY_PARTICLES);
    const jitterX = new Float32Array(SPRAY_PARTICLES);
    const jitterZ = new Float32Array(SPRAY_PARTICLES);
    const sideFlip = new Float32Array(SPRAY_PARTICLES);

    const h1 = (n: number) => {
      const s = Math.sin(n * 91.3458) * 47453.5453;
      return s - Math.floor(s);
    };

    for (let i = 0; i < SPRAY_PARTICLES; i++) {
      positions[i * 3 + 1] = -500;
      alongBoard[i] = (h1(i * 3 + 1) - 0.62) * 1.32;
      outSpeed[i] = 1.65 + h1(i * 3 + 2) * 3.45;
      upSpeed[i] = 1.55 + h1(i * 3 + 3) * 2.95;
      backSpeed[i] = 0.85 + h1(i * 5 + 4) * 1.45;
      jitterX[i] = (h1(i * 7 + 5) - 0.5) * 0.85;
      jitterZ[i] = (h1(i * 11 + 6) - 0.5) * 0.85;
      sideFlip[i] = h1(i * 13 + 7) > 0.5 ? 1 : -1;
    }

    return {
      positions,
      alongBoard,
      outSpeed,
      upSpeed,
      backSpeed,
      jitterX,
      jitterZ,
      sideFlip,
    };
  }, []);

  const lastEvaluatedPRef = useRef<number>(-999);

  // Reusable scratch vectors for zero-GC 60fps IK solving
  const scratch = useMemo(
    () => ({
      invRootMat: new THREE.Matrix4(),
      hipFWorld: new THREE.Vector3(),
      hipRWorld: new THREE.Vector3(),
      ankFWorld: new THREE.Vector3(),
      ankRWorld: new THREE.Vector3(),
      hipFLocal: new THREE.Vector3(),
      hipRLocal: new THREE.Vector3(),
      ankFLocal: new THREE.Vector3(),
      ankRLocal: new THREE.Vector3(),
      poleFront: new THREE.Vector3(0.32, 0.15, 0.94).normalize(),
      poleRear: new THREE.Vector3(-0.25, 0.15, 0.96).normalize(),
      benchAnkF: new THREE.Vector3(0.18, 0.04, 0.46),
      benchAnkR: new THREE.Vector3(-0.18, 0.04, 0.44),
      benchPole: new THREE.Vector3(0, 0.45, 1).normalize(),
      sprayOrigin: new THREE.Vector3(),
      rightEdgeVec: new THREE.Vector3(),
      underBoardVec: new THREE.Vector3(),
    }),
    []
  );

  useFrame(() => {
    const p = progressRef.current;
    // Pure bullet-time: when scroll progress `p` is stationary, time is 100% stopped!
    if (Math.abs(p - lastEvaluatedPRef.current) < 0.00002) return;
    lastEvaluatedPRef.current = p;

    const virtualT = p * 56.0;
    const phys = evaluateSnowboarderPhysics(p);
    const holder = rootRef.current;
    if (!holder) return;

    holder.visible = phys.visible;
    if (proppedBoardRef.current) {
      proppedBoardRef.current.visible = phys.seatedBench;
    }

    if (phys.visible) {
      holder.position.copy(phys.worldPos);
      holder.quaternion.copy(phys.boardQuat);
      if (rig.seatedBootFront) rig.seatedBootFront.visible = phys.seatedBench;
      if (rig.seatedBootRear) rig.seatedBootRear.visible = phys.seatedBench;

      if (phys.seatedBench) {
        // SEATED ON WEATHERED WOODEN SUMMIT BENCH WAVING WARMLY (bullet-time scrubbed wave!)
        rig.boardRoot.visible = false;
        rig.pelvis.position.set(-0.22, 0.47, 0.05);
        rig.pelvis.rotation.set(-0.06, 0, 0);

        rig.spine.rotation.set(0.06, 0, 0.03);
        rig.chest.rotation.set(0, 0.08, 0);
        rig.headPivot.rotation.set(0.04, -0.1 + Math.sin(virtualT * 1.1) * 0.05, 0);

        const wavePhase = (p - 0.902) * 42.0;
        rig.shoulderRear.rotation.set(-0.25, 0.15, -2.38 + Math.sin(wavePhase) * 0.3);
        rig.elbowRear.rotation.set(0, 0, -0.52 + Math.sin(wavePhase) * 0.2);

        rig.shoulderFront.rotation.set(-0.55, -0.2, 0.32);
        rig.elbowFront.rotation.set(-0.75, 0, -0.25);

        holder.updateMatrixWorld(true);
        scratch.invRootMat.copy(rig.root.matrixWorld).invert();
        rig.hipFront.getWorldPosition(scratch.hipFWorld);
        rig.hipRear.getWorldPosition(scratch.hipRWorld);
        scratch.hipFLocal.copy(scratch.hipFWorld).applyMatrix4(scratch.invRootMat);
        scratch.hipRLocal.copy(scratch.hipRWorld).applyMatrix4(scratch.invRootMat);

        solveTwoBoneLegIK(
          scratch.hipFLocal,
          scratch.benchAnkF,
          scratch.benchPole,
          0.40,
          0.39,
          rig.thighFront,
          rig.shinFront
        );
        solveTwoBoneLegIK(
          scratch.hipRLocal,
          scratch.benchAnkR,
          scratch.benchPole,
          0.40,
          0.39,
          rig.thighRear,
          rig.shinRear
        );

        // Propped "PORTFOLIO" Snowboard leaning cleanly beside right end of summit bench
        if (proppedBoardRef.current) {
          proppedBoardRef.current.position.set(
            phys.worldPos.x + 0.94,
            phys.worldPos.y + 0.78,
            phys.worldPos.z + 0.24
          );
          proppedBoardRef.current.rotation.set(0.22, -0.45, 1.38);
        }
      } else {
        // ACTIVE SNOWBOARDING, HERO METHOD STUNT & 360° HUT BACKFLIP BIOMECHANICS!
        rig.boardRoot.visible = true;
        rig.boardRoot.rotation.set(0, 0, 0);

        const pelvisHeight = lerp(0.75, 0.45, phys.crouch);
        const hipEdgeShiftZ = Math.sin(phys.edgeRoll) * 0.16 * (1 - phys.grabBlend);
        const forwardWeightShiftX = phys.grabBlend * -0.04 + Math.sin(virtualT * 2.2) * 0.014;
        rig.pelvis.position.set(forwardWeightShiftX, pelvisHeight, hipEdgeShiftZ);

        rig.pelvis.rotation.set(
          phys.edgeRoll * 0.18,
          -0.28 * (1 - phys.grabBlend * 0.5),
          0
        );

        const grabFold = phys.grabBlend * 0.64;
        const carveAngulation = -phys.edgeRoll * 0.25 * (1 - phys.grabBlend);
        rig.spine.rotation.set(grabFold * 0.55 + carveAngulation, -0.15, 0);
        rig.chest.rotation.set(
          grabFold * 0.55,
          -0.22 * (1 - phys.grabBlend),
          -phys.grabBlend * 0.12
        );

        rig.headPivot.rotation.set(
          -grabFold * 0.65,
          -0.85 + phys.grabBlend * 0.3,
          phys.edgeRoll * 0.12
        );

        const g = phys.grabBlend;
        const carveWave = Math.sin(virtualT * 2.6) * 0.08 * (1 - g);

        rig.shoulderRear.rotation.set(
          lerp(-0.22, -0.84, g),
          lerp(0.15, -0.18, g),
          lerp(-0.78 - phys.edgeRoll * 0.35 + carveWave, -0.1, g)
        );
        rig.elbowRear.rotation.set(
          lerp(-0.35, -0.64, g),
          0,
          lerp(-0.25, 0.16, g)
        );

        rig.shoulderFront.rotation.set(
          lerp(0.18, -0.35, g),
          lerp(-0.25, 0.38, g),
          lerp(0.88 - phys.edgeRoll * 0.28 - carveWave, 1.98, g)
        );
        rig.elbowFront.rotation.set(
          lerp(-0.32, -0.25, g),
          0,
          lerp(0.22, 0.38, g)
        );

        // Solve Exact 2-Bone Analytical Leg IK from Hip Sockets to Locked Binding Boot Sockets!
        holder.updateMatrixWorld(true);
        scratch.invRootMat.copy(rig.root.matrixWorld).invert();

        rig.hipFront.getWorldPosition(scratch.hipFWorld);
        rig.hipRear.getWorldPosition(scratch.hipRWorld);
        rig.ankleFront.getWorldPosition(scratch.ankFWorld);
        rig.ankleRear.getWorldPosition(scratch.ankRWorld);

        scratch.hipFLocal.copy(scratch.hipFWorld).applyMatrix4(scratch.invRootMat);
        scratch.hipRLocal.copy(scratch.hipRWorld).applyMatrix4(scratch.invRootMat);
        scratch.ankFLocal.copy(scratch.ankFWorld).applyMatrix4(scratch.invRootMat);
        scratch.ankRLocal.copy(scratch.ankRWorld).applyMatrix4(scratch.invRootMat);

        solveTwoBoneLegIK(
          scratch.hipFLocal,
          scratch.ankFLocal,
          scratch.poleFront,
          0.40,
          0.39,
          rig.thighFront,
          rig.shinFront
        );
        solveTwoBoneLegIK(
          scratch.hipRLocal,
          scratch.ankRLocal,
          scratch.poleRear,
          0.40,
          0.39,
          rig.thighRear,
          rig.shinRear
        );
      }
    }

    // 100% DETERMINISTIC BULLET-TIME SNOW SPRAY ROOSTER-TAIL & HERO JUMP POWDER PLUME!
    const pts = sprayPointsRef.current;
    if (pts) {
      const posAttr = pts.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      if (!phys.visible || phys.seatedBench) {
        for (let i = 0; i < SPRAY_PARTICLES; i++) {
          arr[i * 3 + 1] = -500;
        }
      } else if (p < 0.095) {
        // Hero Mid-Air Stunt Frozen Powder Burst trailing off the summit kicker lip & board tail!
        scratch.rightEdgeVec.set(0, 0, 1).applyQuaternion(phys.boardQuat);
        scratch.underBoardVec.set(0, -1, 0).applyQuaternion(phys.boardQuat);

        for (let i = 0; i < SPRAY_PARTICLES; i++) {
          const i3 = i * 3;
          const uTrail = (i % HISTORY_SLICES) / HISTORY_SLICES;
          const flightT = 0.08 + uTrail * 0.72 + p * 2.2;

          scratch.sprayOrigin
            .copy(phys.worldPos)
            .addScaledVector(phys.forwardDir, spraySeeds.alongBoard[i] * 0.9 - uTrail * 1.8)
            .addScaledVector(scratch.underBoardVec, 0.14 + uTrail * 0.45);

          const vx =
            -phys.forwardDir.x * spraySeeds.backSpeed[i] * 1.4 +
            spraySeeds.jitterX[i] * 1.3;
          const vy = spraySeeds.upSpeed[i] * 0.55 - 1.2 * uTrail;
          const vz =
            -phys.forwardDir.z * spraySeeds.backSpeed[i] * 1.4 +
            spraySeeds.jitterZ[i] * 1.3 +
            uTrail * 2.1;

          const px = scratch.sprayOrigin.x + vx * flightT;
          const pz = scratch.sprayOrigin.z + vz * flightT;
          const py =
            scratch.sprayOrigin.y + vy * flightT - 0.5 * 6.8 * flightT * flightT;
          const floorY = getMountainHeight(px, pz) + 0.04;

          arr[i3] = px;
          arr[i3 + 1] = Math.max(floorY, py);
          arr[i3 + 2] = pz;
        }
      } else {
        // Continuous Scroll-History Ballistic Carving & Takeoff Rooster-Tail Arc!
        const historyWindow = 0.042;
        for (let s = 0; s < HISTORY_SLICES; s++) {
          const uAge = (s + 0.35) / HISTORY_SLICES;
          const pEmit = Math.max(0.0, p - uAge * historyWindow);
          const emitPhys = evaluateSnowboarderPhysics(pEmit);

          // Also emit crisp takeoff lip spray right as rider launches off the hut roof kicker (0.47..0.515)
          const roofTakeoffBurst =
            pEmit >= 0.468 && pEmit <= 0.512
              ? 1.0 - Math.abs(pEmit - 0.486) / 0.026
              : 0;
          const intensity = Math.max(emitPhys.sprayIntensity, roofTakeoffBurst * 0.92);

          scratch.rightEdgeVec.set(0, 0, 1).applyQuaternion(emitPhys.boardQuat);
          const flightT = uAge * 0.95; // ballistic seconds frozen at this scroll slice

          for (let k = 0; k < PARTICLES_PER_SLICE; k++) {
            const idx = s * PARTICLES_PER_SLICE + k;
            const i3 = idx * 3;

            // Proportionally thin active particles by carving intensity
            if (intensity < 0.06 || k / PARTICLES_PER_SLICE > intensity + 0.12) {
              arr[i3 + 1] = -500;
              continue;
            }

            const sideSign =
              emitPhys.spraySide === 0 ? spraySeeds.sideFlip[idx] : -emitPhys.spraySide;

            scratch.sprayOrigin
              .copy(emitPhys.worldPos)
              .addScaledVector(emitPhys.forwardDir, spraySeeds.alongBoard[idx])
              .addScaledVector(scratch.rightEdgeVec, sideSign * 0.16);

            const outSpd = spraySeeds.outSpeed[idx] * intensity;
            const upSpd = spraySeeds.upSpeed[idx] * intensity;
            const dragFactor = 1.0 / (1.0 + 0.85 * flightT);

            const vx =
              (scratch.rightEdgeVec.x * sideSign * outSpd -
                emitPhys.forwardDir.x * spraySeeds.backSpeed[idx] +
                spraySeeds.jitterX[idx]) *
              dragFactor;
            const vz =
              (scratch.rightEdgeVec.z * sideSign * outSpd -
                emitPhys.forwardDir.z * spraySeeds.backSpeed[idx] +
                spraySeeds.jitterZ[idx]) *
              dragFactor;

            const px = scratch.sprayOrigin.x + vx * flightT;
            const pz = scratch.sprayOrigin.z + vz * flightT;
            const py =
              scratch.sprayOrigin.y +
              0.05 +
              upSpd * flightT -
              0.5 * 9.2 * flightT * flightT;

            arr[i3] = px;
            arr[i3 + 1] = py;
            arr[i3 + 2] = pz;
          }
        }
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={rootRef}>
        <primitive object={rig.root} />
      </group>

      {/* Propped "PORTFOLIO" Snowboard beside Summit Lift Bench */}
      <group ref={proppedBoardRef} visible={false}>
        <primitive object={proppedBoard} />
      </group>

      {/* Deterministic Bullet-Time Snow Rooster-Tail & Mid-Air Powder Crystals */}
      <points ref={sprayPointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={SPRAY_PARTICLES}
            array={spraySeeds.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={pbr.softParticleTex}
          alphaMap={pbr.softParticleTex}
          color="#f8fbff"
          size={0.15}
          transparent
          opacity={0.82}
          alphaTest={0.01}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
}
