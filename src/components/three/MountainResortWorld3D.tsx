import {
  ContactShadows,
  Environment,
  Lightformer,
  Sky,
  useGLTF,
  useTexture,
} from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { evaluateDroneCamera } from '../../engine/cameraSpline';
import {
  CHALET_ANCHOR,
  clamp,
  fbm2,
  getLeftPisteX,
  getLiftPointAt,
  getMainPisteX,
  getMountainHeight,
  getTerrainNormal,
  lerp,
  LIFT_TOWER_FRACTIONS,
  SUMMIT_LIFT_ANCHOR,
} from '../../engine/mountainMap';
import { createAlpinePbrMaterials } from '../../engine/pbrTextures';
import { ArticulatedSnowboarder3D } from './ArticulatedSnowboarder3D';
import { FallingIceBlocks3D, IceBlockKeyframeSpec } from './FallingIceBlocks3D';
import { IceMonument3D } from './IceMonument3D';
import { SnowAndEmbers3D } from './SnowAndEmbers3D';

useGLTF.preload('./models/chalet.glb');
useGLTF.preload('./models/alpine_props.glb');
useTexture.preload('./textures/summit-lift-photo.jpg');

export type WorldInfoModalType = 'bio' | 'stem' | 'ventures' | null;

interface MountainResortWorld3DProps {
  progressRef: React.MutableRefObject<number>;
  orbitRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollPhase: number;
  onPortalFlashChange: (flash: number) => void;
  onOpenInfoModal: (modal: WorldInfoModalType) => void;
  onOpenWorkshop: () => void;
}

const CHAIR_COUNT = 14;

