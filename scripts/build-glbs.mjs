import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    onloadend = null;
    onload = null;
    onerror = null;
    result = null;
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onloadend) this.onloadend({ target: this });
          if (this.onload) this.onload({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (this.onloadend) this.onloadend({ target: this });
      });
    }
  };
}

const outDir = path.resolve(process.cwd(), 'public', 'models');
fs.mkdirSync(outDir, { recursive: true });

function exportGlb(root, filename) {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      root,
      (result) => {
        const buf = Buffer.from(result);
        const dest = path.join(outDir, filename);
        fs.writeFileSync(dest, buf);
        console.log(`Generated ${filename}: ${(buf.byteLength / 1024).toFixed(1)} KB`);
        resolve(dest);
      },
      reject,
      { binary: true, onlyVisible: false }
    );
  });
}

function rockerLiftAtX(vx, contactX) {
  const ax = Math.abs(vx);
  if (ax > contactX - 0.04) {
    const tipU = Math.min(1, (ax - (contactX - 0.04)) / 0.25);
    return tipU * tipU * 0.075;
  }
  const camU = 1 - Math.pow(ax / contactX, 2);
  return camU * 0.007;
}

function createRockeredBoardGeometry(length = 1.64, width = 0.31, thickness = 0.018) {
  const halfL = length * 0.5;
  const halfW = width * 0.5;
  const waist = halfW * 0.87;
  const contactX = halfL - 0.21;

  const shape = new THREE.Shape();
  shape.moveTo(-contactX, -halfW);
  shape.quadraticCurveTo(0, -waist, contactX, -halfW);
  shape.bezierCurveTo(halfL + 0.03, -halfW * 0.9, halfL + 0.03, halfW * 0.9, contactX, halfW);
  shape.quadraticCurveTo(0, waist, -contactX, halfW);
  shape.bezierCurveTo(-halfL - 0.03, halfW * 0.9, -halfL - 0.03, -halfW * 0.9, -contactX, -halfW);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    pos.setY(i, vy + rockerLiftAtX(vx, contactX));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured Planar-UV Underside Base Surface so "PORTFOLIO" maps crisply across the bottom of the board!
 */
function createBoardUndersideGraphicGeometry(length = 1.54, width = 0.28) {
  const contactX = 1.64 * 0.5 - 0.21;
  const geo = new THREE.PlaneGeometry(length, width, 28, 4);
  // Rotate +PI/2 around X so normal faces -Y (downward underside of board!)
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    // Taper width subtly along waist/tips to stay inside steel edge
    const ax = Math.abs(vx) / (length * 0.5);
    const taper = ax > 0.78 ? Math.cos(((ax - 0.78) / 0.22) * Math.PI * 0.36) : 0.89 + ax * 0.1;
    pos.setZ(i, vz * taper);
    pos.setY(i, rockerLiftAtX(vx, contactX) - 0.0045);

    // Flip U/V so when toe-edge (+Z) rolls UP toward rider's grab hand, "PORTFOLIO" reads upright left-to-right!
    const uCoord = 1.0 - (vx / length + 0.5);
    const vCoord = vz / width + 0.5;
    uv.setXY(i, uCoord, vCoord);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildBindingAndBoot(namePrefix, stanceAngleRad, mats) {
  const group = new THREE.Group();
  group.name = namePrefix;
  group.rotation.y = stanceAngleRad;

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.016, 18), mats.bindingMat);
  disc.position.y = 0.01;
  const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.27), mats.bindingMat);
  baseplate.position.set(0, 0.014, 0.01);

  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.23), mats.bindingMat);
  railL.position.set(-0.078, 0.045, -0.01);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.23), mats.bindingMat);
  railR.position.set(0.078, 0.045, -0.01);

  const highback = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.084, 0.23, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    mats.bindingMat
  );
  highback.rotation.y = Math.PI;
  highback.rotation.x = 0.21;
  highback.position.set(0, 0.145, -0.045);

  const bootGroup = new THREE.Group();
  bootGroup.name = `${namePrefix}_Boot`;
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.032, 0.275), mats.soleMat);
  sole.position.set(0, 0.036, 0.018);

  const footLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.13, 8, 16), mats.bootMat);
  footLower.rotation.x = Math.PI / 2;
  footLower.position.set(0, 0.082, 0.024);

  const ankleCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.17, 16), mats.bootMat);
  ankleCuff.rotation.x = 0.12;
  ankleCuff.position.set(0, 0.165, -0.022);

  const ankleStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.076, 0.018, 10, 20, Math.PI * 1.05),
    mats.strapMat
  );
  ankleStrap.rotation.x = -Math.PI * 0.22;
  ankleStrap.position.set(0, 0.132, 0.005);

  const toeStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.014, 8, 18, Math.PI * 1.05),
    mats.strapMat
  );
  toeStrap.rotation.x = -Math.PI * 0.38;
  toeStrap.position.set(0, 0.078, 0.098);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.036), mats.steelMat);
  buckle.position.set(0.076, 0.125, 0.015);

  const ankleTarget = new THREE.Object3D();
  ankleTarget.name = `${namePrefix}_AnkleSocket`;
  ankleTarget.position.set(0, 0.22, -0.03);

  bootGroup.add(sole, footLower, ankleCuff, ankleStrap, toeStrap, buckle, ankleTarget);
  group.add(disc, baseplate, railL, railR, highback, bootGroup);
  return group;
}

