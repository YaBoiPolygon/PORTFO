import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  Sky,
  useGLTF,
  useTexture,
} from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TRAIL_MILESTONES, VENTURES } from '../../data/portfolio';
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
import { IceMonument3D } from './IceMonument3D';
import { SnowAndEmbers3D } from './SnowAndEmbers3D';

useGLTF.preload('./models/chalet.glb');
useGLTF.preload('./models/alpine_props.glb');
useTexture.preload('./textures/summit-lift-photo.jpg');

interface MountainResortWorld3DProps {
  progressRef: React.MutableRefObject<number>;
  orbitRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollPhase: number;
  onPortalFlashChange: (flash: number) => void;
  onSelectMilestone: (id: string) => void;
  onSelectVenture: (id: string) => void;
  onOpenWorkshop: () => void;
}

const CHAIR_COUNT = 14;

export function MountainResortWorld3D({
  progressRef,
  orbitRef,
  scrollPhase,
  onPortalFlashChange,
  onSelectMilestone,
  onSelectVenture,
  onOpenWorkshop,
}: MountainResortWorld3DProps) {
  const { camera, scene, size } = useThree();

  const chaletGltf = useGLTF('./models/chalet.glb');
  const propsGltf = useGLTF('./models/alpine_props.glb');
  const wallPhotoTex = useTexture('./textures/summit-lift-photo.jpg');

  useMemo(() => {
    wallPhotoTex.colorSpace = THREE.SRGBColorSpace;
    wallPhotoTex.anisotropy = 8;
  }, [wallPhotoTex]);

  const pbr = useMemo(() => createAlpinePbrMaterials(), []);

  // 1. Main Resort Terrain Geometry (220m x 220m, recessed inside chalet interior so 2nd-story window & lounge stay 100% clear!)
  const { mainTerrainGeo, roofSnowCapGeo, distantRingsGeo } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(210, 220, 165, 175);
    geo.rotateX(-Math.PI / 2);
    geo.translate(6, 0, -8);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      let vy = getMountainHeight(vx, vz);

      // Carve hollow pocket strictly inside chalet building footprint so snow roof never blocks west balcony windows or lounge!
      if (vx > 1.15 && vx < 9.1 && vz < -12.1 && vz > -23.9) {
        vy = CHALET_ANCHOR.groundFloorY - 0.35;
      }
      pos.setY(i, vy);

      // Slope-based granite rock vs groomed piste vs powder snow vertex coloring!
      const n = getTerrainNormal(vx, vz);
      const dMain = Math.abs(vx - getMainPisteX(vz));
      const dLeft = Math.abs(vx - getLeftPisteX(vz));
      const onPiste = Math.min(dMain, dLeft) < 3.6;

      if (n.y < 0.74 && !onPiste) {
        // Steep craggy alpine granite cliff rock!
        const rockBlend = clamp((0.74 - n.y) * 3.4, 0, 1);
        colors[i * 3] = lerp(0.95, 0.36, rockBlend);
        colors[i * 3 + 1] = lerp(0.97, 0.39, rockBlend);
        colors[i * 3 + 2] = lerp(1.0, 0.44, rockBlend);
      } else if (onPiste) {
        // Crisp sunlit groomed corduroy piste + subtle dual carve track hint
        const trackShade = Math.abs(dMain - 0.55) < 0.22 ? 0.94 : 1.0;
        colors[i * 3] = 0.98 * trackShade;
        colors[i * 3 + 1] = 0.99 * trackShade;
        colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 0.93;
        colors[i * 3 + 1] = 0.96;
        colors[i * 3 + 2] = 1.0;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Separate Continuous Ski-Over Snow Roof Cap draping cleanly over the chalet top (X=+1.15..+13.4, Z=-4.2..-36.5)
    const roofGeo = new THREE.PlaneGeometry(12.4, 32.5, 34, 56);
    roofGeo.rotateX(-Math.PI / 2);
    roofGeo.translate(7.25, 0, -20.3);
    const rPos = roofGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const rz = rPos.getZ(i);
      rPos.setY(i, getMountainHeight(rx, rz) + 0.03);
    }
    roofGeo.computeVertexNormals();

    // Distant Multi-Ring Misty Alpine Mountain Ranges (360-degree infinite horizon!)
    const ringGeo = new THREE.PlaneGeometry(920, 920, 110, 110);
    ringGeo.rotateX(-Math.PI / 2);
    const dPos = ringGeo.attributes.position as THREE.BufferAttribute;
    const dCols = new Float32Array(dPos.count * 3);
    for (let i = 0; i < dPos.count; i++) {
      const dx = dPos.getX(i);
      const dz = dPos.getZ(i);
      const r = Math.hypot(dx - 6, dz + 8);
      if (r < 105) {
        // Depress below main high-detail terrain patch so zero overlap occurs!
        dPos.setY(i, -26);
        dCols[i * 3] = 0.85;
        dCols[i * 3 + 1] = 0.9;
        dCols[i * 3 + 2] = 0.96;
      } else {
        const ridge = fbm2(dx * 0.011 + 4.2, dz * 0.011 + 8.7, 5);
        const sharp = Math.pow(Math.abs(ridge), 1.45) * 95 * clamp((r - 102) / 95, 0, 1);
        const valleyDip = -14 + sharp;
        dPos.setY(i, valleyDip);

        const snowLine = clamp((valleyDip - 10) / 36, 0.15, 1);
        dCols[i * 3] = lerp(0.32, 0.96, snowLine);
        dCols[i * 3 + 1] = lerp(0.37, 0.97, snowLine);
        dCols[i * 3 + 2] = lerp(0.45, 1.0, snowLine);
      }
    }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(dCols, 3));
    ringGeo.computeVertexNormals();

    return { mainTerrainGeo: geo, roofSnowCapGeo: roofGeo, distantRingsGeo: ringGeo };
  }, []);

  // Vertex-colored PBR snow material for main terrain
  const terrainMat = useMemo(() => {
    const m = pbr.pisteMat.clone();
    m.vertexColors = true;
    return m;
  }, [pbr]);

  const distantRangeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.03,
      }),
    []
  );

  // 2. Apply PBR Timber & Stone Normal/Albedo Textures onto Cloned Chalet Model!
  const chaletObj = useMemo(() => {
    const clone = chaletGltf.scene.clone(true);
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (
        node.name === 'StoneMasonryBase' ||
        node.name === 'RoofStoneChimney' ||
        node.parent?.name === 'InteriorFireplace'
      ) {
        if (node.material && (node.material as THREE.MeshStandardMaterial).color.r > 0.25) {
          node.material = pbr.stoneMasonryMat;
        }
      } else if (node.name === 'LoungeOakFloor') {
        node.material = pbr.oakPlankMat;
      }
    });
    return clone;
  }, [chaletGltf, pbr]);

  // 3. Generate 210+ Realistic Snow-Laden Spruce Trees, Cliff Boulders, Piste Poles & Ski Lift Assembly!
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
    const spruceProto = propsGltf.scene.getObjectByName('RealisticSpruce')!;
    const towerProto = propsGltf.scene.getObjectByName('LiftTower')!;
    const chairProto = propsGltf.scene.getObjectByName('LiftChair')!;
    const stationProto = propsGltf.scene.getObjectByName('LiftStation')!;
    const benchProto = propsGltf.scene.getObjectByName('SummitBench')!;

    // Deterministic forest placement across slopes avoiding pistes, chalet, and chairlift corridor
    const trees: { obj: THREE.Object3D; pos: [number, number, number]; scale: number; rotY: number }[] = [];
    for (let i = 0; i < 420 && trees.length < 215; i++) {
      const s1 = Math.sin(i * 78.233) * 43758.5453;
      const s2 = Math.sin(i * 19.913 + 3.1) * 29381.137;
      const rx = ((s1 - Math.floor(s1)) - 0.46) * 142;
      const rz = ((s2 - Math.floor(s2)) - 0.52) * 165;

      // Exclude groomed pistes
      if (Math.abs(rx - getMainPisteX(rz)) < 5.6) continue;
      if (Math.abs(rx - getLeftPisteX(rz)) < 4.8) continue;

      // Exclude chalet cliffside & roof zone
      if (rx > -8.5 && rx < 15.5 && rz < -2.0 && rz > -39.0) continue;

      // Exclude summit jump & Pol TG monument clearing
      if (Math.hypot(rx + 8.5, rz - 64) < 10.5) continue;

      // Exclude ski lift corridor
      const liftU = clamp((SUMMIT_LIFT_ANCHOR.topZ - rz) / (SUMMIT_LIFT_ANCHOR.topZ - SUMMIT_LIFT_ANCHOR.botZ), 0, 1);
      const liftX = lerp(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.botX, liftU);
      if (Math.abs(rx - liftX) < 5.0) continue;

      // Exclude overly steep vertical granite cliffs
      const norm = getTerrainNormal(rx, rz);
      if (norm.y < 0.72) continue;

      const ry = getMountainHeight(rx, rz);
      const sc = 0.72 + ((i * 29) % 58) / 100;
      trees.push({
        obj: spruceProto.clone(true),
        pos: [rx, ry - 0.18, rz],
        scale: sc,
        rotY: (i * 1.7) % (Math.PI * 2),
      });
    }

    // Craggy Granite Cliff Boulders flanking the Chalet Cliffside & Upper Summit Peak (matching reference map!)
    const boulderSpecs = [
      { x: -1.8, z: -11.2, sx: 2.8, sy: 2.2, sz: 2.4 },
      { x: -3.2, z: -13.0, sx: 2.1, sy: 1.7, sz: 1.9 },
      { x: -0.5, z: -25.2, sx: 2.6, sy: 2.0, sz: 2.5 },
      { x: 10.5, z: -12.0, sx: 2.5, sy: 2.4, sz: 2.4 },
      { x: -15.5, z: 68.0, sx: 4.5, sy: 3.6, sz: 3.8 },
      { x: -2.2, z: 72.0, sx: 3.8, sy: 3.0, sz: 3.2 },
    ];
    const boulders = boulderSpecs.map((b) => ({
      pos: [b.x, getMountainHeight(b.x, b.z) + b.sy * 0.2, b.z] as [number, number, number],
      scale: [b.sx, b.sy, b.sz] as [number, number, number],
    }));

    // Orange Piste Edge Marker Poles along Main Run
    const poles: [number, number, number][] = [];
    for (let pz = 50; pz >= -64; pz -= 14) {
      if (pz < -3 && pz > -36) continue;
      const px = getMainPisteX(pz) - 4.4;
      poles.push([px, getMountainHeight(px, pz), pz]);
    }

    // Top & Bottom Timber Ski-Lift Stations + Intermediate Steel T-Towers
    const liftYaw = Math.atan2(
      SUMMIT_LIFT_ANCHOR.botX - SUMMIT_LIFT_ANCHOR.topX,
      SUMMIT_LIFT_ANCHOR.botZ - SUMMIT_LIFT_ANCHOR.topZ
    );

    const topStY = getMountainHeight(SUMMIT_LIFT_ANCHOR.topX, SUMMIT_LIFT_ANCHOR.topZ);
    const botStY = getMountainHeight(SUMMIT_LIFT_ANCHOR.botX, SUMMIT_LIFT_ANCHOR.botZ);
    const stations = [
      {
        obj: stationProto.clone(true),
        pos: [SUMMIT_LIFT_ANCHOR.topX, topStY - 0.1, SUMMIT_LIFT_ANCHOR.topZ] as [number, number, number],
        rotY: liftYaw,
      },
      {
        obj: stationProto.clone(true),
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

    // Dual Uphill & Downhill Catenary Steel Haul Cables
    const cables: THREE.TubeGeometry[] = [-1.25, 1.25].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 48; k++) {
        pts.push(getLiftPointAt(k / 48, side));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.035, 6, false);
    });

    const chairs = Array.from({ length: CHAIR_COUNT }, () => chairProto.clone(true));

    // Summit Wooden Bench positioned right beside Top Ski-Lift Station (exact match to wall photo!)
    const benchX = SUMMIT_LIFT_ANCHOR.topX + 3.4;
    const benchZ = SUMMIT_LIFT_ANCHOR.topZ + 2.2;
    const benchY = getMountainHeight(benchX, benchZ);
    const bench = {
      obj: benchProto.clone(true),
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
  }, [propsGltf]);

  useEffect(() => {
    return () => {
      mainTerrainGeo.dispose();
      roofSnowCapGeo.dispose();
      distantRingsGeo.dispose();
      haulCablesGeo.forEach((g) => g.dispose());
      terrainMat.dispose();
      distantRangeMat.dispose();
      pbr.dispose();
    };
  }, [mainTerrainGeo, roofSnowCapGeo, distantRingsGeo, haulCablesGeo, terrainMat, distantRangeMat, pbr]);

  const fogRef = useRef<THREE.FogExp2>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hearthLightRef = useRef<THREE.PointLight>(null);
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const cocoaSteamRef = useRef<THREE.Group>(null);
  const chimneySmokeRef = useRef<THREE.Group>(null);
  const chairRefs = useRef<(THREE.Group | null)[]>([]);
  const lastFlashRef = useRef(0);

  const camUpVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const p = progressRef.current;
    const ox = orbitRef.current.x;
    const oy = orbitRef.current.y;
    const tSec = state.clock.elapsedTime;
    const isNarrow = size.width < 680;

    // 1. Evaluate Orbiting FPV Drone Camera + Banking Roll + Photo Portal Match-Cut!
    const drone = evaluateDroneCamera(p, ox, oy, isNarrow);

    // Instant snap across the photo portal threshold (0.901 -> 0.903), smooth lerp elsewhere!
    const distJump = camera.position.distanceTo(drone.pos);
    if (distJump > 18) {
      camera.position.copy(drone.pos);
    } else {
      camera.position.lerp(drone.pos, 0.24);
    }

    camUpVec.set(Math.sin(drone.roll), Math.cos(drone.roll), 0).normalize();
    camera.up.lerp(camUpVec, 0.2);
    camera.lookAt(drone.lookAt);

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = lerp(camera.fov, drone.fov, 0.22);
      camera.updateProjectionMatrix();
    }

    if (Math.abs(drone.photoPortalFade - lastFlashRef.current) > 0.015) {
      lastFlashRef.current = drone.photoPortalFade;
      onPortalFlashChange(drone.photoPortalFade);
    }

    // 2. Dynamic Volumetric Distance Fog & Golden Sunset Lighting
    if (fogRef.current) {
      const dayFog = new THREE.Color('#d6e3ef');
      const cabinFog = new THREE.Color('#23140b');
      const sunsetFog = new THREE.Color('#f2be9b');

      if (drone.insideLodge > 0.5) {
        fogRef.current.color.lerp(cabinFog, 0.15);
        fogRef.current.density = lerp(fogRef.current.density, 0.008, 0.15);
      } else if (drone.sunsetMode > 0.5) {
        fogRef.current.color.lerp(sunsetFog, 0.18);
        fogRef.current.density = lerp(fogRef.current.density, 0.0055, 0.15);
      } else {
        fogRef.current.color.lerp(dayFog, 0.15);
        // Misty atmospheric horizon hiding distant map bounds cleanly!
        fogRef.current.density = lerp(fogRef.current.density, 0.0052, 0.15);
      }
    }

    if (sunLightRef.current) {
      if (drone.sunsetMode > 0.5) {
        sunLightRef.current.color.set('#ffae70');
        sunLightRef.current.intensity = 2.6;
      } else {
        sunLightRef.current.color.set('#fff5e4');
        sunLightRef.current.intensity = 2.35;
      }
    }

    // 3. Animate Moving Chairlift Carriers Continuously Up & Down the Mountain!
    for (let i = 0; i < CHAIR_COUNT; i++) {
      const cGroup = chairRefs.current[i];
      if (!cGroup) continue;
      const goingDown = i % 2 === 0;
      const side = goingDown ? 1.25 : -1.25;
      const uRaw = ((i / CHAIR_COUNT) + tSec * 0.022 * (goingDown ? 1 : -1) + 10) % 1;
      const pt = getLiftPointAt(uRaw, side);
      cGroup.position.copy(pt);
      // Gentle chair pendulum sway
      cGroup.rotation.z = Math.sin(tSec * 1.7 + i) * 0.035;
    }

    // 4. Flickering Hearth Fireplace Light & Volumetric Dual-Flame Inside Lodge
    if (hearthLightRef.current) {
      hearthLightRef.current.intensity =
        22 + Math.sin(tSec * 13.5) * 3.5 + Math.cos(tSec * 21.0) * 2.0;
    }
    if (flameOuterRef.current && flameInnerRef.current) {
      flameOuterRef.current.scale.set(
        1 + Math.sin(tSec * 11) * 0.12,
        1 + Math.cos(tSec * 15) * 0.18,
        1 + Math.sin(tSec * 9) * 0.1
      );
      flameInnerRef.current.scale.set(
        1 + Math.cos(tSec * 14) * 0.15,
        1 + Math.sin(tSec * 18) * 0.2,
        1
      );
    }

    // 5. Curling Hot-Chocolate Steam Rising Over Center Oak Table (`HeroCocoaMug`)!
    if (cocoaSteamRef.current) {
      cocoaSteamRef.current.children.forEach((puff, idx) => {
        const cycle = (tSec * 0.42 + idx * 0.25) % 1;
        puff.position.y = cycle * 0.65;
        puff.position.x = Math.sin(cycle * Math.PI * 2 + idx) * 0.045;
        puff.position.z = Math.cos(cycle * Math.PI * 2 + idx) * 0.045;
        const sc = 0.035 + cycle * 0.085;
        puff.scale.setScalar(sc);
        const mat = (puff as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.34;
      });
    }

    // 6. Curling White Woodsmoke Rising From Chalet Roof Stone Chimney!
    if (chimneySmokeRef.current) {
      chimneySmokeRef.current.children.forEach((puff, idx) => {
        const cycle = (tSec * 0.24 + idx * 0.2) % 1;
        puff.position.y = cycle * 4.2;
        puff.position.x = cycle * 1.3 + Math.sin(cycle * 5 + idx) * 0.25;
        const sc = 0.35 + cycle * 1.15;
        puff.scale.setScalar(sc);
        const mat = (puff as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.38;
      });
    }

    void scene;
  });

  const showSlopePins = scrollPhase >= 0.16 && scrollPhase <= 0.43;
  const showLodgePins = scrollPhase >= 0.64 && scrollPhase <= 0.85;

  return (
    <>
      {/* Physical Rayleigh/Mie Golden-Alpine Sky Dome + Volumetric Exponential Distance Haze */}
      <Sky
        distance={4500}
        sunPosition={scrollPhase >= 0.9 ? [65, 9, -45] : [75, 24, -25]}
        turbidity={scrollPhase >= 0.9 ? 9.5 : 6.2}
        rayleigh={scrollPhase >= 0.9 ? 2.6 : 1.45}
        mieCoefficient={0.009}
        mieDirectionalG={0.85}
      />
      <fogExp2 ref={fogRef} attach="fog" args={['#d6e3ef', 0.0052]} />

      {/* Drei Offline-Safe Studio Reflection Probe for Satin Stickman, Mirror Goggles & Glacial Ice */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="circle"
          intensity={2.8}
          color="#fff4e0"
          scale={18}
          position={[40, 22, -15]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#bae6fd"
          scale={[40, 20, 1]}
          position={[-20, 30, 20]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={2.2}
          color="#fb923c"
          scale={8}
          position={[5, 11, -13]}
        />
      </Environment>

      {/* Cinematic Low-Angle Golden Sun Casting Long Blue Snow Shadows */}
      <hemisphereLight args={['#e0f2fe', '#64748b', 0.85]} />
      <directionalLight
        ref={sunLightRef}
        position={[68, 36, -18]}
        intensity={2.35}
        color="#fff5e4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={5}
        shadow-camera-far={190}
        shadow-bias={-0.0005}
      />

      {/* 1. Main High-Resolution PBR Mountain Terrain + Ski-Over Chalet Snow Roof + Infinite Misty Ranges */}
      <mesh geometry={mainTerrainGeo} material={terrainMat} receiveShadow />
      <mesh geometry={roofSnowCapGeo} material={pbr.snowMat} castShadow receiveShadow />
      <mesh geometry={distantRingsGeo} material={distantRangeMat} />

      {/* 2. Summit Refractive 3D Ice-Crystal Monument: "Pol TG" */}
      <IceMonument3D iceMaterial={pbr.iceCrystalMat} snowMaterial={pbr.snowMat} />

      {/* 3. Craggy Alpine Granite Cliff Boulders (hugging chalet cliffside & summit peak!) */}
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

      {/* 4. Orange Groomed Piste Boundary Marker Poles */}
      {pistePoles.map((pt, idx) => (
        <mesh key={idx} position={[pt[0], pt[1] + 0.75, pt[2]]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 1.5, 6]} />
          <meshStandardMaterial color="#f97316" roughness={0.4} />
        </mesh>
      ))}

      {/* 5. 215+ Multi-Whorl Snow-Laden Alpine Spruce Trees */}
      {spruceTrees.map((tr, idx) => (
        <primitive
          key={idx}
          object={tr.obj}
          position={tr.pos}
          scale={tr.scale}
          rotation={[0, tr.rotY, 0]}
        />
      ))}

      {/* 6. Working Continuous Right-Ridge Ski Chairlift (Top & Bottom Stations, Pylons, Cables & 14 Moving Chairs!) */}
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

      {/* 7. Weathered Wooden Summit Bench at Top Ski-Lift Station (for Live Final Sunset Scene!) */}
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

      {/* 8. Built-In Cliffside 2-Story Ski Chalet, Fireplace, Cocoa Steam & REAL Framed Wall Photograph! */}
      <group position={[CHALET_ANCHOR.cx, 0, CHALET_ANCHOR.cz]}>
        <primitive object={chaletObj} />

        {/* Exterior Warm Window Spill Light Illuminating Balcony & Cliff Snow */}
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

        {/* North Hearth Roaring Fire Light & Multi-Layer Animated Flames */}
        <pointLight
          ref={hearthLightRef}
          position={[-0.3, 9.6, 3.8]}
          color="#ff7b1c"
          intensity={22}
          distance={16}
          decay={1.6}
        />
        <group position={[-0.3, 9.28, 4.32]}>
          <mesh ref={flameOuterRef}>
            <coneGeometry args={[0.42, 0.92, 9]} />
            <meshBasicMaterial color="#f97316" transparent opacity={0.88} />
          </mesh>
          <mesh ref={flameInnerRef} position={[0, -0.05, -0.04]}>
            <coneGeometry args={[0.24, 0.66, 8]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>

        {/* Rising White Steam Over Hero Oak Table & COR Hot Chocolate Mug! */}
        <group ref={cocoaSteamRef} position={[-0.03, 9.85, 0]}>
          {[0, 1, 2, 3].map((idx) => (
            <mesh key={idx}>
              <sphereGeometry args={[1, 10, 10]} />
              <meshBasicMaterial color="#fffaf0" transparent opacity={0.3} depthWrite={false} />
            </mesh>
          ))}
        </group>

        {/* Rising Curling Woodsmoke From Roof Stone Chimney! */}
        <group ref={chimneySmokeRef} position={[2.4, 17.1, 3.2]}>
          {[0, 1, 2, 3, 4].map((idx) => (
            <mesh key={idx}>
              <dodecahedronGeometry args={[0.45, 1]} />
              <meshStandardMaterial
                color="#f1f5f9"
                roughness={0.95}
                transparent
                opacity={0.32}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>

        {/* REAL FRAMED PHOTOGRAPH ON BACK WALL (`./textures/summit-lift-photo.jpg`) + Glossy Picture Glass + Gallery Sconce Light! */}
        <group position={[2.86, 10.15, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <planeGeometry args={[2.88, 1.62]} />
            <meshStandardMaterial map={wallPhotoTex} roughness={0.26} metalness={0.04} />
          </mesh>
          {/* Subtle Clearcoat Museum Glass Reflection Layer */}
          <mesh position={[0, 0, 0.008]}>
            <planeGeometry args={[2.88, 1.62]} />
            <meshPhysicalMaterial
              color="#ffffff"
              transparent
              opacity={0.07}
              roughness={0.05}
              clearcoat={1.0}
            />
          </mesh>
          <pointLight position={[0, 0.95, 0.65]} color="#ffe4b5" intensity={7} distance={4.5} />
        </group>

        {/* Interactive 3D Hotspots Inside the Cozy Chalet */}
        {showLodgePins && (
          <>
            <group position={[-0.4, 10.35, -3.8]}>
              <Html center distanceFactor={7}>
                <button
                  type="button"
                  onClick={onOpenWorkshop}
                  className="pointer-events-auto rounded-full border border-amber-300/75 bg-[#1a100a]/90 px-3.5 py-1.5 font-mono text-[11px] font-bold text-amber-200 shadow-2xl backdrop-blur-md hover:bg-amber-300 hover:text-slate-950 transition whitespace-nowrap"
                >
                  ✦ 12 WORKSHOP BUILDS
                </button>
              </Html>
            </group>

            <group position={[-0.03, 9.98, 0]}>
              <Html center distanceFactor={6}>
                <button
                  type="button"
                  onClick={() => onSelectVenture(VENTURES[1].id)}
                  className="pointer-events-auto rounded-full border border-amber-200 bg-amber-300/95 px-3 py-1 font-mono text-[10px] font-extrabold text-slate-950 shadow-xl hover:scale-105 transition whitespace-nowrap"
                >
                  ☕ COR PURE COCOA
                </button>
              </Html>
            </group>
          </>
        )}
      </group>

      {/* Interactive Slope Milestones Anchored Along S-Turn Piste */}
      {showSlopePins && (
        <>
          <group position={[getMainPisteX(32) - 3.6, getMountainHeight(getMainPisteX(32) - 3.6, 32) + 1.3, 32]}>
            <Html center distanceFactor={14}>
              <button
                type="button"
                onClick={() => onSelectMilestone(TRAIL_MILESTONES[0].id)}
                className="pointer-events-auto rounded-full border border-white/80 bg-slate-950/80 px-3 py-1 font-mono text-[11px] font-bold text-amber-200 backdrop-blur-md shadow-xl hover:scale-105 transition whitespace-nowrap"
              >
                ✦ {TRAIL_MILESTONES[0].label}
              </button>
            </Html>
          </group>

          <group position={[getMainPisteX(10) + 3.6, getMountainHeight(getMainPisteX(10) + 3.6, 10) + 1.3, 10]}>
            <Html center distanceFactor={14}>
              <button
                type="button"
                onClick={() => onSelectMilestone(TRAIL_MILESTONES[1].id)}
                className="pointer-events-auto rounded-full border border-white/80 bg-slate-950/80 px-3 py-1 font-mono text-[11px] font-bold text-sky-200 backdrop-blur-md shadow-xl hover:scale-105 transition whitespace-nowrap"
              >
                ✦ {TRAIL_MILESTONES[1].label}
              </button>
            </Html>
          </group>
        </>
      )}

      {/* 9. Full Articulated 2-Bone IK Snowboarder + Bindings + Physical Edge Snow Spray! */}
      <ArticulatedSnowboarder3D progressRef={progressRef} />

      {/* 10. Ambient Drifting Snow Crystals Outside & Floating Hearth Embers Inside */}
      <SnowAndEmbers3D progressRef={progressRef} />
    </>
  );
}
