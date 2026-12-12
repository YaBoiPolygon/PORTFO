import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { lerp } from '../../engine/mountainMap';
import {
  evaluateSnowboarderPhysics,
  solveTwoBoneLegIK,
} from '../../engine/riderPhysicsIK';

useGLTF.preload('./models/snowboarder.glb');

interface ArticulatedSnowboarder3DProps {
  progressRef: React.MutableRefObject<number>;
}

const SPRAY_PARTICLES = 720;

export function ArticulatedSnowboarder3D({ progressRef }: ArticulatedSnowboarder3DProps) {
  const gltf = useGLTF('./models/snowboarder.glb');
  const rootRef = useRef<THREE.Group>(null);
  const sprayPointsRef = useRef<THREE.Points>(null);

  // Clone articulated hierarchy & cache every anatomical joint + IK socket!
  const rig = useMemo(() => {
    const root = gltf.scene.clone(true);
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
    };
  }, [gltf]);

  // Separate Propped Snowboard + Bindings clone for the Final Summit Lift Bench scene!
  const proppedBoard = useMemo(() => {
    const board = gltf.scene.getObjectByName('BoardRoot')!.clone(true);
    return board;
  }, [gltf]);

  // Dynamic GPU/CPU physical snow-spray rooster-tail buffer
  const sprayData = useMemo(() => {
    const positions = new Float32Array(SPRAY_PARTICLES * 3);
    const velocities = new Float32Array(SPRAY_PARTICLES * 3);
    const ages = new Float32Array(SPRAY_PARTICLES);
    for (let i = 0; i < SPRAY_PARTICLES; i++) {
      positions[i * 3 + 1] = -500;
      ages[i] = 99;
    }
    return { positions, velocities, ages, cursor: 0 };
  }, []);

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
      benchAnkF: new THREE.Vector3(0.18, 0.08, 0.42),
      benchAnkR: new THREE.Vector3(-0.18, 0.08, 0.40),
      benchPole: new THREE.Vector3(0, 0.45, 1).normalize(),
      sprayOrigin: new THREE.Vector3(),
      rightEdgeVec: new THREE.Vector3(),
    }),
    []
  );

  const proppedBoardRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const p = progressRef.current;
    const tSec = state.clock.elapsedTime;
    const dt = Math.min(0.04, delta);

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

      if (phys.seatedBench) {
        // SEATED ON WEATHERED WOODEN SUMMIT BENCH WAVING WARMLY (exact match to wall photo!)
        rig.boardRoot.visible = false;
        rig.pelvis.position.set(0, 0.54, 0.04);
        rig.pelvis.rotation.set(-0.08, 0, 0);

        rig.spine.rotation.set(0.06, 0, 0.03);
        rig.chest.rotation.set(0, 0.08, 0);
        rig.headPivot.rotation.set(0.04, -0.1 + Math.sin(tSec * 1.4) * 0.06, 0);

        // Waving Right/Rear Arm up warmly; Resting Front Arm on lap!
        rig.shoulderRear.rotation.set(-0.25, 0.15, -2.35 + Math.sin(tSec * 4.6) * 0.34);
        rig.elbowRear.rotation.set(0, 0, -0.55 + Math.sin(tSec * 4.6) * 0.22);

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

        // Position Propped Binding-Equipped Snowboard leaning against bench right beside him!
        if (proppedBoardRef.current) {
          proppedBoardRef.current.position.set(
            phys.worldPos.x + 0.68,
            phys.worldPos.y + 0.76,
            phys.worldPos.z - 0.12
          );
          proppedBoardRef.current.rotation.set(0.18, -0.35, 1.38);
        }
      } else {
        // ACTIVE SNOWBOARDING & AERIAL GRAB BIOMECHANICS!
        rig.boardRoot.visible = true;
        rig.boardRoot.rotation.set(0, 0, 0);

        // Pelvis compression & dynamic hip angulation into carving edge
        const pelvisHeight = lerp(0.75, 0.46, phys.crouch);
        const hipEdgeShiftZ = Math.sin(phys.edgeRoll) * 0.16 * (1 - phys.grabBlend);
        const forwardWeightShiftX = phys.grabBlend * -0.04 + Math.sin(tSec * 3.0) * 0.015;
        rig.pelvis.position.set(forwardWeightShiftX, pelvisHeight, hipEdgeShiftZ);

        // Open pelvis slightly toward nose (+X) for authentic snowboard riding posture
        rig.pelvis.rotation.set(
          phys.edgeRoll * 0.18,
          -0.28 * (1 - phys.grabBlend * 0.5),
          0
        );

        // Spine & Chest Counter-Balance + Forward Fold During Mid-Air Board Grab!
        const grabFold = phys.grabBlend * 0.62;
        const carveAngulation = -phys.edgeRoll * 0.25 * (1 - phys.grabBlend);
        rig.spine.rotation.set(grabFold * 0.55 + carveAngulation, -0.15, 0);
        rig.chest.rotation.set(grabFold * 0.55, -0.22 * (1 - phys.grabBlend), -phys.grabBlend * 0.12);

        // Head always spots the downhill landing / turn apex!
        rig.headPivot.rotation.set(
          -grabFold * 0.65,
          -0.85 + phys.grabBlend * 0.25,
          phys.edgeRoll * 0.12
        );

        // Articulated 2-Segment Arms:
        // grabBlend=1 -> Rear Mitten reaches straight down between knees to grip toe-side steel edge;
        // Front Arm extends high & back in textbook Method/Indy counter-balance!
        const g = phys.grabBlend;
        const carveWave = Math.sin(tSec * 3.6) * 0.08 * (1 - g);

        rig.shoulderRear.rotation.set(
          lerp(-0.22, -0.82, g),
          lerp(0.15, -0.18, g),
          lerp(-0.78 - phys.edgeRoll * 0.35 + carveWave, -0.12, g)
        );
        rig.elbowRear.rotation.set(
          lerp(-0.35, -0.62, g),
          0,
          lerp(-0.25, 0.15, g)
        );

        rig.shoulderFront.rotation.set(
          lerp(0.18, -0.35, g),
          lerp(-0.25, 0.35, g),
          lerp(0.88 - phys.edgeRoll * 0.28 - carveWave, 1.95, g)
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

    // Update Physical Carving Snow Kick-Up Spray Particles
    const pts = sprayPointsRef.current;
    if (pts) {
      const posAttr = pts.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      // Spawn fresh snow spray crystals off the active carving edge!
      if (phys.visible && !phys.seatedBench && phys.sprayIntensity > 0.05) {
        const spawnCount = Math.ceil(phys.sprayIntensity * 16);
        scratch.rightEdgeVec.set(0, 0, 1).applyQuaternion(phys.boardQuat);

        for (let s = 0; s < spawnCount; s++) {
          const idx = sprayData.cursor;
          sprayData.cursor = (sprayData.cursor + 1) % SPRAY_PARTICLES;
          const i3 = idx * 3;

          const alongBoard = (Math.random() - 0.65) * 1.25; // biased toward rear carving edge & tail!
          const sideSign =
            phys.spraySide === 0 ? (Math.random() > 0.5 ? 1 : -1) : -phys.spraySide;

          scratch.sprayOrigin
            .copy(phys.worldPos)
            .addScaledVector(phys.forwardDir, alongBoard)
            .addScaledVector(scratch.rightEdgeVec, sideSign * 0.16);

          arr[i3] = scratch.sprayOrigin.x + (Math.random() - 0.5) * 0.14;
          arr[i3 + 1] = scratch.sprayOrigin.y + 0.05 + Math.random() * 0.08;
          arr[i3 + 2] = scratch.sprayOrigin.z + (Math.random() - 0.5) * 0.14;

          const outSpeed = (1.8 + Math.random() * 3.4) * phys.sprayIntensity;
          const upSpeed = (1.6 + Math.random() * 2.8) * phys.sprayIntensity;

          sprayData.velocities[i3] =
            scratch.rightEdgeVec.x * sideSign * outSpeed -
            phys.forwardDir.x * (0.9 + Math.random()) +
            (Math.random() - 0.5) * 0.9;
          sprayData.velocities[i3 + 1] = upSpeed;
          sprayData.velocities[i3 + 2] =
            scratch.rightEdgeVec.z * sideSign * outSpeed -
            phys.forwardDir.z * (0.9 + Math.random()) +
            (Math.random() - 0.5) * 0.9;

          sprayData.ages[idx] = 0;
        }
      }

      // Integrate ballistic gravity + air drag on active snow spray particles
      for (let i = 0; i < SPRAY_PARTICLES; i++) {
        if (sprayData.ages[i] > 1.35) continue;
        sprayData.ages[i] += dt;
        const i3 = i * 3;
        if (sprayData.ages[i] > 1.35) {
          arr[i3 + 1] = -500;
          continue;
        }
        sprayData.velocities[i3] *= 1 - 1.4 * dt;
        sprayData.velocities[i3 + 1] -= 9.4 * dt; // true gravity!
        sprayData.velocities[i3 + 2] *= 1 - 1.4 * dt;

        arr[i3] += sprayData.velocities[i3] * dt;
        arr[i3 + 1] += sprayData.velocities[i3 + 1] * dt;
        arr[i3 + 2] += sprayData.velocities[i3 + 2] * dt;
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={rootRef}>
        <primitive object={rig.root} />
      </group>

      {/* Propped Snowboard beside Summit Lift Bench */}
      <group ref={proppedBoardRef} visible={false}>
        <primitive object={proppedBoard} />
      </group>

      {/* Physical Snow Rooster-Tail Spray Emitter */}
      <points ref={sprayPointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={SPRAY_PARTICLES}
            array={sprayData.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#ffffff"
          size={0.135}
          transparent
          opacity={0.86}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
}