function buildSnowboarderModel() {
  const root = new THREE.Group();
  root.name = 'SnowboarderRoot';

  const mats = {
    // Matte-velvet charcoal stickman tag (replaced at runtime with normal-mapped matte neoprene!)
    stickmanMat: new THREE.MeshStandardMaterial({
      name: 'PBR_MATTE_STICKMAN',
      color: '#181b22',
      roughness: 0.78,
      metalness: 0.02,
    }),
    boardTopMat: new THREE.MeshStandardMaterial({
      color: '#111622',
      roughness: 0.32,
      metalness: 0.25,
    }),
    boardBaseMat: new THREE.MeshStandardMaterial({
      name: 'PBR_BOARD_PORTFOLIO_BASE',
      color: '#ffffff',
      roughness: 0.25,
      metalness: 0.15,
    }),
    boardAccentMat: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.3,
      metalness: 0.5,
    }),
    steelMat: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.88,
    }),
    bindingMat: new THREE.MeshStandardMaterial({
      color: '#1a202c',
      roughness: 0.52,
      metalness: 0.22,
    }),
    strapMat: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.62,
      metalness: 0.1,
    }),
    bootMat: new THREE.MeshStandardMaterial({
      color: '#1e2430',
      roughness: 0.68,
      metalness: 0.06,
    }),
    soleMat: new THREE.MeshStandardMaterial({
      color: '#0a0d14',
      roughness: 0.9,
    }),
    goggleFrameMat: new THREE.MeshStandardMaterial({
      color: '#0c1017',
      roughness: 0.58,
      metalness: 0.12,
    }),
    goggleLensMat: new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      emissive: '#0369a1',
      emissiveIntensity: 0.24,
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
    }),
  };

  const boardRoot = new THREE.Group();
  boardRoot.name = 'BoardRoot';

  const deckMesh = new THREE.Mesh(createRockeredBoardGeometry(1.64, 0.31, 0.018), mats.boardTopMat);
  deckMesh.name = 'SnowboardDeck';
  deckMesh.castShadow = true;

  const baseGraphicMesh = new THREE.Mesh(
    createBoardUndersideGraphicGeometry(1.54, 0.28),
    mats.boardBaseMat
  );
  baseGraphicMesh.name = 'SnowboardBaseGraphic';

  const inlay = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.004, 0.042), mats.boardAccentMat);
  inlay.position.set(0, 0.024, 0);

  const bindingFront = buildBindingAndBoot('BindingFront', 0.26, mats);
  bindingFront.position.set(0.27, 0.018, 0);

  const bindingRear = buildBindingAndBoot('BindingRear', -0.21, mats);
  bindingRear.position.set(-0.27, 0.018, 0);

  boardRoot.add(deckMesh, baseGraphicMesh, inlay, bindingFront, bindingRear);
  root.add(boardRoot);

  // Pelvis & Smooth Matte Torso
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.78, 0);

  const pelvisMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.148, 0.12, 10, 20), mats.stickmanMat);
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const hipFront = new THREE.Object3D();
  hipFront.name = 'HipFront';
  hipFront.position.set(0.13, -0.02, 0.01);
  const hipRear = new THREE.Object3D();
  hipRear.name = 'HipRear';
  hipRear.position.set(-0.13, -0.02, 0.01);
  pelvis.add(hipFront, hipRear);

  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.09, 0);

  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.24, 10, 20), mats.stickmanMat);
  abdomen.position.set(0, 0.14, 0);
  abdomen.castShadow = true;
  spine.add(abdomen);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.27, 0);

  const chestMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.168, 0.25, 12, 24), mats.stickmanMat);
  chestMesh.position.set(0, 0.15, 0);
  chestMesh.castShadow = true;
  chest.add(chestMesh);

  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 0.36, 0);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.13, 16), mats.stickmanMat);
  neckMesh.position.set(0, 0.04, 0);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.245, 32, 32), mats.stickmanMat);
  headSphere.name = 'Head';
  headSphere.position.set(0, 0.25, 0);
  headSphere.castShadow = true;

  const goggleStrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.249, 0.249, 0.07, 32, 1, true),
    mats.goggleFrameMat
  );
  goggleStrap.position.set(0, 0.26, 0);

  const goggleFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.257, 0.257, 0.126, 28, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    mats.goggleFrameMat
  );
  goggleFrame.position.set(0, 0.26, 0.008);

  const goggleLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.262, 0.262, 0.104, 28, 1, false, -Math.PI * 0.29, Math.PI * 0.58),
    mats.goggleLensMat
  );
  goggleLens.name = 'SkiGoggles';
  goggleLens.position.set(0, 0.26, 0.01);

  headPivot.add(neckMesh, headSphere, goggleStrap, goggleFrame, goggleLens);
  chest.add(headPivot);

  function buildArm(sideName, dirX) {
    const shoulder = new THREE.Group();
    shoulder.name = `Shoulder${sideName}`;
    shoulder.position.set(dirX * 0.205, 0.27, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.26, 10, 18), mats.stickmanMat);
    upperArm.position.set(0, -0.14, 0);
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.name = `Elbow${sideName}`;
    elbow.position.set(0, -0.28, 0);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.24, 10, 18), mats.stickmanMat);
    forearm.position.set(0, -0.13, 0);
    forearm.castShadow = true;

    const mitten = new THREE.Group();
    mitten.name = `Hand${sideName}`;
    mitten.position.set(0, -0.27, 0);
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.075, 8, 14), mats.bootMat);
    palm.scale.set(1.05, 1.0, 0.76);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 6, 10), mats.bootMat);
    thumb.position.set(-dirX * 0.045, 0.02, 0.032);
    thumb.rotation.z = dirX * 0.55;
    mitten.add(palm, thumb);

    elbow.add(forearm, mitten);
    shoulder.add(upperArm, elbow);
    return shoulder;
  }

  chest.add(buildArm('Front', 1), buildArm('Rear', -1));
  spine.add(chest);
  pelvis.add(spine);
  root.add(pelvis);

  function buildLegSegment(name, radius, len, withSeatedBoot = false) {
    const seg = new THREE.Group();
    seg.name = name;
    const limb = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, Math.max(0.05, len - radius * 1.05), 10, 20),
      mats.stickmanMat
    );
    limb.rotation.x = Math.PI / 2;
    limb.position.z = len * 0.5;
    limb.castShadow = true;
    seg.add(limb);

    if (withSeatedBoot) {
      const sBoot = new THREE.Group();
      sBoot.name = `${name}_SeatedBoot`;
      sBoot.position.set(0, 0, len);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.25, 0.035), mats.soleMat);
      sole.position.set(0, 0.04, 0.02);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.12, 8, 14), mats.bootMat);
      foot.position.set(0, 0.045, -0.02);
      sBoot.add(sole, foot);
      sBoot.visible = false;
      seg.add(sBoot);
    }
    return seg;
  }

  root.add(
    buildLegSegment('ThighFront', 0.082, 0.40, false),
    buildLegSegment('ShinFront', 0.070, 0.39, true),
    buildLegSegment('ThighRear', 0.082, 0.40, false),
    buildLegSegment('ShinRear', 0.070, 0.39, true)
  );

  return root;
}

