import * as THREE from 'three';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstepLocal(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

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

/**
 * Soft radial Gaussian sprite texture so frozen snow spray, powder mist,
 * and hearth sparks render as photorealistic volumetric particles (zero square quads).
 */
export function createSoftParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.82)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the High-Resolution Custom Die-Cut Snowboard Underside ("PORTFOLIO") Texture
 * so when the rider tweaks his mid-air hero stunt, the bottom of the board reads "PORTFOLIO" crisply!
 */
export function createSnowboardBasePortfolioTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Matte sintered graphite-black base with subtle cyan/ice geometric accent slashes
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#090d14');
  bg.addColorStop(0.5, '#111722');
  bg.addColorStop(1, '#090d14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle nose & tail die-cut speed chevrons
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(45, 0);
  ctx.lineTo(105, 0);
  ctx.lineTo(55, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(965, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(975, 256);
  ctx.lineTo(918, 256);
  ctx.closePath();
  ctx.fill();

  // Crisp Perimeter Rail Pin-Stripe
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 988, 220);

  // Bold Die-Cut White Block Typography: "PORTFOLIO"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 132px "Syne", "Space Grotesk", "Arial Black", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.letterSpacing = '6px';
  ctx.fillText('PORTFOLIO', 514, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an Engraved / Frosted 3D Relief Ice-Face Texture for Giant Falling Ice Blocks
 * so text looks physically chiseled & frozen deep inside translucent glacial ice!
 */
export function createCarvedIceBlockFaceTexture(
  kicker: string,
  headline: string,
  subline: string,
  accentHex = '#bae6fd'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Semi-translucent frosty glacial fracture backdrop
  const bg = ctx.createLinearGradient(0, 0, 1024, 640);
  bg.addColorStop(0, 'rgba(186, 230, 253, 0.32)');
  bg.addColorStop(0.5, 'rgba(125, 211, 252, 0.18)');
  bg.addColorStop(1, 'rgba(224, 242, 254, 0.38)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 640);

  // Diagonal internal ice stress cracks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 40);
  ctx.lineTo(220, 145);
  ctx.lineTo(310, 120);
  ctx.moveTo(940, 560);
  ctx.lineTo(790, 460);
  ctx.lineTo(720, 495);
  ctx.stroke();

  // Frosted Rim Bevel Frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 976, 592);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Kicker chiseled tag
  ctx.font = '800 34px "JetBrains Mono", monospace';
  ctx.fillStyle = accentHex;
  ctx.shadowColor = 'rgba(8, 47, 73, 0.85)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillText(kicker, 512, 145, 920);

  // Deeply Chiseled 3D Bevel Ice Headline (dark ice depth shadow + crisp snow-packed white face!)
  ctx.font = '900 96px "Syne", "Space Grotesk", system-ui, sans-serif';
  ctx.shadowColor = 'rgba(7, 34, 59, 0.95)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(headline, 512, 305, 920);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  ctx.strokeText(headline, 512, 305, 920);

  // Subline packed frost text
  ctx.font = '700 40px "Space Grotesk", system-ui, sans-serif';
  ctx.shadowColor = 'rgba(7, 34, 59, 0.9)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#f0f9ff';
  ctx.fillText(subline, 512, 462, 900);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export interface PbrMaterialSet {
  snowMat: THREE.MeshStandardMaterial;
  pisteMat: THREE.MeshStandardMaterial;
  graniteRockMat: THREE.MeshStandardMaterial;
  timberLogMat: THREE.MeshStandardMaterial;
  warmTimberMat: THREE.MeshStandardMaterial;
  oakPlankMat: THREE.MeshStandardMaterial;
  weatheredWoodMat: THREE.MeshStandardMaterial;
  stoneMasonryMat: THREE.MeshStandardMaterial;
  iceCrystalMat: THREE.MeshPhysicalMaterial;
  matteCharcoalStickmanMat: THREE.MeshPhysicalMaterial;
  boardBasePortfolioMat: THREE.MeshStandardMaterial;
  softParticleTex: THREE.CanvasTexture;
  snowNormalTex: THREE.DataTexture;
  dispose: () => void;
}

export function createAlpinePbrMaterials(): PbrMaterialSet {
  const textures: THREE.Texture[] = [];
  const softParticleTex = createSoftParticleSpriteTexture();
  const boardPortfolioTex = createSnowboardBasePortfolioTexture();
  textures.push(softParticleTex, boardPortfolioTex);

  // 1. High-Definition Wind-Sculpted Alpine Snow (pronounced wind-ripples & micro-grain so bumps & hills read clearly!)
  const sw = 256;
  const sh = 256;
  const snowHeight = new Float32Array(sw * sh);
  const snowAlbedoData = new Uint8Array(sw * sh * 4);
  const fabricHeight = new Float32Array(128 * 128);

  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      fabricHeight[y * 128 + x] = hash2(x * 1.7, y * 1.9) * 0.5 + fbm(x * 0.25, y * 0.25, 2) * 0.5;
    }
  }
  const fabricNormalTex = heightToNormalTexture(fabricHeight, 128, 128, 0.9, 8, 8);
  textures.push(fabricNormalTex);

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const ax = (x / sw) * Math.PI * 2;
      const ay = (y / sh) * Math.PI * 2;
      const nx = Math.cos(ax) * 2.8 + Math.cos(ay) * 0.9 + 12.0;
      const ny = Math.sin(ax) * 2.8 + Math.sin(ay) * 2.6 + 12.0;

      // Multi-scale wind-sastrugi snow drifts + fine powder grain
      const sastrugi = fbm(nx * 1.4, ny * 0.75, 4);
      const grain = hash2(x * 1.3, y * 1.9) * 0.16;
      snowHeight[y * sw + x] = sastrugi * 0.84 + grain;

      const idx = (y * sw + x) * 4;
      // Slightly deeper cool-ivory range (216..248) so sunlit highlights pop instead of clipping at 255!
      const lum = 218 + Math.round(sastrugi * 28);
      snowAlbedoData[idx] = clamp(lum, 0, 250);
      snowAlbedoData[idx + 1] = clamp(lum + 3, 0, 252);
      snowAlbedoData[idx + 2] = clamp(lum + 9, 0, 255);
      snowAlbedoData[idx + 3] = 255;
    }
  }

  const snowColorTex = new THREE.DataTexture(snowAlbedoData, sw, sh, THREE.RGBAFormat);
  snowColorTex.wrapS = THREE.RepeatWrapping;
  snowColorTex.wrapT = THREE.RepeatWrapping;
  snowColorTex.repeat.set(26, 26);
  snowColorTex.colorSpace = THREE.SRGBColorSpace;
  snowColorTex.needsUpdate = true;

  const snowNormalTex = heightToNormalTexture(snowHeight, sw, sh, 2.8, 28, 28);
  textures.push(snowColorTex, snowNormalTex);

  const snowMat = new THREE.MeshStandardMaterial({
    map: snowColorTex,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: '#edf4fc',
    roughness: 0.72,
    metalness: 0.01,
  });

  const pisteMat = new THREE.MeshStandardMaterial({
    map: snowColorTex,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.68, 0.68),
    color: '#f1f6fd',
    roughness: 0.68,
    metalness: 0.01,
  });

  // Matte-Velvet Charcoal Neoprene Material for Stickman (ZERO weird glossy oil/plastic reflection!)
  const matteCharcoalStickmanMat = new THREE.MeshPhysicalMaterial({
    color: '#181b22',
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.78,
    metalness: 0.02,
    clearcoat: 0.0,
    sheen: 0.28,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color('#64748b'),
    envMapIntensity: 0.35,
  });

  const boardBasePortfolioMat = new THREE.MeshStandardMaterial({
    map: boardPortfolioTex,
    roughness: 0.24,
    metalness: 0.18,
  });

  // 2. Stratified Craggy Alpine Granite Rock + Frost Crevices
  const rw = 256;
  const rh = 256;
  const rockHeight = new Float32Array(rw * rh);
  const rockColorData = new Uint8Array(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const u = (x / rw) * 7;
      const v = (y / rh) * 7;
      const strata = fbm(u * 1.1, v * 3.1, 5);
      const crag = Math.abs(fbm(u * 2.4 + 5, v * 2.4 + 3, 4) - 0.5) * 2;
      const h = strata * 0.65 + crag * 0.35;
      rockHeight[y * rw + x] = h;

      const idx = (y * rw + x) * 4;
      const frost = h > 0.68 ? (h - 0.68) * 2.5 : 0;
      const base = 54 + Math.round(h * 56);
      rockColorData[idx] = Math.min(255, Math.round(base * (1 - frost) + 232 * frost));
      rockColorData[idx + 1] = Math.min(255, Math.round((base + 3) * (1 - frost) + 239 * frost));
      rockColorData[idx + 2] = Math.min(255, Math.round((base + 8) * (1 - frost) + 248 * frost));
      rockColorData[idx + 3] = 255;
    }
  }
  const rockColorTex = new THREE.DataTexture(rockColorData, rw, rh, THREE.RGBAFormat);
  rockColorTex.wrapS = THREE.RepeatWrapping;
  rockColorTex.wrapT = THREE.RepeatWrapping;
  rockColorTex.repeat.set(4, 4);
  rockColorTex.colorSpace = THREE.SRGBColorSpace;
  rockColorTex.needsUpdate = true;
  const rockNormalTex = heightToNormalTexture(rockHeight, rw, rh, 5.6, 4, 4);
  textures.push(rockColorTex, rockNormalTex);

  const graniteRockMat = new THREE.MeshStandardMaterial({
    map: rockColorTex,
    normalMap: rockNormalTex,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.86,
    metalness: 0.05,
  });

  // 3. Hand-Hewn Alpine Log Walls, Oak Planks & Weathered Wood
  const ww = 256;
  const wh = 256;
  const woodHeight = new Float32Array(ww * wh);
  const darkWoodData = new Uint8Array(ww * wh * 4);
  const warmOakData = new Uint8Array(ww * wh * 4);
  const floorPlankData = new Uint8Array(ww * wh * 4);

  for (let y = 0; y < wh; y++) {
    const plankIdx = Math.floor(y / 42);
    const plankTone = (hash2(plankIdx, 7) - 0.5) * 18;
    const isGroove = y % 42 === 0;

    for (let x = 0; x < ww; x++) {
      const u = (x / ww) * 3.0;
      const v = (y / wh) * 18.0;
      const fiber = Math.sin(v * 3.2 + fbm(u * 2.1, v * 0.7, 3) * 4.2) * 0.5 + 0.5;
      const fine = fbm(u * 12, v * 2.5, 2) * 0.25;
      const gVal = clamp(fiber * 0.78 + fine, 0, 1);

      woodHeight[y * ww + x] = isGroove ? 0.08 : gVal;
      const idx = (y * ww + x) * 4;

      darkWoodData[idx] = Math.round(58 + gVal * 34);
      darkWoodData[idx + 1] = Math.round(35 + gVal * 21);
      darkWoodData[idx + 2] = Math.round(19 + gVal * 11);
      darkWoodData[idx + 3] = 255;

      warmOakData[idx] = Math.round(116 + gVal * 48);
      warmOakData[idx + 1] = Math.round(70 + gVal * 30);
      warmOakData[idx + 2] = Math.round(37 + gVal * 17);
      warmOakData[idx + 3] = 255;

      const grooveMult = isGroove ? 0.42 : 1.0;
      floorPlankData[idx] = Math.round(clamp(110 + plankTone + gVal * 36, 30, 220) * grooveMult);
      floorPlankData[idx + 1] = Math.round(clamp(69 + plankTone * 0.7 + gVal * 23, 20, 180) * grooveMult);
      floorPlankData[idx + 2] = Math.round(clamp(39 + plankTone * 0.4 + gVal * 13, 12, 140) * grooveMult);
      floorPlankData[idx + 3] = 255;
    }
  }

  const makeWoodTex = (arr: Uint8Array<ArrayBuffer>, rx: number, ry: number) => {
    const t = new THREE.DataTexture(arr, ww, wh, THREE.RGBAFormat);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    textures.push(t);
    return t;
  };

  const darkWoodTex = makeWoodTex(darkWoodData, 2, 2);
  const warmWoodTex = makeWoodTex(warmOakData, 2, 3);
  const floorPlankTex = makeWoodTex(floorPlankData, 3, 5);
  const woodNormalTex = heightToNormalTexture(woodHeight, ww, wh, 2.5, 3, 4);
  textures.push(woodNormalTex);

  const timberLogMat = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.78,
    metalness: 0.04,
  });

  const warmTimberMat = new THREE.MeshStandardMaterial({
    map: warmWoodTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.66,
    metalness: 0.04,
  });

  const oakPlankMat = new THREE.MeshStandardMaterial({
    map: floorPlankTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.58,
    metalness: 0.04,
  });

  const weatheredWoodMat = new THREE.MeshStandardMaterial({
    map: warmWoodTex,
    normalMap: woodNormalTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: '#b89f8a',
    roughness: 0.86,
    metalness: 0.03,
  });

  // 4. Organic River-Stone Masonry
  const mw = 256;
  const mh = 256;
  const stoneHeight = new Float32Array(mw * mh);
  const stoneColorData = new Uint8Array(mw * mh * 4);
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const warpX = x + fbm((x / mw) * 6, (y / mh) * 6, 2) * 18;
      const warpY = y + fbm((x / mw) * 6 + 9, (y / mh) * 6 + 4, 2) * 12;
      const row = Math.floor(warpY / 32);
      const xShift = (row % 2) * 24;
      const cellX = ((((warpX + xShift) % 48) + 48) % 48) / 48;
      const cellY = (((warpY % 32) + 32) % 32) / 32;
      const edgeDist = Math.min(cellX, 1 - cellX, cellY, 1 - cellY);
      const mortar = smoothstepLocal(0.04, 0.14, edgeDist);
      const blockSeed = hash2(Math.floor((warpX + xShift) / 48), row);
      const rough = fbm((x / mw) * 14, (y / mh) * 14, 3);
      stoneHeight[y * mw + x] = mortar * (0.62 + rough * 0.38);

      const idx = (y * mw + x) * 4;
      const warmTint = Math.round(blockSeed * 28);
      const lum = Math.round(48 * (1 - mortar) + (86 + rough * 42) * mortar);
      stoneColorData[idx] = Math.min(255, lum + Math.round(warmTint * mortar));
      stoneColorData[idx + 1] = Math.min(255, lum + Math.round(warmTint * 0.55 * mortar));
      stoneColorData[idx + 2] = Math.min(255, lum + 4);
      stoneColorData[idx + 3] = 255;
    }
  }
  const stoneColorTex = new THREE.DataTexture(stoneColorData, mw, mh, THREE.RGBAFormat);
  stoneColorTex.wrapS = THREE.RepeatWrapping;
  stoneColorTex.wrapT = THREE.RepeatWrapping;
  stoneColorTex.repeat.set(3, 3);
  stoneColorTex.colorSpace = THREE.SRGBColorSpace;
  stoneColorTex.needsUpdate = true;
  const stoneNormalTex = heightToNormalTexture(stoneHeight, mw, mh, 5.2, 3, 3);
  textures.push(stoneColorTex, stoneNormalTex);

  const stoneMasonryMat = new THREE.MeshStandardMaterial({
    map: stoneColorTex,
    normalMap: stoneNormalTex,
    normalScale: new THREE.Vector2(1.08, 1.08),
    roughness: 0.88,
    metalness: 0.04,
  });

  // 5. Glacial Refractive Ice Crystal Material
  const iceCrystalMat = new THREE.MeshPhysicalMaterial({
    color: '#cceeff',
    emissive: '#0284c7',
    emissiveIntensity: 0.14,
    roughness: 0.11,
    metalness: 0.05,
    transmission: 0.74,
    thickness: 2.2,
    ior: 1.31,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.32, 0.32),
  });

  return {
    snowMat,
    pisteMat,
    graniteRockMat,
    timberLogMat,
    warmTimberMat,
    oakPlankMat,
    weatheredWoodMat,
    stoneMasonryMat,
    iceCrystalMat,
    matteCharcoalStickmanMat,
    boardBasePortfolioMat,
    softParticleTex,
    snowNormalTex,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      snowMat.dispose();
      pisteMat.dispose();
      graniteRockMat.dispose();
      timberLogMat.dispose();
      warmTimberMat.dispose();
      oakPlankMat.dispose();
      weatheredWoodMat.dispose();
      stoneMasonryMat.dispose();
      iceCrystalMat.dispose();
      matteCharcoalStickmanMat.dispose();
      boardBasePortfolioMat.dispose();
    },
  };
}
