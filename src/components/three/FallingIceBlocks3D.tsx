import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clamp, getMainPisteX, getMountainHeight, smoothstep } from '../../engine/mountainMap';
import { createCarvedIceBlockFaceTexture } from '../../engine/pbrTextures';

export interface IceBlockKeyframeSpec {
  id: string;
  settleT: number;
  z: number;
  sideOffset: number;
  rotY: number;
  kicker: string;
  headline: string;
  subline: string;
  actionType: 'bio' | 'stem' | 'projects';
}

export const ICE_BLOCK_SPECS: IceBlockKeyframeSpec[] = [
  {
    id: 'ice-identity',
    settleT: 0.18,
    z: 32.8,
    sideOffset: -3.15,
    rotY: 0.34,
    kicker: 'ESTONIA ➔ SEOUL // @YABOIPOLYGON',
    headline: 'POL TG',
    subline: 'Software Builder · Calisthenics · Windmills',
    actionType: 'bio',
  },
  {
    id: 'ice-academics',
    settleT: 0.30,
    z: 13.8,
    sideOffset: 3.15,
    rotY: -0.36,
    kicker: 'IB DIPLOMA 2027 · TOPIK II TRACK',
    headline: 'KOREA UNIV.',
    subline: 'Math AA HL · Physics HL · Chemistry HL',
    actionType: 'stem',
  },
  {
    id: 'ice-projects',
    settleT: 0.41,
    z: -3.6,
    sideOffset: -3.05,
    rotY: 0.34,
    kicker: 'CLICK ICE BLOCK TO OPEN ARCHIVE',
    headline: '12+ BUILDS',
    subline: 'WindmillLab · AI-ShortcutUI · LLOP · IBfy',
    actionType: 'projects',
  },
];

interface FallingIceBlocks3DProps {
  progressRef: React.MutableRefObject<number>;
  iceMaterial: THREE.Material;
  snowMaterial: THREE.Material;
  onClickIceBlock: (action: IceBlockKeyframeSpec['actionType']) => void;
}

/**
 * Builds a rugged multi-faceted craggy 3D Glacial Ice Boulder Geometry
 * with a sheer cleaved flat front crystal face so carved 3D text sits naturally in the ice!
 */
