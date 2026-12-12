import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface SnowAndEmbers3DProps {
  progressRef: React.MutableRefObject<number>;
  spriteTex: THREE.Texture;
}

const PARTICLE_COUNT = 280;

function wrapSigned(val: number, halfSpan: number): number {
  const span = halfSpan * 2;
  return ((((val + halfSpan) % span) + span) % span) - halfSpan;
}

/**
 * 100% Bullet-Time Deterministic Atmospheric Snow Crystals & Cozy Cabin Hearth Embers:
 * Particle positions are pure deterministic functions of `scrollProgress` (`p`) + camera anchor,
 * so when the user stops scrolling, every single snowflake and glowing ember hangs completely frozen in time!
 */
export function SnowAndEmbers3D({ progressRef, spriteTex }: SnowAndEmbers3DProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);
  const { camera } = useThree();

  const { baseOffsets, dynamicPositions, seeds } = useMemo(() => {
    const base = new Float32Array(PARTICLE_COUNT * 3);
    const dyn = new Float32Array(PARTICLE_COUNT * 3);
    const s = new Float32Array(PARTICLE_COUNT * 2);

    const hash = (n: number) => {
      const x = Math.sin(n * 127.1 + 31.7) * 43758.5453;
      return x - Math.floor(x);
    };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      base[i * 3] = (hash(i * 3 + 1) - 0.5) * 32;
      base[i * 3 + 1] = (hash(i * 3 + 2) - 0.5) * 18;
      base[i * 3 + 2] = (hash(i * 3 + 3) - 0.5) * 32;
      s[i * 2] = 0.65 + hash(i * 5 + 4) * 1.35;
      s[i * 2 + 1] = hash(i * 7 + 5) * Math.PI * 2;
    }
    return { baseOffsets: base, dynamicPositions: dyn, seeds: s };
  }, []);

  useFrame(() => {
    const pts = pointsRef.current;
    const mat = matRef.current;
    if (!pts || !mat) return;

    const p = progressRef.current;
    const isLodge = p > 0.635 && p < 0.902;

    if (isLodge) {
      mat.color.set('#fbbf24');
      mat.size = 0.095;
      mat.opacity = 0.76;
    } else if (p >= 0.902) {
      mat.color.set('#fde68a');
      mat.size = 0.11;
      mat.opacity = 0.72;
    } else {
      mat.color.set('#ffffff');
      mat.size = 0.125;
      mat.opacity = 0.88;
    }

    const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const camPos = camera.position;
    const travel = p * 52.0;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ix = i * 3;
      const spd = seeds[i * 2];
      const phase = seeds[i * 2 + 1];

      let worldX: number;
      let worldY: number;
      let worldZ: number;

      if (isLodge) {
        worldX = baseOffsets[ix] + Math.sin(phase + travel * 1.2) * 0.65;
        worldY = baseOffsets[ix + 1] + travel * 0.85 * spd;
        worldZ = baseOffsets[ix + 2] + Math.cos(phase + travel * 1.1) * 0.65;
      } else {
        worldX = baseOffsets[ix] - travel * 0.55 * spd + Math.sin(phase + travel * 0.9) * 0.55;
        worldY = baseOffsets[ix + 1] - travel * 2.35 * spd;
        worldZ = baseOffsets[ix + 2] + Math.cos(phase + travel * 0.8) * 0.55;
      }

      // Wrap deterministically inside a volume centered on camera so world coordinates stay motionless when scroll stops!
      arr[ix] = camPos.x + wrapSigned(worldX - camPos.x, 16);
      arr[ix + 1] = camPos.y + wrapSigned(worldY - camPos.y, 9);
      arr[ix + 2] = camPos.z + wrapSigned(worldZ - camPos.z, 16);
    }

    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={PARTICLE_COUNT}
          array={dynamicPositions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={matRef}
        map={spriteTex}
        alphaMap={spriteTex}
        color="#ffffff"
        size={0.12}
        transparent
        opacity={0.85}
        alphaTest={0.01}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}
