import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getMountainHeight } from '../../engine/mountainMap';

interface IceMonument3DProps {
  iceMaterial: THREE.Material;
  snowMaterial: THREE.Material;
}

/**
 * Builds clean vector glyph THREE.Shape definitions for "Pol TG"
 * so we get genuine 3D beveled ExtrudeGeometry ice-crystal letters on the summit ridge
 * with ZERO external font network requests!
 */
function buildPolTGGlyphShapes(): { shape: THREE.Shape; offsetX: number }[] {
  const glyphs: { shape: THREE.Shape; offsetX: number }[] = [];

  // 'P' (width ~1.35, height 2.3)
  {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0, 2.3);
    s.lineTo(0.85, 2.3);
    s.quadraticCurveTo(1.42, 2.3, 1.42, 1.62);
    s.quadraticCurveTo(1.42, 0.95, 0.85, 0.95);
    s.lineTo(0.46, 0.95);
    s.lineTo(0.46, 0);
    s.closePath();

    const hole = new THREE.Path();
    hole.moveTo(0.46, 1.34);
    hole.lineTo(0.8, 1.34);
    hole.quadraticCurveTo(0.98, 1.34, 0.98, 1.62);
    hole.quadraticCurveTo(0.98, 1.91, 0.8, 1.91);
    hole.lineTo(0.46, 1.91);
    hole.closePath();
    s.holes.push(hole);
    glyphs.push({ shape: s, offsetX: -4.25 });
  }

  // 'o' (width ~1.25, height 1.55)
  {
    const s = new THREE.Shape();
    s.absellipse(0.62, 0.78, 0.62, 0.78, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0.62, 0.78, 0.26, 0.4, 0, Math.PI * 2, true, 0);
    s.holes.push(hole);
    glyphs.push({ shape: s, offsetX: -2.58 });
  }

  // 'l' (width 0.46, height 2.35)
  {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0, 2.35);
    s.lineTo(0.46, 2.35);
    s.lineTo(0.46, 0);
    s.closePath();
    glyphs.push({ shape: s, offsetX: -1.12 });
  }

  // 'T' (width 1.56, height 2.3)
  {
    const s = new THREE.Shape();
    s.moveTo(0, 1.86);
    s.lineTo(0, 2.3);
    s.lineTo(1.56, 2.3);
    s.lineTo(1.56, 1.86);
    s.lineTo(1.02, 1.86);
    s.lineTo(1.02, 0);
    s.lineTo(0.54, 0);
    s.lineTo(0.54, 1.86);
    s.closePath();
    glyphs.push({ shape: s, offsetX: 0.05 });
  }

  // 'G' (width 1.68, height 2.3)
  {
    const s = new THREE.Shape();
    s.moveTo(1.62, 1.68);
    s.lineTo(1.18, 1.68);
    s.quadraticCurveTo(1.08, 1.9, 0.84, 1.9);
    s.quadraticCurveTo(0.46, 1.9, 0.46, 1.15);
    s.quadraticCurveTo(0.46, 0.42, 0.86, 0.42);
    s.quadraticCurveTo(1.18, 0.42, 1.22, 0.78);
    s.lineTo(0.86, 0.78);
    s.lineTo(0.86, 1.16);
    s.lineTo(1.66, 1.16);
    s.lineTo(1.66, 0);
    s.lineTo(1.32, 0);
    s.lineTo(1.28, 0.22);
    s.quadraticCurveTo(1.06, -0.04, 0.78, -0.04);
    s.quadraticCurveTo(0.0, -0.04, 0.0, 1.15);
    s.quadraticCurveTo(0.0, 2.34, 0.84, 2.34);
    s.quadraticCurveTo(1.48, 2.34, 1.62, 1.68);
    s.closePath();
    glyphs.push({ shape: s, offsetX: 1.82 });
  }

  return glyphs;
}

export function IceMonument3D({ iceMaterial, snowMaterial }: IceMonument3DProps) {
  const monumentZ = 65.2;
  const monumentX = 2.45;
  const baseGroundY = Math.max(41.65, getMountainHeight(monumentX, monumentZ) + 0.65);

  const letterGeometries = useMemo(() => {
    const defs = buildPolTGGlyphShapes();
    return defs.map((d) => {
      const geo = new THREE.ExtrudeGeometry(d.shape, {
        depth: 0.62,
        bevelEnabled: true,
        bevelThickness: 0.11,
        bevelSize: 0.08,
        bevelSegments: 4,
        curveSegments: 18,
      });
      geo.translate(d.offsetX, 0, -0.31);
      return geo;
    });
  }, []);

  useEffect(() => {
    return () => {
      letterGeometries.forEach((g) => g.dispose());
    };
  }, [letterGeometries]);

  return (
    <group
      position={[monumentX, baseGroundY, monumentZ]}
      rotation={[0, Math.PI - 0.72, 0]}
      scale={1.68}
    >
      {/* Sculpted Snow Ridge Plinth anchoring the 3D Ice Letters high & unobstructed on the summit peak */}
      <mesh position={[-0.35, -0.35, 0]} scale={[5.2, 1.05, 1.65]} material={snowMaterial} receiveShadow>
        <sphereGeometry args={[1, 20, 12]} />
      </mesh>

      {/* Beveled 3D Refractive Glacial Ice Letters: "Pol TG" */}
      {letterGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo} material={iceMaterial} castShadow receiveShadow />
      ))}

      {/* Subtle Glacial Internal Sky Glow highlighting ice bevels */}
      <pointLight position={[-0.4, 1.6, -1.2]} color="#bae6fd" intensity={8} distance={14} />
    </group>
  );
}