function createGlacialBoulderGeometry(w = 3.5, h = 2.25, d = 1.55, seed = 1): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 8, 6, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const h1 = Math.sin(vx * 3.1 + vy * 2.7 + seed * 7.3) * 43758.5453;
    const n = h1 - Math.floor(h1) - 0.5;

    // Keep front crystal cleavage plane (+Z) relatively flat & readable while cragging edges/back!
    const frontFlatMask = vz > d * 0.42 ? 0.18 : 1.0;
    // Taper top slightly like a fractured glacier serac
    const topTaper = vy > 0 ? 1 - (vy / h) * 0.14 : 1.04;

    vx = vx * topTaper + n * 0.28 * frontFlatMask;
    vy = vy + n * 0.24 * frontFlatMask;
    vz = vz + n * 0.22 * frontFlatMask;

    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function FallingIceBlocks3D({
  progressRef,
  iceMaterial,
  snowMaterial,
  onClickIceBlock,
}: FallingIceBlocks3DProps) {
  const blockRefs = useRef<(THREE.Group | null)[]>([]);
  const shardGroupRefs = useRef<(THREE.Group | null)[]>([]);

  const blocks = useMemo(() => {
    return ICE_BLOCK_SPECS.map((spec, idx) => {
      const worldX = getMainPisteX(spec.z) + spec.sideOffset;
      const groundY = getMountainHeight(worldX, spec.z);
      const boulderGeo = createGlacialBoulderGeometry(3.55, 2.25, 1.55, idx + 1);
      const faceTex = createCarvedIceBlockFaceTexture(
        spec.kicker,
        spec.headline,
        spec.subline
      );

      // 12 deterministic flying 3D ice-shard fragments frozen around impact crater!
      const shards = Array.from({ length: 12 }, (_, sIdx) => {
        const ang = (sIdx / 12) * Math.PI * 2 + idx;
        const rad = 1.65 + (sIdx % 3) * 0.65;
        return {
          dirX: Math.cos(ang) * rad,
          peakY: 0.55 + ((sIdx * 17) % 10) * 0.16,
          dirZ: Math.sin(ang) * rad * 0.75,
          scale: 0.14 + (sIdx % 4) * 0.06,
          rotSpeed: (sIdx % 2 === 0 ? 1 : -1) * (1.5 + sIdx * 0.2),
        };
      });

      return {
        spec,
        worldX,
        groundY,
        boulderGeo,
        faceTex,
        shards,
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      blocks.forEach((b) => {
        b.boulderGeo.dispose();
        b.faceTex.dispose();
      });
    };
  }, [blocks]);

  useFrame(() => {
    const p = progressRef.current;

    blocks.forEach((b, idx) => {
      const grp = blockRefs.current[idx];
      const shardGrp = shardGroupRefs.current[idx];
      if (!grp) return;

      // Scroll-driven fall window: starts falling Δt = 0.075 before settleT, slams into snow by settleT - 0.015!
      const startFallT = b.spec.settleT - 0.082;
      const impactT = b.spec.settleT - 0.014;

      if (p < startFallT - 0.04) {
        grp.visible = false;
        if (shardGrp) shardGrp.visible = false;
        return;
      }
      grp.visible = true;

      const uFall = clamp((p - startFallT) / (impactT - startFallT), 0, 1);
      // Accelerating gravity drop: y = (1 - u^2.15) * 16.5m + subtle impact settle!
      const dropY = uFall < 1 ? Math.pow(1 - uFall, 2.15) * 16.5 : 0;
      const tumbleRot = (1 - smoothstep(0, 1, uFall)) * 1.15;

      grp.position.set(b.worldX, b.groundY + 0.92 + dropY, b.spec.z);
      grp.rotation.set(
        -0.08 + tumbleRot * 0.65,
        b.spec.rotY + tumbleRot * (idx % 2 === 0 ? -0.5 : 0.5),
        tumbleRot * 0.35
      );

      // Frozen Bullet-Time Crown of Flying 3D Ice Shards exploding outward upon impact!
      if (shardGrp) {
        const impactProgress = clamp((p - (impactT - 0.012)) / 0.045, 0, 1);
        shardGrp.visible = impactProgress > 0.01;
        if (shardGrp.visible) {
          // Notice: freezes mid-air around impactProgress so shards hover suspended in bullet-time!
          const burst = smoothstep(0, 1, impactProgress);
          shardGrp.children.forEach((child, sIdx) => {
            const sh = b.shards[sIdx];
            child.position.set(
              b.worldX + sh.dirX * burst,
              b.groundY + 0.35 + Math.sin(burst * Math.PI * 0.78) * sh.peakY,
              b.spec.z + sh.dirZ * burst
            );
            child.rotation.set(
              burst * sh.rotSpeed,
              burst * sh.rotSpeed * 0.8,
              burst * 1.2
            );
          });
        }
      }
    });
  });

  return (
    <>
      {blocks.map((b, idx) => (
        <group key={b.spec.id}>
          {/* Main Tumbling 3D Glacial Ice Monolith */}
          <group
            ref={(el) => {
              blockRefs.current[idx] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onClickIceBlock(b.spec.actionType);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = '';
            }}
          >
            <mesh geometry={b.boulderGeo} material={iceMaterial} castShadow receiveShadow />

            {/* Pillowed Snow Cap Perched on Top of the Ice Monolith */}
            <mesh
              position={[0, 1.08, -0.05]}
              scale={[1.68, 0.24, 0.72]}
              material={snowMaterial}
              castShadow
            >
              <sphereGeometry args={[1, 16, 10]} />
            </mesh>

            {/* Chiseled 3D Frosted Relief Face Embedded Flush on the Sheer Cleaved Front (+Z) Plane! */}
            <mesh position={[0, 0.02, 0.81]}>
              <planeGeometry args={[3.22, 1.98]} />
              <meshStandardMaterial
                map={b.faceTex}
                transparent
                roughness={0.18}
                metalness={0.08}
                emissive="#bae6fd"
                emissiveMap={b.faceTex}
                emissiveIntensity={0.22}
              />
            </mesh>
          </group>

          {/* Suspended Bullet-Time 3D Ice Shards & Impact Crater Berm */}
          <group
            ref={(el) => {
              shardGroupRefs.current[idx] = el;
            }}
          >
            {b.shards.map((sh, sIdx) => (
              <mesh key={sIdx} scale={sh.scale} material={iceMaterial} castShadow>
                <dodecahedronGeometry args={[1, 0]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}