/**
 * 360-Viewable Authentic Alpine Log & Stone Ski Hut:
 * - Unmistakable pitched gable timber-and-snow roof with overhanging eaves, crystal icicles, and stone chimney!
 * - Interlocking rounded log-cabin corner timbers & warm glowing windows on ALL 4 exterior walls so a full 360° drone orbit
 *   around the top of the building immediately reads as a cozy luxury alpine ski hut!
 * - Open central French-casement fly-through window on West cliffside balcony wall (x = -4.05, y = 10.4, z = 0)
 * - Rich interior with fireplace, workshop boards, seated stickmen, steaming coffee/cocoa cup, and 16:9 gallery frame!
 */
function buildCliffsideChaletModel() {
  const root = new THREE.Group();
  root.name = 'CliffsideChaletRoot';

  const stoneMat = new THREE.MeshStandardMaterial({ name: 'PBR_STONE', color: '#78716c', roughness: 0.88 });
  const darkTimber = new THREE.MeshStandardMaterial({ name: 'PBR_DARK_TIMBER', color: '#4a2c18', roughness: 0.78 });
  const warmTimber = new THREE.MeshStandardMaterial({ name: 'PBR_WARM_TIMBER', color: '#854d27', roughness: 0.65 });
  const oakFloor = new THREE.MeshStandardMaterial({ name: 'PBR_OAK_FLOOR', color: '#784726', roughness: 0.55 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ name: 'PBR_SNOW', color: '#f1f5f9', roughness: 0.68 });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: '#e0f2fe',
    roughness: 0.1,
    transmission: 0.7,
    ior: 1.31,
  });
  const warmGlassGlow = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.38, metalness: 0.75 });
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: '#fffbeb', roughness: 0.16, clearcoat: 0.75 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: '#3b1909', roughness: 0.28 });
  const stickMat = new THREE.MeshStandardMaterial({
    name: 'PBR_MATTE_STICKMAN',
    color: '#181b22',
    roughness: 0.78,
    metalness: 0.02,
  });
  const goggleMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.06, metalness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.85 });

  // 1. Stone Masonry Ground Story (Y = 4.8 .. 8.6)
  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(7.3, 3.8, 11.3), stoneMat);
  stoneBase.name = 'StoneMasonryBase';
  stoneBase.position.set(-0.4, 6.7, 0);
  root.add(stoneBase);

  for (const wz of [-2.9, 2.9]) {
    const lowWin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.45, 1.75), warmGlassGlow);
    lowWin.position.set(-4.08, 6.85, wz);
    root.add(lowWin);
  }

  // Stacked firewood under balcony overhang
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 8), warmTimber);
      log.rotation.z = Math.PI / 2;
      log.position.set(-4.22, 5.2 + row * 0.22, -0.65 + col * 0.25);
      root.add(log);
    }
  }

  // 2. Wrap-Around Wooden Balcony Deck (West & South cliff views!)
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 12.0), darkTimber);
  balconyDeck.position.set(-4.95, 8.55, 0);
  root.add(balconyDeck);

  const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 12.0), warmTimber);
  railTop.position.set(-5.9, 9.52, 0);
  root.add(railTop);
  for (let pz = -5.7; pz <= 5.7; pz += 1.42) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), darkTimber);
    post.position.set(-5.9, 9.05, pz);
    root.add(post);
  }

  // 3. Upper Log Cabin Walls & Rounded Interlocking Corner Logs (Y = 8.6 .. 13.0)
  const loungeFloor = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.24, 11.2), oakFloor);
  loungeFloor.name = 'LoungeOakFloor';
  loungeFloor.position.set(-0.4, 8.56, 0);
  root.add(loungeFloor);

  const eastBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.5, 11.2), warmTimber);
  eastBackWall.position.set(3.15, 10.85, 0);
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.5, 0.38), darkTimber);
  northWall.position.set(-0.4, 10.85, 5.45);
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.5, 0.38), darkTimber);
  southWall.position.set(-0.4, 10.85, -5.45);
  root.add(eastBackWall, northWall, southWall);

  // Exterior Glowing Windows on North, South & East sides so 360° orbit clearly reads as a warm inhabited ski hut!
  for (const sideSign of [-1, 1]) {
    const gableWin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.65, 0.16), warmGlassGlow);
    gableWin.position.set(-0.4, 10.65, sideSign * 5.62);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.7, 0.22), darkTimber);
    mullionV.position.set(-0.4, 10.65, sideSign * 5.64);
    root.add(gableWin, mullionV);
  }
  for (const ez of [-3.1, 3.1]) {
    const eastWin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.65), warmGlassGlow);
    eastWin.position.set(3.34, 10.65, ez);
    root.add(eastWin);
  }

  // Authentic Stacked Cylindrical Log Courses projecting at all 4 cabin corners!
  for (let ly = 8.85; ly <= 12.85; ly += 0.44) {
    for (const cz of [-5.5, 5.5]) {
      const logX = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 8.1, 10), warmTimber);
      logX.rotation.z = Math.PI / 2;
      logX.position.set(-0.4, ly, cz);
      root.add(logX);
    }
  }

  // West Cliffside Facade (x = -4.05) WITH WIDE OPEN CENTRAL FRENCH-CASEMENT WINDOW (z = -1.65..+1.65, y = 9.0..12.1)
  const westWallNorth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.5, 3.85), warmTimber);
  westWallNorth.position.set(-4.05, 10.85, 3.575);
  const westWallSouth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.5, 3.85), warmTimber);
  westWallSouth.position.set(-4.05, 10.85, -3.575);
  const westSill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 3.35), darkTimber);
  westSill.position.set(-4.05, 8.88, 0);
  const westHeader = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, 3.35), warmTimber);
  westHeader.position.set(-4.05, 12.6, 0);
  root.add(westWallNorth, westWallSouth, westSill, westHeader);

  for (const sideZ of [-3.45, 3.45]) {
    const sidePane = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.05, 2.0), warmGlassGlow);
    sidePane.position.set(-4.05, 10.5, sideZ);
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 2.16), darkTimber);
    trimTop.position.set(-4.05, 11.55, sideZ);
    const trimBot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 2.2), darkTimber);
    trimBot.position.set(-4.05, 9.45, sideZ);
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.47, 2.08, 0.1), darkTimber);
    mullV.position.set(-4.05, 10.5, sideZ);
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.09, 2.05), darkTimber);
    mullH.position.set(-4.05, 10.5, sideZ);
    root.add(sidePane, trimTop, trimBot, mullV, mullH);
  }

  for (const dir of [-1, 1]) {
    const sash = new THREE.Group();
    sash.position.set(-3.92, 10.55, dir * 1.62);
    sash.rotation.y = dir * 0.68;
    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.85, 0.08), darkTimber);
    frameBar.position.x = 0.46;
    sash.add(frameBar);
    root.add(sash);
  }

  // 4. DISTINCT PITCHED A-FRAME GABLE TIMBER ROOF + THICK SCULPTED SNOW BLANKET + ICICLES!
  // Ridge runs North-South along Z (-6.4..+6.4) at local X = -0.4, apex Y = 15.35m!
  const roofPitchAngle = 0.48;
  const slopeWidth = 5.4;

  // Gable Triangular Wall Tympanums (North & South)
  for (const gz of [-5.42, 5.42]) {
    const triShape = new THREE.Shape();
    triShape.moveTo(-4.2, 13.0);
    triShape.lineTo(3.4, 13.0);
    triShape.lineTo(-0.4, 15.15);
    triShape.closePath();
    const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.32, bevelEnabled: false });
    triGeo.translate(0, 0, gz - 0.16);
    root.add(new THREE.Mesh(triGeo, darkTimber));
  }

  // West (-X) & East (+X) Pitched Timber Roof Decks + Thick Pillowed Snow Slabs!
  const roofWestTimber = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth, 0.24, 13.2), darkTimber);
  roofWestTimber.position.set(-2.65, 13.95, 0);
  roofWestTimber.rotation.z = roofPitchAngle;

  const roofEastTimber = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth, 0.24, 13.2), darkTimber);
  roofEastTimber.position.set(1.85, 13.95, 0);
  roofEastTimber.rotation.z = -roofPitchAngle;

  const roofWestSnow = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth + 0.25, 0.36, 13.45), snowRoofMat);
  roofWestSnow.position.set(-2.65, 14.24, 0);
  roofWestSnow.rotation.z = roofPitchAngle;

  const roofEastSnow = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth + 0.25, 0.36, 13.45), snowRoofMat);
  roofEastSnow.position.set(1.85, 14.24, 0);
  roofEastSnow.rotation.z = -roofPitchAngle;

  const ridgeSnowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 13.4, 12), snowRoofMat);
  ridgeSnowCap.rotation.x = Math.PI / 2;
  ridgeSnowCap.position.set(-0.4, 15.36, 0);

  root.add(roofWestTimber, roofEastTimber, roofWestSnow, roofEastSnow, ridgeSnowCap);

  // Glistening Icicles hanging along West Balcony Roof Eave!
  for (let iz = -6.0; iz <= 6.0; iz += 0.65) {
    const icicleLen = 0.32 + (Math.abs(Math.sin(iz * 3.7)) * 0.38);
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.045, icicleLen, 6), icicleMat);
    icicle.rotation.x = Math.PI;
    icicle.position.set(-4.98, 12.72 - icicleLen * 0.5, iz);
    root.add(icicle);
  }

  // Stone Chimney rising proudly out of North-East roof pitch!
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.8, 1.35), stoneMat);
  chimney.name = 'RoofStoneChimney';
  chimney.position.set(1.55, 15.4, 3.8);
  const chimneySnowTrim = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 1.55), snowRoofMat);
  chimneySnowTrim.position.set(1.55, 17.32, 3.8);
  root.add(chimney, chimneySnowTrim);

  // Exposed Interior Scissor Rafter Beams + Hanging Edison Lamps
  for (const bx of [-2.4, -0.4, 1.6]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 10.8), darkTimber);
    beam.position.set(bx, 12.75, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), ironMat);
    cord.position.set(bx, 12.3, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), warmGlassGlow);
    bulb.position.set(bx, 11.85, 0);
    root.add(beam, cord, bulb);
  }

  // 5. Interior Angled Stone Hearth Fireplace (angled +0.42 rad facing directly toward open window & center coffee table!)
  const hearth = new THREE.Group();
  hearth.name = 'InteriorFireplace';
  hearth.position.set(1.25, 8.68, 3.85);
  hearth.rotation.y = 0.42;
  const chimneyBreast = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.4, 1.25), stoneMat);
  chimneyBreast.position.y = 2.2;
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.82), ironMat);
  firebox.position.set(0, 0.68, -0.28);
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 1.45), darkTimber);
  mantle.position.set(0, 1.55, -0.1);
  hearth.add(chimneyBreast, firebox, mantle);
  root.add(hearth);

  // 6. Interior South Architect Drafting Desk + 3 Framed 3D Architectural Blueprint Boards on South Wall!
  const desk = new THREE.Group();
  desk.name = 'WorkshopDraftingArea';
  desk.position.set(-0.4, 8.68, -4.35);
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.35), warmTimber);
  dTop.position.y = 0.98;
  dTop.rotation.x = 0.2;
  const blueprintSheet = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.015, 0.95),
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.45 })
  );
  blueprintSheet.position.set(0, 1.04, 0.02);
  blueprintSheet.rotation.x = 0.2;
  const dLegL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.1), darkTimber);
  dLegL.position.set(-1.0, 0.47, 0);
  const dLegR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.1), darkTimber);
  dLegR.position.set(1.0, 0.47, 0);
  desk.add(dTop, blueprintSheet, dLegL, dLegR);

  for (const px of [-0.95, 0.0, 0.95]) {
    const plaque = new THREE.Group();
    plaque.position.set(px, 2.05, -0.88);
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.06), darkTimber);
    const pPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.84, 0.07),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.18, roughness: 0.4 })
    );
    plaque.add(pFrame, pPaper);
    desk.add(plaque);
  }
  root.add(desk);

  // 7. Cozy Dining Tables, Matte Seated Stickmen & Center Hero Coffee/Cocoa Table!
  const tables = [
    { x: 0.45, z: 2.35, guests: [-0.7, 0.7], hero: false },
    { x: 0.45, z: -2.35, guests: [-0.7, 0.7], hero: false },
    { x: -0.15, z: 0.0, guests: [], hero: true },
  ];

  tables.forEach((tb, idx) => {
    const tg = new THREE.Group();
    tg.name = tb.hero ? 'HeroCocoaTable' : `SideDiningTable_${idx}`;
    tg.position.set(tb.x, 8.68, tb.z);

    const tW = tb.hero ? 1.55 : 1.9;
    const tD = tb.hero ? 1.15 : 1.25;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.1, tD), warmTimber);
    slab.position.y = 0.78;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.76, 0.55), darkTimber);
    ped.position.y = 0.38;
    tg.add(slab, ped);

    if (!tb.hero) {
      for (const bz of [-0.88, 0.88]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.36), darkTimber);
        bench.position.set(0, 0.44, bz);
        tg.add(bench);
      }
      tb.guests.forEach((gz, gIdx) => {
        const guest = new THREE.Group();
        guest.position.set(gIdx === 0 ? -0.32 : 0.32, 0.48, gz);
        guest.rotation.y = gz > 0 ? Math.PI : 0;
        const gTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 8, 16), stickMat);
        gTorso.position.y = 0.32;
        const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 20), stickMat);
        gHead.position.y = 0.74;
        const gVisor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.212, 0.212, 0.088, 20, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
          goggleMat
        );
        gVisor.position.set(0, 0.75, 0.01);
        guest.add(gTorso, gHead, gVisor);
        tg.add(guest);
      });
    }

    const s = tb.hero ? 1.42 : 0.95;
    const mugGroup = new THREE.Group();
    mugGroup.name = tb.hero ? 'HeroCocoaMug' : `TableMug_${idx}`;
    mugGroup.position.set(tb.hero ? 0.12 : 0.25, 0.83, tb.hero ? 0.0 : 0.12);

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.022 * s, 22), ceramicMat);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * s, 0.088 * s, 0.21 * s, 24), ceramicMat);
    cup.position.y = 0.115 * s;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055 * s, 0.014 * s, 8, 16, Math.PI), ceramicMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0, 0.115 * s, 0.102 * s);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.096 * s, 0.096 * s, 0.02, 22), cocoaMat);
    liquid.position.y = 0.212 * s;

    mugGroup.add(saucer, cup, handle, liquid);
    tg.add(mugGroup);
    root.add(tg);
  });

  // 8. East Back Wall Ornate 16:9 Gallery Painting Frame
  const picFrame = new THREE.Group();
  picFrame.name = 'WallPictureFrame';
  picFrame.position.set(2.94, 10.15, 0);
  const fw = 2.88;
  const fh = 1.62;
  const border = 0.14;
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, border, fw + border * 2), darkTimber);
  topBar.position.y = fh * 0.5 + border * 0.5;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, border, fw + border * 2), darkTimber);
  botBar.position.y = -fh * 0.5 - border * 0.5;
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, fh, border), darkTimber);
  leftBar.position.z = -fw * 0.5 - border * 0.5;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, fh, border), darkTimber);
  rightBar.position.z = fw * 0.5 + border * 0.5;

  const sconceArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.08), brassMat);
  sconceArm.position.set(-0.14, fh * 0.5 + 0.26, 0);
  const sconceHood = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 12), brassMat);
  sconceHood.rotation.x = Math.PI / 2;
  sconceHood.position.set(-0.28, fh * 0.5 + 0.24, 0);

  picFrame.add(topBar, botBar, leftBar, rightBar, sconceArm, sconceHood);
  root.add(picFrame);

  return root;
}

