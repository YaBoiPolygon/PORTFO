import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface SnowAndEmbers3DProps {
  progressRef: React.MutableRefObject<number>;
}

const PARTICLE_COUNT = 260;

export function SnowAndEmbers3D({ progressRef }: SnowAndEmbers3DProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const { camera } = useThree();

  const { positions, seeds } = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const s = new Float32Array(PARTICLE_COUNT * 2);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = Math.random() * 18 - 4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
      s[i * 2] = 0.6 + Math.random() * 1.4;
      s[i * 2 + 1] = Math.random() * Math.PI * 2;
    }
    return { positions: pos, seeds: s };
  }, []);

  const matRef = useRef<THREE.PointsMaterial>(null);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    const mat = matRef.current;
    if (!pts || !mat) return;

    const p = progressRef.current;
    const isLodge = p > 0.635 && p < 0.902;
    const isHeroFrozen = p < 0.025;

    // Color transitions cleanly: icy white snow -> warm hearth embers -> warm sunset flakes
    if (isLodge) {
      mat.color.set('#fbbf24');
      mat.size = 0.095;
      mat.opacity = 0.78;
    } else if (p >= 0.87) {
      mat.color.set('#fde68a');
      mat.size = 0.11;
      mat.opacity = 0.72;
    } else {
      mat.color.set('#ffffff');
      mat.size = 0.12;
      mat.opacity = 0.88;
    }

    const dt = Math.min(0.05, delta) * (isHeroFrozen ? 0.14 : 1.0);
    const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const camPos = camera.position;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ix = i * 3;
      const spd = seeds[i * 2];
      const phase = seeds[i * 2 + 1];

      if (isLodge) {
        // Gentle rising embers inside cabin
        arr[ix] += Math.sin(phase + performance.now() * 0.001) * 0.35 * dt;
        arr[ix + 1] += 0.9 * spd * dt;
      } else {
        arr[ix] -= 0.45 * spd * dt;
        arr[ix + 1] -= 2.4 * spd * dt;
      }

      // Wrap smoothly inside a box centered near camera!
      const dx = arr[ix] - camPos.x;
      const dy = arr[ix + 1] - camPos.y;
      const dz = arr[ix + 2] - camPos.z;

      if (dx > 16) arr[ix] -= 32;
      if (dx < -16) arr[ix] += 32;
      if (dy < -8) arr[ix + 1] += 18;
      if (dy > 10) arr[ix + 1] -= 18;
      if (dz > 16) arr[ix + 2] -= 32;
      if (dz < -18) arr[ix + 2] += 34;
    }

    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={PARTICLE_COUNT}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={matRef}
        color="#ffffff"
        size={0.12}
        transparent
        opacity={0.85}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}
