import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clamp, getMountainHeight, smoothstep } from '../../engine/mountainMap';
import { createCarvedIceBlockFaceTexture } from '../../engine/pbrTextures';
import { evaluateSnowboarderPhysics } from '../../engine/riderPhysicsIK';

export interface IceBlockKeyframeSpec {
  id: string;
  settleT: number;
  riderSideX: number;
  aheadZ: number;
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
    riderSideX: -2.95,
    aheadZ: -4.2,
    rotY: 0.24,
    kicker: 'ESTONIA ➔ SEOUL // @YABOIPOLYGON',
    headline: 'POL TG',
    subline: 'Software Builder · Calisthenics · Windmills',
    actionType: 'bio',
  },
  {
    id: 'ice-academics',
    settleT: 0.30,
    riderSideX: 2.95,
    aheadZ: -4.2,
    rotY: -0.24,
    kicker: 'IB DIPLOMA 2027 · TOPIK II TRACK',
    headline: 'KOREA UNIV.',
    subline: 'Math AA HL · Physics HL · Chemistry HL',
    actionType: 'stem',
  },
  {
    id: 'ice-projects',
    settleT: 0.41,
    riderSideX: -2.95,
    aheadZ: -4.2,
    rotY: 0.24,
    kicker: 'CLICK ICE BLOCK TO OPEN ARCHIVE',
    headline: '12+ BUILDS',
    subline: 'WindmillLab · AI-ShortcutUI · LLOP · IBfy',
    actionType: 'projects',
  },
];

export function getIceBlockWorldAnchor(spec: IceBlockKeyframeSpec): {
  worldX: number;
  worldZ: number;
  settledCenterY: number;
} {
  const riderAtSettle = evaluateSnowboarderPhysics(spec.settleT).worldPos;
  const worldX = riderAtSettle.x + spec.riderSideX;
  const worldZ = riderAtSettle.z + spec.aheadZ;

  // Sample highest snow point across front corners so bottom text NEVER dips into banked snow!
  const hCenter = getMountainHeight(worldX, worldZ);
  const hLeft = getMountainHeight(worldX - 1.55, worldZ + 0.85);
  const hRight = getMountainHeight(worldX + 1.55, worldZ + 0.85);
  const maxGroundY = Math.max(hCenter, hLeft, hRight);

  return {
    worldX,
    worldZ,
    settledCenterY: maxGroundY + 1.18,
  };
}

interface FallingIceBlocks3DProps {
  progressRef: React.MutableRefObject<number>;
  iceMaterial: THREE.Material;
  snowMaterial: THREE.Material;
  onClickIceBlock: (action: IceBlockKeyframeSpec['actionType']) => void;
}

function createGlacialBoulderGeometry(w = 3.45, h = 2.18, d = 1.5, seed = 1): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 8, 6, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const h1 = Math.sin(vx * 3.1 + vy * 2.7 + seed * 7.3) * 43758.5453;
    const n = h1 - Math.floor(h1) - 0.5;

    const frontFlatMask = vz > d * 0.42 ? 0.14 : 1.0;
    const topTaper = vy > 0 ? 1 - (vy / h) * 0.12 : 1.04;

    vx = vx * topTaper + n * 0.26 * frontFlatMask;
    vy = vy + n * 0.22 * frontFlatMask;
    vz = vz + n * 0.2 * frontFlatMask;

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
      const anchor = getIceBlockWorldAnchor(spec);
      const boulderGeo = createGlacialBoulderGeometry(3.45, 2.18, 1.5, idx + 1);
      const faceTex = createCarvedIceBlockFaceTexture(
        spec.kicker,
        spec.headline,
        spec.subline
      );

      // 12 deterministic flying 3D ice shards arranged strictly in an OUTER PERIMETER HALO
      // (left, right, top-crown & behind) so ZERO crystal shard EVER sits in front of the carved text!
      const shards = Array.from({ length: 12 }, (_, sIdx) => {
        const sideSign = sIdx % 2 === 0 ? -1 : 1;
        const tier = Math.floor(sIdx / 2); // 0..5
        const dirX = sideSign * (2.15 + (tier % 3) * 0.45);
        const peakY = 0.45 + tier * 0.34;
        const dirZ = -0.35 - (tier % 2) * 0.55;
        return {
          dirX,
          peakY,
          dirZ,
          scale: 0.12 + (sIdx % 3) * 0.045,
          rotSpeed: sideSign * (1.5 + sIdx * 0.2),
        };
      });

      return {
        spec,
        ...anchor,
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

      const startFallT = b.spec.settleT - 0.082;
      const impactT = b.spec.settleT - 0.015;

      if (p < startFallT - 0.04) {
        grp.visible = false;
        if (shardGrp) shardGrp.visible = false;
        return;
      }
      grp.visible = true;

      const uFall = clamp((p - startFallT) / (impactT - startFallT), 0, 1);
      const dropY = uFall < 1 ? Math.pow(1 - uFall, 2.15) * 16.0 : 0;
      const tumbleRot = (1 - smoothstep(0, 1, uFall)) * 1.15;

      grp.position.set(b.worldX, b.settledCenterY + dropY, b.worldZ);
      grp.rotation.set(
        -0.06 + tumbleRot * 0.65,
        b.spec.rotY + tumbleRot * (idx % 2 === 0 ? -0.5 : 0.5),
        tumbleRot * 0.35
      );

      if (shardGrp) {
        const impactProgress = clamp((p - (impactT - 0.012)) / 0.045, 0, 1);
        shardGrp.visible = impactProgress > 0.01;
        if (shardGrp.visible) {
          const burst = smoothstep(0, 1, impactProgress);
          shardGrp.children.forEach((child, sIdx) => {
            const sh = b.shards[sIdx];
            child.position.set(
              b.worldX + sh.dirX * burst,
              b.settledCenterY - 0.65 + Math.sin(burst * Math.PI * 0.78) * sh.peakY,
              b.worldZ + sh.dirZ * burst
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
              position={[0, 1.05, -0.05]}
              scale={[1.64, 0.24, 0.7]}
              material={snowMaterial}
              castShadow
            >
              <sphereGeometry args={[1, 16, 10]} />
            </mesh>

            {/* Chiseled 3D Frosted Relief Face Embedded Flush on the Sheer Cleaved Front (+Z) Plane! */}
            <mesh position={[0, 0.02, 0.78]}>
              <planeGeometry args={[3.14, 1.94]} />
              <meshStandardMaterial
                map={b.faceTex}
                transparent
                roughness={0.18}
                metalness={0.08}
                emissive="#bae6fd"
                emissiveMap={b.faceTex}
                emissiveIntensity={0.26}
              />
            </mesh>
          </group>

          {/* Suspended Bullet-Time Perimeter Halo of 3D Ice Shards (never blocking front text!) */}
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