function buildAlpinePropsModel() {
  const root = new THREE.Group();
  root.name = 'AlpinePropsRoot';

  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b2313', roughness: 0.92 });
  const needleMat = new THREE.MeshStandardMaterial({ color: '#163828', roughness: 0.86 });
  const snowCapMat = new THREE.MeshStandardMaterial({ name: 'PBR_SNOW', color: '#eef4fc', roughness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.78 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
  const weatheredWoodMat = new THREE.MeshStandardMaterial({ name: 'PBR_WEATHERED_WOOD', color: '#78563c', roughness: 0.82 });

  const spruce = new THREE.Group();
  spruce.name = 'RealisticSpruce';
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.24, 4.6, 8), barkMat);
  trunk.position.y = 2.3;
  spruce.add(trunk);

  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const y = 0.85 + u * 3.7;
    const radius = 1.65 * (1 - u * 0.74);
    const branches = t < 4 ? 7 : 5;

    const core = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.62, 0.95, 7), needleMat);
    core.position.y = y + 0.22;
    spruce.add(core);

    for (let b = 0; b < branches; b++) {
      const ang = (b / branches) * Math.PI * 2 + t * 0.55;
      const frond = new THREE.Group();
      frond.position.set(0, y + 0.18, 0);
      frond.rotation.y = ang;
      frond.rotation.z = -0.38 - (1 - u) * 0.16;

      const foliage = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.34, radius * 1.08, 5), needleMat);
      foliage.rotation.z = -Math.PI / 2;
      foliage.scale.set(1, 1, 0.42);
      foliage.position.x = radius * 0.5;

      const snowPillow = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.27, radius * 0.88, 5), snowCapMat);
      snowPillow.rotation.z = -Math.PI / 2;
      snowPillow.scale.set(1, 1, 0.34);
      snowPillow.position.set(radius * 0.46, 0.08, 0);

      frond.add(foliage, snowPillow);
      spruce.add(frond);
    }
  }
  const crownCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 7), snowCapMat);
  crownCap.position.y = 5.05;
  spruce.add(crownCap);
  root.add(spruce);

  const tower = new THREE.Group();
  tower.name = 'LiftTower';
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 7.2, 10), steelMat);
  mast.position.y = 3.6;
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 0.28), steelMat);
  crossArm.position.y = 7.2;
  const braceL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), steelMat);
  braceL.position.set(-0.9, 6.75, 0);
  braceL.rotation.z = -0.55;
  const braceR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), steelMat);
  braceR.position.set(0.9, 6.75, 0);
  braceR.rotation.z = 0.55;
  for (const sx of [-1.25, 1.25]) {
    const sheaveBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.35), darkSteelMat);
    sheaveBar.position.set(sx, 7.36, 0);
    tower.add(sheaveBar);
  }
  tower.add(mast, crossArm, braceL, braceR);
  root.add(tower);

  const chair = new THREE.Group();
  chair.name = 'LiftChair';
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.24), darkSteelMat);
  const hangerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), steelMat);
  hangerTop.position.set(0, -0.45, 0);
  const bail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), steelMat);
  bail.position.set(0, -0.92, 0);
  const sideBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), steelMat);
  sideBarL.position.set(-0.72, -1.34, 0);
  const sideBarR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), steelMat);
  sideBarR.position.set(0.72, -1.34, 0);
  const seatPad = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.48), darkSteelMat);
  seatPad.position.set(0, -1.74, 0.06);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.44, 0.08), darkSteelMat);
  backrest.position.set(0, -1.48, -0.16);
  chair.add(grip, hangerTop, bail, sideBarL, sideBarR, seatPad, backrest);
  root.add(chair);

  const station = new THREE.Group();
  station.name = 'LiftStation';
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 5.8), weatheredWoodMat);
  deck.position.y = 0.25;
  const hut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 2.8), weatheredWoodMat);
  hut.position.set(-1.1, 1.6, 0.8);
  for (const [px, pz] of [
    [-2.0, -2.5],
    [2.0, -2.5],
    [-2.0, 2.5],
    [2.0, 2.5],
  ]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), weatheredWoodMat);
    col.position.set(px, 1.8, pz);
    station.add(col);
  }
  const stRoofL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 6.4), weatheredWoodMat);
  stRoofL.position.set(-1.15, 3.65, 0);
  stRoofL.rotation.z = 0.35;
  const stRoofR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 6.4), weatheredWoodMat);
  stRoofR.position.set(1.15, 3.65, 0);
  stRoofR.rotation.z = -0.35;
  const stSnowL = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 6.5), snowCapMat);
  stSnowL.position.set(-1.15, 3.8, 0);
  stSnowL.rotation.z = 0.35;
  const stSnowR = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 6.5), snowCapMat);
  stSnowR.position.set(1.15, 3.8, 0);
  stSnowR.rotation.z = -0.35;
  const bullwheel = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 10, 24), darkSteelMat);
  bullwheel.rotation.x = Math.PI / 2;
  bullwheel.position.set(0.5, 3.05, -1.6);
  station.add(deck, hut, stRoofL, stRoofR, stSnowL, stSnowR, bullwheel);
  root.add(station);

  const bench = new THREE.Group();
  bench.name = 'SummitBench';
  for (const sz of [-0.15, 0.05, 0.24]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.07, 0.17), weatheredWoodMat);
    slat.position.set(0, 0.5, sz);
    bench.add(slat);
  }
  for (const by of [0.76, 0.98]) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.17, 0.065), weatheredWoodMat);
    backSlat.position.set(0, by, -0.28);
    backSlat.rotation.x = -0.14;
    bench.add(backSlat);
  }
  for (const lx of [-0.82, 0.82]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.11), weatheredWoodMat);
    legF.position.set(lx, 0.25, 0.2);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), weatheredWoodMat);
    legB.position.set(lx, 0.52, -0.24);
    legB.rotation.x = -0.08;
    bench.add(legF, legB);
  }
  const benchSnow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.08), snowCapMat);
  benchSnow.position.set(0, 1.08, -0.29);
  bench.add(benchSnow);
  root.add(bench);

  return root;
}

await exportGlb(buildSnowboarderModel(), 'snowboarder.glb');
await exportGlb(buildCliffsideChaletModel(), 'chalet.glb');
await exportGlb(buildAlpinePropsModel(), 'alpine_props.glb');