export function MountainResortWorld3D({
  progressRef,
  orbitRef,
  scrollPhase,
  onPortalFlashChange,
  onOpenInfoModal,
  onOpenWorkshop,
}: MountainResortWorld3DProps) {
  const { camera, size } = useThree();

  const chaletGltf = useGLTF('./models/chalet.glb');
  const propsGltf = useGLTF('./models/alpine_props.glb');
  const wallPhotoTex = useTexture('./textures/summit-lift-photo.jpg');

  useMemo(() => {
    wallPhotoTex.colorSpace = THREE.SRGBColorSpace;
    wallPhotoTex.anisotropy = 8;
  }, [wallPhotoTex]);

  const pbr = useMemo(() => createAlpinePbrMaterials(), []);

  // 1. High-Definition Resort Terrain Geometry (220x230 grid so every hill, mogul & S-turn snow berm casts crisp grazing 3D shadows!)
  const { mainTerrainGeo, distantRingsGeo } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(210, 220, 220, 230);
    geo.rotateX(-Math.PI / 2);
    geo.translate(6, 0, -8);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      let vy = getMountainHeight(vx, vz);

      // Clean interior floor pocket inside the 4-sided hut footprint so zero snow ever pokes through cabin baseboards
      if (vx > 1.25 && vx < 8.95 && vz < -12.35 && vz > -23.65) {
        vy = CHALET_ANCHOR.groundFloorY - 0.35;
      }
      pos.setY(i, vy);

      const n = getTerrainNormal(vx, vz);
      const dMain = Math.abs(vx - getMainPisteX(vz));
      const dLeft = Math.abs(vx - getLeftPisteX(vz));
      const onPiste = Math.min(dMain, dLeft) < 3.5;

      if (n.y < 0.75 && !onPiste) {
        // Steep craggy alpine granite rock outcrops
        const rockBlend = clamp((0.75 - n.y) * 3.6, 0, 1);
        colors[i * 3] = lerp(0.92, 0.32, rockBlend);
        colors[i * 3 + 1] = lerp(0.95, 0.35, rockBlend);
        colors[i * 3 + 2] = lerp(0.99, 0.41, rockBlend);
      } else if (onPiste) {
        // Subtle twin snowboard carve tracks & cool alpine ambient occlusion in troughs
        const trackShade = Math.abs(dMain - 0.65) < 0.24 ? 0.91 : 0.97;
        colors[i * 3] = 0.95 * trackShade;
        colors[i * 3 + 1] = 0.97 * trackShade;
        colors[i * 3 + 2] = 1.0 * trackShade;
      } else {
        // Subtle cool-blue valley/trough shading enhancing mogul & ridge bump definition!
        const crestFactor = clamp((n.x * 0.65 + n.y * 0.55) * 0.5 + 0.5, 0, 1);
        colors[i * 3] = lerp(0.79, 0.96, crestFactor);
        colors[i * 3 + 1] = lerp(0.86, 0.98, crestFactor);
        colors[i * 3 + 2] = lerp(0.96, 1.0, crestFactor);
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Distant Multi-Ring Misty Alpine Mountain Ranges (360-degree foggy infinite horizon!)
    const ringGeo = new THREE.PlaneGeometry(960, 960, 115, 115);
    ringGeo.rotateX(-Math.PI / 2);
    const dPos = ringGeo.attributes.position as THREE.BufferAttribute;
    const dCols = new Float32Array(dPos.count * 3);
    for (let i = 0; i < dPos.count; i++) {
      const dx = dPos.getX(i);
      const dz = dPos.getZ(i);
      const r = Math.hypot(dx - 6, dz + 8);
      if (r < 104) {
        dPos.setY(i, -28);
        dCols[i * 3] = 0.84;
        dCols[i * 3 + 1] = 0.89;
        dCols[i * 3 + 2] = 0.96;
      } else {
        const ridge = fbm2(dx * 0.011 + 4.2, dz * 0.011 + 8.7, 5);
        const sharp = Math.pow(Math.abs(ridge), 1.42) * 98 * clamp((r - 101) / 92, 0, 1);
        const valleyDip = -14 + sharp;
        dPos.setY(i, valleyDip);

        const snowLine = clamp((valleyDip - 8) / 36, 0.15, 1);
        dCols[i * 3] = lerp(0.3, 0.95, snowLine);
        dCols[i * 3 + 1] = lerp(0.35, 0.97, snowLine);
        dCols[i * 3 + 2] = lerp(0.44, 1.0, snowLine);
      }
    }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(dCols, 3));
    ringGeo.computeVertexNormals();

    return { mainTerrainGeo: geo, distantRingsGeo: ringGeo };
  }, []);

  const terrainMat = useMemo(() => {
    const m = pbr.pisteMat.clone();
    m.vertexColors = true;
    return m;
  }, [pbr]);

  const distantRangeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.03,
      }),
    []
  );

  // 2. Bind Rich PBR Wood, Oak Plank, Stone Masonry, Roof Snow & Matte Stickmen Across ALL Chalet Meshes!
  const chaletObj = useMemo(() => {
    const clone = chaletGltf.scene.clone(true);
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const matName = (node.material as THREE.Material | undefined)?.name ?? '';
      if (matName === 'PBR_STONE') {
        node.material = pbr.stoneMasonryMat;
      } else if (matName === 'PBR_DARK_TIMBER') {
        node.material = pbr.timberLogMat;
      } else if (matName === 'PBR_WARM_TIMBER') {
        node.material = pbr.warmTimberMat;
      } else if (matName === 'PBR_OAK_FLOOR') {
        node.material = pbr.oakPlankMat;
      } else if (matName === 'PBR_SNOW') {
        node.material = pbr.snowMat;
      } else if (matName === 'PBR_MATTE_STICKMAN') {
        node.material = pbr.matteCharcoalStickmanMat;
      }
      node.castShadow = true;
      node.receiveShadow = true;
    });
    return clone;
  }, [chaletGltf, pbr]);

  // 3. Generate 215+ Realistic Snow-Laden Spruce Trees, Cliff Boulders, Piste Poles & Ski Lift Assembly!
  const {
    spruceTrees,
    cliffBoulders,
    pistePoles,
    liftStations,
    liftTowers,
    haulCablesGeo,
    chairPrototypes,
    summitBenchObj,
  } = useMemo(() => {
    const applyPropsPbr = (obj: THREE.Object3D) => {
      obj.traverse((n) => {
        if (!(n instanceof THREE.Mesh)) return;
        const mName = (n.material as THREE.Material | undefined)?.name ?? '';
        if (mName === 'PBR_WEATHERED_WOOD') {
          n.material = pbr.weatheredWoodMat;
        } else if (mName === 'PBR_SNOW') {
          n.material = pbr.snowMat;
        }
        n.castShadow = true;
        n.receiveShadow = true;
      });
      return obj;
    };

    const spruceProto = applyPropsPbr(propsGltf.scene.getObjectByName('RealisticSpruce')!.clone(true));
    const towerProto = propsGltf.scene.getObjectByName('LiftTower')!;
    const chairProto = propsGltf.scene.getObjectByName('LiftChair')!;
    const stationProto = propsGltf.scene.getObjectByName('LiftStation')!;
    const benchProto = propsGltf.scene.getObjectByName('SummitBench')!;

    const trees: { obj: THREE.Object3D; pos: [number, number, number]; scale: number; rotY: number }[] = [];
    for (let i = 0; i < 440 && trees.length < 215; i++) {
      const s1 = Math.sin(i * 78.233) * 43758.5453;
      const s2 = Math.sin(i * 19.913 + 3.1) * 29381.137;
      const rx = ((s1 - Math.floor(s1)) - 0.46) * 144;
      const rz = ((s2 - Math.floor(s2)) - 0.52) * 166;

      // Exclude groomed pistes & giant ice block landing zones
      if (Math.abs(rx - getMainPisteX(rz)) < 6.4) continue;
      if (Math.abs(rx - getLeftPisteX(rz)) < 4.8) continue;

      // Wide 360° clearing around the 4-sided Ski Hut so the full building circle is 100% unobstructed!
      if (rx > -11.5 && rx < 18.5 && rz < -1.5 && rz > -36.5) continue;

      // Exclude summit jump, Pol TG monument clearing & Top Ski-Lift Bench Sunset clearing
      if (Math.hypot(rx + 9.2, rz - 64) < 12.5) continue;
      if (Math.hypot(rx - (SUMMIT_LIFT_ANCHOR.topX + 3.8), rz - (SUMMIT_LIFT_ANCHOR.topZ + 2.4)) < 9.5) continue;

      // Exclude ski lift corridor
      const liftU = clamp((SUMMIT_LIFT_ANCHOR.topZ - rz) / (SUMMIT_LIFT_ANCHOR.topZ - SUMMIT_LIFT_ANCHOR.botZ), 0, 1);
      const liftX = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, liftU);
      if (Math.abs(rx - liftX) < 5.0) continue;

      const norm = getTerrainNormal(rx, rz);
      if (norm.y < 0.72) continue;

      const ry = getMountainHeight(rx, rz);
      const sc = 0.74 + ((i * 29) % 58) / 100;
      trees.push({
        obj: spruceProto.clone(true),
        pos: [rx, ry - 0.18, rz],
        scale: sc,
        rotY: (i * 1.7) % (Math.PI * 2),
      });
    }

    // Craggy Granite Cliff Boulders flanking outer slopes & summit ridges (never blocking Pol TG or hut orbit!)
    const boulderSpecs = [
      { x: -12.5, z: -12.5, sx: 2.4, sy: 1.8, sz: 2.1 },
      { x: -11.5, z: -26.8, sx: 2.3, sy: 1.7, sz: 2.0 },
      { x: -16.5, z: 68.5, sx: 4.5, sy: 3.5, sz: 3.8 },
      { x: 12.8, z: 76.0, sx: 3.8, sy: 3.0, sz: 3.2 },
      { x: -13.5, z: 24.0, sx: 3.0, sy: 2.1, sz: 2.6 },
      { x: 13.8, z: 8.5, sx: 2.7, sy: 1.9, sz: 2.4 },
    ];
    const boulders = boulderSpecs.map((b) => ({
      pos: [b.x, getMountainHeight(b.x, b.z) + b.sy * 0.2, b.z] as [number, number, number],
      scale: [b.sx, b.sy, b.sz] as [number, number, number],
    }));

    // Orange Piste Edge Marker Poles along Main Run
    const poles: [number, number, number][] = [];
    for (let pz = 50; pz >= -64; pz -= 14) {
      if (pz < -2 && pz > -36) continue;
      const px = getMainPisteX(pz) - 4.8;
      poles.push([px, getMountainHeight(px, pz), pz]);
    }

    const liftYaw = Math.atan2(
      SUMMIT_LIFT_ANCHOR.botX - SUMMIT_LIFT_ANCHOR.topX,
      SUMMIT_LIFT_ANCHOR.botZ - SUMMIT_LIFT_ANCHOR.topZ
    );

    const topStY = getMountainHeight(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.topZ);
    const botStY = getMountainHeight(SUMMIT_LIFT_ANCHOR.botX, SUMMIT_LIFT_ANCHOR.botZ);
    const stations = [
      {
        obj: applyPropsPbr(stationProto.clone(true)),
        pos: [SUMMIT_LIFT_ANCHOR.topX, topStY - 0.1, SUMMIT_LIFT_ANCHOR.topZ] as [number, number, number],
        rotY: liftYaw,
      },
      {
        obj: applyPropsPbr(stationProto.clone(true)),
        pos: [SUMMIT_LIFT_ANCHOR.botX, botStY - 0.1, SUMMIT_LIFT_ANCHOR.botZ] as [number, number, number],
        rotY: liftYaw + Math.PI,
      },
    ];

    const towers = LIFT_TOWER_FRACTIONS.slice(1, -1).map((u) => {
      const tx = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, u);
      const tz = lerp(SUMMIT_LIFT_ANCHOR.topZ, SUMMIT_LIFT_ANCHOR.botZ, u);
      const ty = getMountainHeight(tx, tz);
      return {
        obj: towerProto.clone(true),
        pos: [tx, ty - 0.2, tz] as [number, number, number],
        rotY: liftYaw,
      };
    });

    const cables: THREE.TubeGeometry[] = [-1.25, 1.25].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 48; k++) {
        pts.push(getLiftPointAt(k / 48, side));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.035, 6, false);
    });

    const chairs = Array.from({ length: CHAIR_COUNT }, () => chairProto.clone(true));

    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.8;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.4;
    const benchY = getMountainHeight(benchX, benchZ);
    const bench = {
      obj: applyPropsPbr(benchProto.clone(true)),
      pos: [benchX, benchY - 0.03, benchZ] as [number, number, number],
    };

    return {
      spruceTrees: trees,
      cliffBoulders: boulders,
      pistePoles: poles,
      liftStations: stations,
      liftTowers: towers,
      haulCablesGeo: cables,
      chairPrototypes: chairs,
      summitBenchObj: bench,
    };
  }, [propsGltf, pbr]);

  useEffect(() => {
    return () => {
      mainTerrainGeo.dispose();
      distantRingsGeo.dispose();
      haulCablesGeo.forEach((g) => g.dispose());
      terrainMat.dispose();
      distantRangeMat.dispose();
      pbr.dispose();
    };
  }, [mainTerrainGeo, distantRingsGeo, haulCablesGeo, terrainMat, distantRangeMat, pbr]);

  const fogRef = useRef<THREE.FogExp2>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hearthLightRef = useRef<THREE.PointLight>(null);
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const cocoaSteamRef = useRef<THREE.Group>(null);
  const chimneySmokeRef = useRef<THREE.Group>(null);
  const chairRefs = useRef<(THREE.Group | null)[]>([]);
  const lastFlashRef = useRef(0);
  const smoothOrbitRef = useRef({ x: 0, y: 0 });

  const camUpVec = useMemo(() => new THREE.Vector3(), []);
  const dayFogCol = useMemo(() => new THREE.Color('#ccdeee'), []);
  const cabinFogCol = useMemo(() => new THREE.Color('#22130a'), []);
  const sunsetFogCol = useMemo(() => new THREE.Color('#f2be9b'), []);

  useFrame(() => {
    const p = progressRef.current;
    // Smooth pointer/drag orbit gently while locking scroll timeline `p` 1:1 to pure Bullet-Time!
    smoothOrbitRef.current.x = lerp(smoothOrbitRef.current.x, orbitRef.current.x, 0.16);
    smoothOrbitRef.current.y = lerp(smoothOrbitRef.current.y, orbitRef.current.y, 0.16);
    const ox = smoothOrbitRef.current.x;
    const oy = smoothOrbitRef.current.y;

    const virtualTime = p * 54.0;
    const isNarrow = size.width < 680;

    // 1. Evaluate Exact Bullet-Time Drone Camera Keyframe Position & LookAt!
    const drone = evaluateDroneCamera(p, ox, oy, isNarrow);
    camera.position.copy(drone.pos);

    camUpVec.set(Math.sin(drone.roll), Math.cos(drone.roll), 0).normalize();
    camera.up.copy(camUpVec);
    camera.lookAt(drone.lookAt);

    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - drone.fov) > 0.02) {
      camera.fov = drone.fov;
      camera.updateProjectionMatrix();
    }

    if (Math.abs(drone.photoPortalFade - lastFlashRef.current) > 0.012) {
      lastFlashRef.current = drone.photoPortalFade;
      onPortalFlashChange(drone.photoPortalFade);
    }

    // 2. Volumetric Distance Fog & Grazing Golden Alpine Sunlight
    if (fogRef.current) {
      if (drone.insideLodge > 0.5) {
        fogRef.current.color.copy(cabinFogCol);
        fogRef.current.density = 0.0075;
      } else if (drone.sunsetMode > 0.5) {
        fogRef.current.color.copy(sunsetFogCol);
        fogRef.current.density = 0.0062;
      } else {
        fogRef.current.color.copy(dayFogCol);
        fogRef.current.density = 0.0064;
      }
    }

    if (sunLightRef.current) {
      if (drone.sunsetMode > 0.5) {
        sunLightRef.current.color.set('#ffaa66');
        sunLightRef.current.intensity = 2.95;
      } else {
        sunLightRef.current.color.set('#ffeed6');
        sunLightRef.current.intensity = 2.85;
      }
    }

    // 3. Bullet-Time Scrubbed Chairlift Carriers (freeze completely still when scroll pauses!)
    for (let i = 0; i < CHAIR_COUNT; i++) {
      const cGroup = chairRefs.current[i];
      if (!cGroup) continue;
      const goingDown = i % 2 === 0;
      const side = goingDown ? 1.25 : -1.25;
      const uRaw = ((i / CHAIR_COUNT) + virtualTime * 0.016 * (goingDown ? 1 : -1) + 10) % 1;
      const pt = getLiftPointAt(uRaw, side);
      cGroup.position.copy(pt);
      cGroup.rotation.z = Math.sin(virtualTime * 1.4 + i) * 0.035;
    }

    // 4. Bullet-Time Scrubbed Hearth Fire inside Cabin
    if (hearthLightRef.current) {
      hearthLightRef.current.intensity =
        24 + Math.sin(virtualTime * 9.5) * 3.2 + Math.cos(virtualTime * 15.0) * 1.8;
    }
    if (flameOuterRef.current && flameInnerRef.current) {
      flameOuterRef.current.scale.set(
        1 + Math.sin(virtualTime * 8) * 0.11,
        1 + Math.cos(virtualTime * 11) * 0.16,
        1 + Math.sin(virtualTime * 7) * 0.1
      );
      flameInnerRef.current.scale.set(
        1 + Math.cos(virtualTime * 10) * 0.13,
        1 + Math.sin(virtualTime * 13) * 0.18,
        1
      );
    }

    // 5. Bullet-Time Scrubbed Curling Steam Over Hero Coffee/Cocoa Cup (`HeroCocoaMug`)!
    if (cocoaSteamRef.current) {
      cocoaSteamRef.current.children.forEach((puff, idx) => {
        const cycle = (virtualTime * 0.32 + idx * 0.125) % 1;
        puff.position.y = 0.06 + cycle * 0.78;
        puff.position.x = Math.sin(cycle * Math.PI * 2.4 + idx) * 0.065;
        puff.position.z = Math.cos(cycle * Math.PI * 2.4 + idx) * 0.065;
        const sc = 0.18 + cycle * 0.34;
        puff.scale.setScalar(sc);
        const mat = (puff as THREE.Sprite).material as THREE.SpriteMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.56;
      });
    }

    // 6. Bullet-Time Scrubbed Woodsmoke Rising From Hut Roof Stone Chimney!
    if (chimneySmokeRef.current) {
      chimneySmokeRef.current.children.forEach((puff, idx) => {
        const cycle = (virtualTime * 0.22 + idx * 0.2) % 1;
        puff.position.y = cycle * 4.0;
        puff.position.x = cycle * 1.15 + Math.sin(cycle * 5 + idx) * 0.22;
        const sc = 0.32 + cycle * 1.05;
        puff.scale.setScalar(sc);
        const mat = (puff as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.36;
      });
    }
  });

  const handleIceBlockClick = (action: IceBlockKeyframeSpec['actionType']) => {
    if (action === 'projects') {
      onOpenWorkshop();
    } else {
      onOpenInfoModal(action);
    }
  };

  return (
    <>
      {/* Physical Rayleigh/Mie Golden-Alpine Sky Dome + Volumetric Exponential Distance Fog */}
      <Sky
        distance={4500}
        sunPosition={scrollPhase >= 0.9 ? [65, 9, -45] : [82, 19, 14]}
        turbidity={scrollPhase >= 0.9 ? 9.5 : 6.4}
        rayleigh={scrollPhase >= 0.9 ? 2.6 : 1.55}
        mieCoefficient={0.01}
        mieDirectionalG={0.86}
      />
      <fogExp2 ref={fogRef} attach="fog" args={['#ccdeee', 0.0064]} />

      {/* Offline-Safe Studio Reflection Probe (balanced so matte stickmen stay velvety matte while goggles & ice sparkle!) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="circle"
          intensity={2.2}
          color="#fff1d6"
          scale={18}
          position={[45, 18, 10]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#bae6fd"
          scale={[38, 18, 1]}
          position={[-22, 28, 20]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={1.8}
          color="#fb923c"
          scale={7}
          position={[5, 11, -13]}
        />
      </Environment>

      {/* Deep Cobalt-Blue Sky Shadows + Low-Angle Grazing Golden Sun + Alpine Snow-Bounce Fill Light! */}
      <hemisphereLight args={['#8ec5fc', '#1e3a5f', 0.46]} />
      <directionalLight position={[-36, 14, -44]} intensity={0.85} color="#dbeafe" />
      <directionalLight
        ref={sunLightRef}
        position={[82, 21, 14]}
        intensity={2.85}
        color="#ffeed6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-58}
        shadow-camera-right={58}
        shadow-camera-top={58}
        shadow-camera-bottom={-58}
        shadow-camera-near={5}
        shadow-camera-far={200}
        shadow-bias={-0.00035}
      />

      {/* 1. High-Resolution Sculpted Snow & Rock Mountain Terrain + Infinite Misty Ranges */}
      <mesh geometry={mainTerrainGeo} material={terrainMat} castShadow receiveShadow />
      <mesh geometry={distantRingsGeo} material={distantRangeMat} />

      {/* 2. Monumental Summit Refractive 3D Ice-Crystal Letters: "Pol TG" */}
      <IceMonument3D iceMaterial={pbr.iceCrystalMat} snowMaterial={pbr.snowMat} />

      {/* 3. Giant Tumbling 3D Glacial Ice Monoliths with Chiseled 3D Text & Frozen Bullet-Time Shards! */}
      <FallingIceBlocks3D
        progressRef={progressRef}
        iceMaterial={pbr.iceCrystalMat}
        snowMaterial={pbr.snowMat}
        onClickIceBlock={handleIceBlockClick}
      />

      {/* 4. Craggy Alpine Granite Cliff Boulders */}
      {cliffBoulders.map((b, idx) => (
        <mesh
          key={idx}
          position={b.pos}
          scale={b.scale}
          rotation={[idx * 0.4, idx * 1.1, 0.2]}
          material={pbr.graniteRockMat}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* 5. Orange Groomed Piste Boundary Marker Poles */}
      {pistePoles.map((pt, idx) => (
        <mesh key={idx} position={[pt[0], pt[1] + 0.75, pt[2]]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 1.5, 6]} />
          <meshStandardMaterial color="#f97316" roughness={0.4} />
        </mesh>
      ))}

      {/* 6. 215+ Multi-Whorl Snow-Laden Alpine Spruce Trees */}
      {spruceTrees.map((tr, idx) => (
        <primitive
          key={idx}
          object={tr.obj}
          position={tr.pos}
          scale={tr.scale}
          rotation={[0, tr.rotY, 0]}
        />
      ))}

      {/* 7. Working Right-Ridge Ski Chairlift (Stations, Pylons, Cables & 14 Bullet-Time Scrubbed Chairs!) */}
      {liftStations.map((st, idx) => (
        <primitive key={idx} object={st.obj} position={st.pos} rotation={[0, st.rotY, 0]} />
      ))}
      {liftTowers.map((tw, idx) => (
        <primitive key={idx} object={tw.obj} position={tw.pos} rotation={[0, tw.rotY, 0]} />
      ))}
      {haulCablesGeo.map((cGeo, idx) => (
        <mesh key={idx} geometry={cGeo}>
          <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.35} />
        </mesh>
      ))}
      {chairPrototypes.map((chObj, idx) => (
        <group
          key={idx}
          ref={(el) => {
            chairRefs.current[idx] = el;
          }}
        >
          <primitive object={chObj} />
        </group>
      ))}

      {/* 8. Weathered Wooden Summit Bench at Top Ski-Lift Station (for Live Final Sunset Scene!) */}
      <primitive
        object={summitBenchObj.obj}
        position={summitBenchObj.pos}
        rotation={[0, -0.35, 0]}
      />
      <ContactShadows
        position={[summitBenchObj.pos[0], summitBenchObj.pos[1] + 0.04, summitBenchObj.pos[2]]}
        opacity={0.45}
        scale={7}
        blur={2.0}
        far={3}
        frames={1}
      />

      {/* 9. Standalone 360°-Viewable 4-Sided Alpine Log & Stone Ski Hut + Cozy Interior + Real Framed Painting! */}
      <group position={[CHALET_ANCHOR.cx, 0, CHALET_ANCHOR.cz]}>
        <primitive object={chaletObj} />

        {/* Exterior Warm Window Spill Light Illuminating Balcony & Courtyard Snow */}
        <pointLight
          position={[-4.6, 10.4, 0]}
          color="#ffb347"
          intensity={14}
          distance={16}
          decay={1.7}
        />

        {/* Interior Warm Edison Ambient Chandelier Light */}
        <pointLight
          position={[-0.5, 11.8, 0]}
          color="#ffd28a"
          intensity={16}
          distance={15}
          decay={1.5}
        />

        {/* Roaring Stone Hearth Fire Light & Multi-Layer Flames (angled +0.42 rad facing open window!) */}
        <pointLight
          ref={hearthLightRef}
          position={[0.85, 9.6, 3.15]}
          color="#ff7b1c"
          intensity={24}
          distance={16}
          decay={1.6}
        />
        <group position={[1.14, 9.28, 3.59]} rotation={[0, 0.42, 0]}>
          <mesh ref={flameOuterRef}>
            <coneGeometry args={[0.38, 0.86, 12]} />
            <meshBasicMaterial color="#f97316" transparent opacity={0.86} />
          </mesh>
          <mesh ref={flameInnerRef} position={[0, -0.05, -0.04]}>
            <coneGeometry args={[0.22, 0.62, 10]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>

        {/* Bullet-Time Scrubbed Curling Steam Sprites Rising Over Hero Oak Table & Coffee/Cocoa Mug! */}
        <group ref={cocoaSteamRef} position={[-0.03, 9.84, 0]}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <sprite key={idx}>
              <spriteMaterial
                map={pbr.softParticleTex}
                color="#fffdf8"
                transparent
                opacity={0.48}
                depthWrite={false}
              />
            </sprite>
          ))}
        </group>

        {/* Bullet-Time Scrubbed Woodsmoke Rising Directly Out of Roof Stone Chimney (`[1.55, 17.4, 3.8]`)! */}
        <group ref={chimneySmokeRef} position={[1.55, 17.42, 3.8]}>
          {[0, 1, 2, 3, 4].map((idx) => (
            <mesh key={idx}>
              <dodecahedronGeometry args={[0.42, 1]} />
              <meshStandardMaterial
                color="#f1f5f9"
                roughness={0.95}
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>

        {/* REAL FRAMED PAINTING/PHOTOGRAPH ON EAST WALL (`./textures/summit-lift-photo.jpg`) + Museum Glass + Brass Sconce Light! */}
        <group position={[2.88, 10.15, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <planeGeometry args={[2.88, 1.62]} />
            <meshStandardMaterial map={wallPhotoTex} roughness={0.26} metalness={0.04} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <planeGeometry args={[2.88, 1.62]} />
            <meshPhysicalMaterial
              color="#ffffff"
              transparent
              opacity={0.06}
              roughness={0.05}
              clearcoat={1.0}
            />
          </mesh>
          <pointLight position={[0, 0.95, 0.65]} color="#ffe4b5" intensity={7.5} distance={4.8} />
        </group>

        {/* Direct 3D Raycast Hitbox on South Workshop Drafting Desk & Blueprint Plaques -> Opens 12-Builds Archive! */}
        <mesh
          position={[-0.4, 10.2, -4.45]}
          onClick={(e) => {
            e.stopPropagation();
            onOpenWorkshop();
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <boxGeometry args={[2.9, 2.5, 1.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Direct 3D Raycast Hitbox on Center Hero Coffee/Cocoa Table & Mug -> Opens 4 Ventures Inspector! */}
        <mesh
          position={[-0.12, 9.65, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onOpenInfoModal('ventures');
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <boxGeometry args={[1.65, 1.15, 1.25]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* 10. Matte-Velvet 2-Bone IK Snowboarder + "PORTFOLIO" Base + Bullet-Time Frozen Snow Spray! */}
      <ArticulatedSnowboarder3D progressRef={progressRef} pbr={pbr} />

      {/* 11. Bullet-Time Frozen Snow Crystals Outside & Floating Hearth Embers Inside */}
      <SnowAndEmbers3D progressRef={progressRef} spriteTex={pbr.softParticleTex} />
    </>
  );
}
