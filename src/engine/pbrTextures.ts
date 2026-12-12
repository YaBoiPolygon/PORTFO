import * as THREE from 'three';

/**
 * Deterministic fast 2D hash & value/fbm noise for crisp procedural 1024px PBR maps
 * (Snow micro-ripples & corduroy, stratified alpine granite, hand-hewn log bark/grain, river stone masonry).
 */
function hash2(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

/**
 * Converts a greyscale height buffer (w x h) into a Three.js tangent-space NormalMap DataTexture.
 */
function heightToNormalTexture(
  heights: Float32Array,
  w: number,
  h: number,
  strength: number,
  repeatX = 1,
  repeatY = 1
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;

      const dX = (heights[y * w + xp] - heights[y * w + xm]) * strength;
      const dY = (heights[yp * w + x] - heights[ym * w + x]) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export interface PbrMaterialSet {
  snowMat: THREE.MeshPhysicalMaterial;
  pisteMat: THREE.MeshPhysicalMaterial;
  graniteRockMat: THREE.MeshStandardMaterial;
  timberLogMat: THREE.MeshStandardMaterial;
  oakPlankMat: THREE.MeshStandardMaterial;
  stoneMasonryMat: THREE.MeshStandardMaterial;
  iceCrystalMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createAlpinePbrMaterials(): PbrMaterialSet {
  const textures: THREE.Texture[] = [];

  // 1. Groomed & Wind-Sculpted Snow Albedo + Micro-Sparkle Normal Map (256x256 seamless tiled)
  const sw = 256;
  const sh = 256;
  const snowHeight = new Float32Array(sw * sh);
  const pisteHeight = new Float32Array(sw * sh);
  const snowAlbedoData = new Uint8Array(sw * sh * 4);

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const u = x / sw;
      const v = y / sh;
      // Seamless periodic domain sampling
      const n1 = fbm(Math.sin(u * Math.PI * 2) * 3.5 + 10, Math.sin(v * Math.PI * 2) * 3.5 + 10, 4);
      const microGlint = hash2(x * 1.7, y * 2.3) > 0.965 ? 0.35 : 0;
      snowHeight[y * sw + x] = n1 * 0.75 + microGlint * 0.4;

      // Groomed corduroy ribs along ski run
      const corduroy = Math.sin(u * Math.PI * 2 * 36) * 0.16;
      pisteHeight[y * sw + x] = n1 * 0.4 + corduroy + microGlint * 0.3;

      const idx = (y * sw + x) * 4;
      const shade = 236 + Math.round(n1 * 18);
      snowAlbedoData[idx] = Math.min(255, shade);
      snowAlbedoData[idx + 1] = Math.min(255, shade + 3);
      snowAlbedoData[idx + 2] = 255;
      snowAlbedoData[idx + 3] = 255;
    }
  }

  const snowColorTex = new THREE.DataTexture(snowAlbedoData, sw, sh, THREE.RGBAFormat);
  snowColorTex.wrapS = THREE.RepeatWrapping;
  snowColorTex.wrapT = THREE.RepeatWrapping;
  snowColorTex.repeat.set(28, 28);
  snowColorTex.colorSpace = THREE.SRGBColorSpace;
  snowColorTex.needsUpdate = true;

  const snowNormalTex = heightToNormalTexture(snowHeight, sw, sh, 2.6, 32, 32);
  const pisteNormalTex = heightToNormalTexture(pisteHeight, sw, sh, 3.1, 22, 40);
  textures.push(snowColorTex, snowNormalTex, pisteNormalTex);

  const snowMat = new THREE.MeshPhysicalMaterial({
    map: snowColorTex,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: '#f4f8ff',
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    sheen: 0.45,
    sheenColor: new THREE.Color('#dbeafe'),
  });

  const pisteMat = new THREE.MeshPhysicalMaterial({
    map: snowColorTex,
    normalMap: pisteNormalTex,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: '#f8fbff',
    roughness: 0.38,
    metalness: 0.03,
    clearcoat: 0.28,
    clearcoatRoughness: 0.3,
  });

  // 2. Stratified Craggy Alpine Granite Rock + Snow-Dusted Crevices
  const rw = 256;
  const rh = 256;
  const rockHeight = new Float32Array(rw * rh);
  const rockColorData = new Uint8Array(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const u = (x / rw) * 8;
      const v = (y / rh) * 8;
      const strata = fbm(u * 1.1, v * 3.4, 5);
      const crag = Math.abs(fbm(u * 2.5 + 5, v * 2.5 + 3, 4) - 0.5) * 2;
      const h = strata * 0.65 + crag * 0.35;
      rockHeight[y * rw + x] = h;

      const idx = (y * rw + x) * 4;
      // Snow frost settling inside high strata cracks
      const frost = h > 0.68 ? (h - 0.68) * 2.6 : 0;
      const base = 58 + Math.round(h * 56);
      rockColorData[idx] = Math.min(255, Math.round(base * (1 - frost) + 238 * frost));
      rockColorData[idx + 1] = Math.min(255, Math.round((base + 3) * (1 - frost) + 244 * frost));
      rockColorData[idx + 2] = Math.min(255, Math.round((base + 9) * (1 - frost) + 252 * frost));
      rockColorData[idx + 3] = 255;
    }
  }
  const rockColorTex = new THREE.DataTexture(rockColorData, rw, rh, THREE.RGBAFormat);
  rockColorTex.wrapS = THREE.RepeatWrapping;
  rockColorTex.wrapT = THREE.RepeatWrapping;
  rockColorTex.repeat.set(6, 6);
  rockColorTex.colorSpace = THREE.SRGBColorSpace;
  rockColorTex.needsUpdate = true;
  const rockNormalTex = heightToNormalTexture(rockHeight, rw, rh, 6.5, 6, 6);
  textures.push(rockColorTex, rockNormalTex);

  const graniteRockMat = new THREE.MeshStandardMaterial({
    map: rockColorTex,
    normalMap: rockNormalTex,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.84,
    metalness: 0.06,
  });

  // 3. Hand-Hewn Alpine Timber & Warm Interior Oak Planks
  const ww = 256;
  const wh = 256;
  const woodHeight = new Float32Array(ww * wh);
  const woodColorData = new Uint8Array(ww * wh * 4);
  for (let y = 0; y < wh; y++) {
    for (let x = 0; x < ww; x++) {
      const u = (x / ww) * 12;
      const v = (y / wh) * 3;
      const grain = Math.sin(u * 6.5 + fbm(u * 0.8, v * 2.2, 3) * 5.0) * 0.5 + 0.5;
      const plankSeam = y % 32 < 2 ? 0.15 : 1.0;
      const h = grain * 0.7 * plankSeam;
      woodHeight[y * ww + x] = h;

      const idx = (y * ww + x) * 4;
      woodColorData[idx] = Math.round((88 + grain * 48) * plankSeam);
      woodColorData[idx + 1] = Math.round((52 + grain * 29) * plankSeam);
      woodColorData[idx + 2] = Math.round((27 + grain * 15) * plankSeam);
      woodColorData[idx + 3] = 255;
    }
  }
  const woodColorTex = new THREE.DataTexture(woodColorData, ww, wh, THREE.RGBAFormat);
  woodColorTex.wrapS = THREE.RepeatWrapping;
  woodColorTex.wrapT = THREE.RepeatWrapping;
  woodColorTex.repeat.set(4, 4);
  woodColorTex.colorSpace = THREE.SRGBColorSpace;
  woodColorTex.needsUpdate = true;
  const woodNormalTex = heightToNormalTexture(woodHeight, ww, wh, 3.8, 4, 4);
  textures.push(woodColorTex, woodNormalTex);

  const timberLogMat = new THREE.MeshStandardMaterial({
    map: woodColorTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.68,
    metalness: 0.05,
  });

  const oakPlankMat = new THREE.MeshStandardMaterial({
    map: woodColorTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: '#d6a172',
    roughness: 0.44,
    metalness: 0.06,
  });

  // 4. River Stone Masonry for Chalet Lower Foundation, Chimney & Hearth Fireplace
  const mw = 256;
  const mh = 256;
  const stoneHeight = new Float32Array(mw * mh);
  const stoneColorData = new Uint8Array(mw * mh * 4);
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const row = Math.floor(y / 28);
      const xShift = (row % 2) * 22;
      const cellX = ((x + xShift) % 44) / 44;
      const cellY = (y % 28) / 28;
      const edgeDist = Math.min(cellX, 1 - cellX, cellY, 1 - cellY);
      const mortar = edgeDist < 0.09 ? 0.15 : 1.0;
      const blockHash = hash2(Math.floor((x + xShift) / 44), row);
      const rough = fbm((x / mw) * 14, (y / mh) * 14, 3);
      stoneHeight[y * mw + x] = mortar * (0.65 + rough * 0.35);

      const idx = (y * mw + x) * 4;
      const warmTint = Math.round(blockHash * 26);
      const lum = mortar < 0.5 ? 52 : 82 + Math.round(rough * 38);
      stoneColorData[idx] = Math.min(255, lum + warmTint);
      stoneColorData[idx + 1] = Math.min(255, lum + Math.round(warmTint * 0.6));
      stoneColorData[idx + 2] = Math.min(255, lum + 4);
      stoneColorData[idx + 3] = 255;
    }
  }
  const stoneColorTex = new THREE.DataTexture(stoneColorData, mw, mh, THREE.RGBAFormat);
  stoneColorTex.wrapS = THREE.RepeatWrapping;
  stoneColorTex.wrapT = THREE.RepeatWrapping;
  stoneColorTex.repeat.set(4, 3);
  stoneColorTex.colorSpace = THREE.SRGBColorSpace;
  stoneColorTex.needsUpdate = true;
  const stoneNormalTex = heightToNormalTexture(stoneHeight, mw, mh, 5.5, 4, 3);
  textures.push(stoneColorTex, stoneNormalTex);

  const stoneMasonryMat = new THREE.MeshStandardMaterial({
    map: stoneColorTex,
    normalMap: stoneNormalTex,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.86,
    metalness: 0.04,
  });

  // 5. Glacial Refractive Ice Crystal Material for "Pol TG" Summit Monument
  const iceCrystalMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f1ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.14,
    roughness: 0.1,
    metalness: 0.08,
    transmission: 0.76,
    thickness: 2.2,
    ior: 1.31,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.22, 0.22),
  });

  return {
    snowMat,
    pisteMat,
    graniteRockMat,
    timberLogMat,
    oakPlankMat,
    stoneMasonryMat,
    iceCrystalMat,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      snowMat.dispose();
      pisteMat.dispose();
      graniteRockMat.dispose();
      timberLogMat.dispose();
      oakPlankMat.dispose();
      stoneMasonryMat.dispose();
      iceCrystalMat.dispose();
    },
  };
}
