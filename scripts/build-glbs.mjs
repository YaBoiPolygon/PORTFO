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

/**
 * Builds a rockered twin-tip custom snowboard geometry (length 1.62m along X, width 0.31m along Z)
 * with smooth upturned Bezier nose & tail and stainless steel edge wrap.
 */
function createRockeredBoardGeometry(length = 1.62, width = 0.305, thickness = 0.018) {
  const halfL = length * 0.5;
  const halfW = width * 0.5;
  const shape = new THREE.Shape();

  // Twin-tip sidecut waist (narrower 0.265m waist at x=0 flaring to 0.305m at contact points)
  const waist = halfW * 0.87;
  const contactX = halfL - 0.21;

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

  // Rotate flat into XZ plane (extrusion along +Y)
  geo.rotateX(-Math.PI / 2);

  // Deform vertices for realistic camber underfoot + smooth upturned tip/tail rocker!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const ax = Math.abs(vx);
    let lift = 0;
    if (ax > contactX - 0.04) {
      const tipU = Math.min(1, (ax - (contactX - 0.04)) / 0.25);
      lift = tipU * tipU * 0.075;
    } else {
      // Subtle positive camber arch between bindings
      const camU = 1 - Math.pow(ax / contactX, 2);
      lift = camU * 0.007;
    }
    pos.setY(i, vy + lift);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one detailed Snowboard Binding + Contoured Snowboard Boot locked inside it!
 */
function buildBindingAndBoot(namePrefix, stanceAngleRad, mats) {
  const group = new THREE.Group();
  group.name = namePrefix;
  group.rotation.y = stanceAngleRad;

  // Baseplate + Mounting Disc
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.016, 18), mats.bindingMat);
  disc.position.y = 0.01;
  const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.27), mats.bindingMat);
  baseplate.position.set(0, 0.014, 0.01);

  // Left & Right Sidewall Heel-Cup Rails
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.23), mats.bindingMat);
  railL.position.set(-0.078, 0.045, -0.01);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.23), mats.bindingMat);
  railR.position.set(0.078, 0.045, -0.01);

  // Ergonomic Curved Highback (angled forward +13 deg behind calf)
  const highback = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.084, 0.23, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    mats.bindingMat
  );
  highback.rotation.y = Math.PI;
  highback.rotation.x = 0.21;
  highback.position.set(0, 0.145, -0.045);

  // Sculpted Contoured Snowboard Boot (sole + rounded toe box + upper ankle cuff)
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

  // Padded Ankle Strap + Toe Cap Strap + Metallic Buckles wrapping tightly over the boot!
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

  // Ankle IK Target Socket at top center of boot cuff!
  const ankleTarget = new THREE.Object3D();
  ankleTarget.name = `${namePrefix}_AnkleSocket`;
  ankleTarget.position.set(0, 0.22, -0.03);

  bootGroup.add(sole, footLower, ankleCuff, ankleStrap, toeStrap, buckle, ankleTarget);
  group.add(disc, baseplate, railL, railR, highback, bootGroup);
  return group;
}

/**
 * Builds the Full Articulated High-Segment Snowboarder Rig:
 * - BoardRoot -> SnowboardDeck + BindingL (+15 deg) + BindingR (-12 deg)
 * - Pelvis -> Spine -> Chest -> Neck -> Head + Panoramic Iridescent Ski Goggles
 * - Full 2-segment Arms (Shoulder -> UpperArm -> Elbow -> Forearm -> Sculpted Mitten)
 * - Full 2-segment IK Legs (UpperLegL, LowerLegL, UpperLegR, LowerLegR) with seamless spherical joints!
 */
function buildSnowboarderModel() {
  const root = new THREE.Group();
  root.name = 'SnowboarderRoot';

  const mats = {
    obsidianMat: new THREE.MeshPhysicalMaterial({
      color: '#10141c',
      roughness: 0.2,
      metalness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    }),
    boardTopMat: new THREE.MeshPhysicalMaterial({
      color: '#0c111b',
      roughness: 0.14,
      metalness: 0.55,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
    boardAccentMat: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.22,
      metalness: 0.75,
    }),
    steelMat: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.18,
      metalness: 0.94,
    }),
    bindingMat: new THREE.MeshStandardMaterial({
      color: '#181e29',
      roughness: 0.34,
      metalness: 0.45,
    }),
    strapMat: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.48,
      metalness: 0.2,
    }),
    bootMat: new THREE.MeshStandardMaterial({
      color: '#171d28',
      roughness: 0.52,
      metalness: 0.12,
    }),
    soleMat: new THREE.MeshStandardMaterial({
      color: '#090c12',
      roughness: 0.85,
    }),
    goggleFrameMat: new THREE.MeshStandardMaterial({
      color: '#0b0f17',
      roughness: 0.4,
      metalness: 0.3,
    }),
    goggleLensMat: new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      emissive: '#0369a1',
      emissiveIntensity: 0.28,
      roughness: 0.05,
      metalness: 0.95,
      clearcoat: 1.0,
    }),
  };

  // 1. BoardRoot (sits flush on snow at y=0)
  const boardRoot = new THREE.Group();
  boardRoot.name = 'BoardRoot';

  const deckMesh = new THREE.Mesh(createRockeredBoardGeometry(1.62, 0.305, 0.018), mats.boardTopMat);
  deckMesh.name = 'SnowboardDeck';
  deckMesh.castShadow = true;

  // Subtle metallic centerline inlay stripe
  const inlay = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.004, 0.045), mats.boardAccentMat);
  inlay.position.set(0, 0.024, 0);

  // Left (Front +X or -X: rider faces +Z torso front / +X nose! Let's make +X nose = regular stance facing +Z toe edge!)
  // Wait: if board length is along X (+X = nose, -X = tail), then toe-side edge is +Z and heel-side edge is -Z!
  const bindingFront = buildBindingAndBoot('BindingFront', 0.26, mats); // +15 deg front foot at x = +0.27
  bindingFront.position.set(0.27, 0.018, 0);

  const bindingRear = buildBindingAndBoot('BindingRear', -0.21, mats); // -12 deg rear foot at x = -0.27
  bindingRear.position.set(-0.27, 0.018, 0);

  boardRoot.add(deckMesh, inlay, bindingFront, bindingRear);
  root.add(boardRoot);

  // 2. Pelvis & Upper Body Hierarchy
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.78, 0);

  const pelvisMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.12, 10, 20), mats.obsidianMat);
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Hip sockets for 2-Bone Leg IK
  const hipFront = new THREE.Object3D();
  hipFront.name = 'HipFront';
  hipFront.position.set(0.13, -0.02, 0.01);
  const hipRear = new THREE.Object3D();
  hipRear.name = 'HipRear';
  hipRear.position.set(-0.13, -0.02, 0.01);
  pelvis.add(hipFront, hipRear);

  // Spine -> Chest
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.09, 0);

  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 10, 20), mats.obsidianMat);
  abdomen.position.set(0, 0.14, 0);
  abdomen.castShadow = true;
  spine.add(abdomen);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.28, 0);

  const chestMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.168, 0.24, 12, 24), mats.obsidianMat);
  chestMesh.position.set(0, 0.15, 0);
  chestMesh.castShadow = true;
  chest.add(chestMesh);

  // Neck & Head + Wrap-Around Curved Panoramic Ski Goggles!
  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 0.36, 0);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.12, 16), mats.obsidianMat);
  neckMesh.position.set(0, 0.04, 0);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.245, 32, 32), mats.obsidianMat);
  headSphere.name = 'Head';
  headSphere.position.set(0, 0.25, 0);
  headSphere.castShadow = true;

  // Curved Panoramic Goggles hugging front (+Z) of HeadSphere!
  const goggleStrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.249, 0.249, 0.072, 32, 1, true),
    mats.goggleFrameMat
  );
  goggleStrap.position.set(0, 0.26, 0);

  const goggleFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.258, 0.258, 0.128, 28, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    mats.goggleFrameMat
  );
  goggleFrame.position.set(0, 0.26, 0.008);

  const goggleLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.263, 0.263, 0.106, 28, 1, false, -Math.PI * 0.29, Math.PI * 0.58),
    mats.goggleLensMat
  );
  goggleLens.name = 'SkiGoggles';
  goggleLens.position.set(0, 0.26, 0.01);

  headPivot.add(neckMesh, headSphere, goggleStrap, goggleFrame, goggleLens);
  chest.add(headPivot);

  // Helper for Two-Segment Articulated Arm (Shoulder -> UpperArm -> Elbow -> Forearm -> Sculpted Mitten)
  function buildArm(sideName, dirX) {
    const shoulder = new THREE.Group();
    shoulder.name = `Shoulder${sideName}`;
    shoulder.position.set(dirX * 0.21, 0.27, 0);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 16), mats.obsidianMat);
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.25, 8, 16), mats.obsidianMat);
    upperArm.position.set(0, -0.15, 0);
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.name = `Elbow${sideName}`;
    elbow.position.set(0, -0.29, 0);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 16), mats.obsidianMat);
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.23, 8, 16), mats.obsidianMat);
    forearm.position.set(0, -0.14, 0);
    forearm.castShadow = true;

    // Sculpted Winter Mitten + Thumb
    const mitten = new THREE.Group();
    mitten.name = `Hand${sideName}`;
    mitten.position.set(0, -0.28, 0);
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.075, 8, 14), mats.bootMat);
    palm.scale.set(1.05, 1.0, 0.76);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 6, 10), mats.bootMat);
    thumb.position.set(-dirX * 0.045, 0.02, 0.032);
    thumb.rotation.z = dirX * 0.55;
    mitten.add(palm, thumb);

    elbow.add(elbowBall, forearm, mitten);
    shoulder.add(shoulderBall, upperArm, elbow);
    return shoulder;
  }

  chest.add(buildArm('Front', 1), buildArm('Rear', -1));
  spine.add(chest);
  pelvis.add(spine);
  root.add(pelvis);

  // 3. Two-Bone IK Leg Segments (positioned dynamically in world/root space each frame by IK solver!)
  function buildLegSegment(name, radiusTop, radiusBot, len) {
    const seg = new THREE.Group();
    seg.name = name;
    // Pivot at origin (0,0,0), extending along +Z of segment so lookAt() aims bone directly at target!
    const jointSphere = new THREE.Mesh(new THREE.SphereGeometry(radiusTop * 1.02, 16, 16), mats.obsidianMat);
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusBot, radiusTop, len, 18),
      mats.obsidianMat
    );
    limb.rotation.x = Math.PI / 2;
    limb.position.z = len * 0.5;
    limb.castShadow = true;
    seg.add(jointSphere, limb);
    return seg;
  }

  // Thigh = 0.40m, Shin = 0.39m
  root.add(
    buildLegSegment('ThighFront', 0.088, 0.074, 0.40),
    buildLegSegment('ShinFront', 0.074, 0.062, 0.39),
    buildLegSegment('ThighRear', 0.088, 0.074, 0.40),
    buildLegSegment('ShinRear', 0.074, 0.062, 0.39)
  );

  return root;
}

/**
 * Builds the 2-Story Cliffside Built-In Alpine Timber & Stone Lodge
 * matching uploaded reference map:
 * - Centered at local origin (placed at world X=+5.5, Y=0, Z=-18.0)
 * - Ground floor stone masonry (Y=5.0..8.6)
 * - Upper story lounge (Y=8.6..13.2) with cantilevered wooden balcony facing -X (X=-4.15),
 *   glowing multi-pane windows & wide open central casement window at X=-4.05 (world X=+1.45, Z=-18.0)
 * - Cozy tables, seated stickmen, fireplace, workshop desk, steaming COR cocoa cup, and 16:9 gallery frame!
 */
function buildCliffsideChaletModel() {
  const root = new THREE.Group();
  root.name = 'CliffsideChaletRoot';

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#68625c', roughness: 0.88 });
  const darkTimber = new THREE.MeshStandardMaterial({ color: '#432714', roughness: 0.78 });
  const warmTimber = new THREE.MeshStandardMaterial({ color: '#784726', roughness: 0.65 });
  const oakFloor = new THREE.MeshStandardMaterial({ color: '#6b3e20', roughness: 0.52 });
  const warmGlassGlow = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.15,
    roughness: 0.2,
    transparent: true,
    opacity: 0.75,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.35, metalness: 0.8 });
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: '#fffbeb', roughness: 0.14, clearcoat: 0.85 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: '#3b1909', roughness: 0.28 });
  const stickMat = new THREE.MeshPhysicalMaterial({
    color: '#11161f',
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.65,
  });
  const goggleMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.08,
    metalness: 0.92,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.85 });

  // Local coords relative to (5.5, 0, -18.0):
  // West cliffside facade at local x = -4.05 (world X = +1.45)
  // East back picture wall at local x = +3.05 (world X = +8.55)
  // North hearth wall at local z = +5.4 (world Z = -12.6)
  // South workshop wall at local z = -5.4 (world Z = -23.4)

  // 1. Lower Story Stone Masonry Cliff Base (Y = 4.8 .. 8.6)
  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, 11.2), stoneMat);
  stoneBase.name = 'StoneMasonryBase';
  stoneBase.position.set(-0.45, 6.7, 0);
  stoneBase.castShadow = true;
  stoneBase.receiveShadow = true;
  root.add(stoneBase);

  // Lower Story Glowing Entry Windows + Stacked Firewood Alcove facing -X
  for (const wz of [-2.8, 2.8]) {
    const lowWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 1.8), warmGlassGlow);
    lowWin.position.set(-4.08, 6.8, wz);
    root.add(lowWin);
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8), warmTimber);
      log.rotation.z = Math.PI / 2;
      log.position.set(-4.2, 5.25 + row * 0.23, -0.5 + col * 0.26);
      root.add(log);
    }
  }

  // 2. Cantilevered 2nd-Story Wooden Balcony Deck (local x = -5.85 .. -4.05, y = 8.6)
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 11.8), darkTimber);
  balconyDeck.name = 'WoodenBalcony';
  balconyDeck.position.set(-4.95, 8.55, 0);
  balconyDeck.castShadow = true;
  root.add(balconyDeck);

  // Balcony Timber Railing & Posts (with clear sightline above rail Y=9.55 into open window!)
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 11.8), warmTimber);
  railTop.position.set(-5.85, 9.52, 0);
  root.add(railTop);
  for (let pz = -5.6; pz <= 5.6; pz += 1.4) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), darkTimber);
    post.position.set(-5.85, 9.05, pz);
    root.add(post);
  }

  // 3. Upper Lounge Oak Floor, Walls & Pitched Ceiling Under Mountain Snow Roof (Y = 8.6 .. 13.3)
  const loungeFloor = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.24, 11.2), oakFloor);
  loungeFloor.name = 'LoungeOakFloor';
  loungeFloor.position.set(-0.4, 8.56, 0);
  loungeFloor.receiveShadow = true;
  root.add(loungeFloor);

  const eastBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.8, 11.2), warmTimber);
  eastBackWall.name = 'EastPictureWall';
  eastBackWall.position.set(3.15, 11.0, 0);
  root.add(eastBackWall);

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.8, 0.38), darkTimber);
  northWall.position.set(-0.4, 11.0, 5.45);
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.8, 0.38), darkTimber);
  southWall.position.set(-0.4, 11.0, -5.45);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.3, 11.6), darkTimber);
  ceiling.position.set(-0.4, 13.35, 0);
  root.add(northWall, southWall, ceiling);

  // Heavy Exposed Timber Roof Eave Overhang Facing Cliffside (-X)
  const eaveOverhang = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 12.6), darkTimber);
  eaveOverhang.position.set(-5.1, 13.05, 0);
  eaveOverhang.rotation.z = 0.22;
  root.add(eaveOverhang);

  // West Cliffside Facade (x = -4.05) WITH WIDE OPEN CENTRAL FRENCH CASEMENT FLY-THROUGH WINDOW (z = -1.65..+1.65, y = 9.0..12.1)
  const westWallNorth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.7, 3.85), warmTimber);
  westWallNorth.position.set(-4.05, 11.0, 3.575);
  const westWallSouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.7, 3.85), warmTimber);
  westWallSouth.position.set(-4.05, 11.0, -3.575);
  const westSill = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 3.35), darkTimber);
  westSill.position.set(-4.05, 8.88, 0);
  const westHeader = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 3.35), warmTimber);
  westHeader.position.set(-4.05, 12.72, 0);
  root.add(westWallNorth, westWallSouth, westSill, westHeader);

  // Side Warm Glowing Multi-Pane Windows on West Facade (flanking the open central fly-through window!)
  for (const sideZ of [-3.4, 3.4]) {
    const sidePane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 2.1), warmGlassGlow);
    sidePane.position.set(-4.05, 10.55, sideZ);
    root.add(sidePane);
  }

  // Open Inward-Swung French Casement Window Sashes framing the fly-through opening cleanly!
  for (const dir of [-1, 1]) {
    const sash = new THREE.Group();
    sash.position.set(-3.92, 10.6, dir * 1.62);
    sash.rotation.y = dir * 0.65; // swung open invitingly into the cabin!
    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.9, 0.08), darkTimber);
    frameBar.position.x = 0.48;
    sash.add(frameBar);
    root.add(sash);
  }

  // Exposed Interior Scissor Timber Rafter Beams + Hanging Edison Lamps
  for (const bx of [-2.4, -0.4, 1.6]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 10.8), darkTimber);
    beam.position.set(bx, 12.85, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6), ironMat);
    cord.position.set(bx, 12.4, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), warmGlassGlow);
    bulb.position.set(bx, 11.92, 0);
    root.add(beam, cord, bulb);
  }

  // Exterior Stone Chimney rising up through the mountain's ski-over snow roof!
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.45, 4.5, 1.45), stoneMat);
  chimney.name = 'RoofStoneChimney';
  chimney.position.set(2.4, 14.8, 3.2);
  root.add(chimney);

  // 4. Interior North Stone Hearth Fireplace (local x = -0.3, y = 8.6, z = 4.65)
  const hearth = new THREE.Group();
  hearth.name = 'InteriorFireplace';
  hearth.position.set(-0.3, 8.68, 4.65);
  const chimneyBreast = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.6, 1.3), stoneMat);
  chimneyBreast.position.y = 2.3;
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 0.85), ironMat);
  firebox.position.set(0, 0.72, -0.3);
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.18, 1.55), darkTimber);
  mantle.position.set(0, 1.65, -0.1);
  hearth.add(chimneyBreast, firebox, mantle);
  root.add(hearth);

  // 5. Interior South Architect Drafting Desk & Racked Snowboards (z = -4.3)
  const desk = new THREE.Group();
  desk.position.set(-0.4, 8.68, -4.35);
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.35), warmTimber);
  dTop.position.y = 0.98;
  dTop.rotation.x = 0.2;
  const dLegL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.1), darkTimber);
  dLegL.position.set(-1.0, 0.47, 0);
  const dLegR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.1), darkTimber);
  dLegR.position.set(1.0, 0.47, 0);
  desk.add(dTop, dLegL, dLegR);
  root.add(desk);

  // 6. Cozy Restaurant Dining Tables, Seated Goggled Stickmen & Center Hero Cocoa Table!
  const tables = [
    { x: -1.6, z: 2.35, guests: [-0.7, 0.7], hero: false },
    { x: -1.5, z: -2.35, guests: [-0.7, 0.7], hero: false },
    { x: -0.15, z: 0.0, guests: [], hero: true }, // Center table right in front of the framed wall photo!
  ];

  tables.forEach((tb, idx) => {
    const tg = new THREE.Group();
    tg.name = tb.hero ? 'HeroCocoaTable' : `SideDiningTable_${idx}`;
    tg.position.set(tb.x, 8.68, tb.z);

    const tW = tb.hero ? 1.55 : 1.9;
    const tD = tb.hero ? 1.15 : 1.25;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.1, tD), warmTimber);
    slab.position.y = 0.78;
    slab.castShadow = true;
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
        guest.position.set((gIdx === 0 ? -0.32 : 0.32), 0.48, gz);
        guest.rotation.y = gz > 0 ? Math.PI : 0;
        const gTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 8, 16), stickMat);
        gTorso.position.y = 0.32;
        const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 20), stickMat);
        gHead.position.y = 0.74;
        const gVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.1), goggleMat);
        gVisor.position.set(0, 0.75, 0.16);
        guest.add(gTorso, gHead, gVisor);
        tg.add(guest);
      });
    }

    // Detailed Ceramic Mug + Handle + Rich Dark COR Hot Chocolate!
    const s = tb.hero ? 1.38 : 0.95;
    const mugGroup = new THREE.Group();
    mugGroup.name = tb.hero ? 'HeroCocoaMug' : `TableMug_${idx}`;
    mugGroup.position.set(tb.hero ? 0.12 : 0.25, 0.83, tb.hero ? 0.0 : 0.12);

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.022 * s, 20), ceramicMat);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * s, 0.088 * s, 0.21 * s, 22), ceramicMat);
    cup.position.y = 0.115 * s;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055 * s, 0.014 * s, 8, 16, Math.PI), ceramicMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0, 0.115 * s, 0.102 * s);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.096 * s, 0.096 * s, 0.02, 20), cocoaMat);
    liquid.position.y = 0.212 * s;

    mugGroup.add(saucer, cup, handle, liquid);
    tg.add(mugGroup);
    root.add(tg);
  });

  // 7. East Back Wall Ornate Walnut Picture Frame (16:9 Gallery Frame facing -X at local x=2.94, y=10.15, z=0)
  const picFrame = new THREE.Group();
  picFrame.name = 'WallPictureFrame';
  picFrame.position.set(2.94, 10.15, 0);
  // Frame opening: width (along Z) = 2.88m, height (along Y) = 1.62m (exact 16:9!)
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

  // Brass Museum Picture Light Sconce mounted right above the frame!
  const sconceArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.08), brassMat);
  sconceArm.position.set(-0.14, fh * 0.5 + 0.26, 0);
  const sconceHood = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 12), brassMat);
  sconceHood.rotation.x = Math.PI / 2;
  sconceHood.position.set(-0.28, fh * 0.5 + 0.24, 0);

  picFrame.add(topBar, botBar, leftBar, rightBar, sconceArm, sconceHood);
  root.add(picFrame);

  return root;
}

/**
 * Builds Reusable High-Detail Alpine Props:
 * - RealisticSpruce: 7-whorl fluted drooping snow-laden evergreen branches
 * - LiftTower: Steel T-pylon with cross-arm & sheave wheels
 * - LiftChair: 4-seater chairlift carrier with hanger & safety bar
 * - LiftStation: Rustic timber & steel ski-lift bullwheel terminal shelter
 * - SummitBench: Weathered wooden bench matching summit-lift-photo.jpg!
 */
function buildAlpinePropsModel() {
  const root = new THREE.Group();
  root.name = 'AlpinePropsRoot';

  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b2313', roughness: 0.92 });
  const needleMat = new THREE.MeshStandardMaterial({ color: '#163828', roughness: 0.84 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.48 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.78 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
  const weatheredWoodMat = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.82 });

  // 1. Realistic Multi-Whorl Snow-Laden Alpine Spruce Tree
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

    // Central core foliage cone
    const core = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.62, 0.95, 7), needleMat);
    core.position.y = y + 0.22;
    spruce.add(core);

    // Drooping individual snow-laden bough fronds radiating around trunk!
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

  // 2. Steel Lattice T-Tower Ski Lift Pylon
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

  // 3. 4-Seater Hanging Chairlift Carrier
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

  // 4. Rustic Timber & Steel Ski-Lift Station Shelter (Top & Bottom Terminals)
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

  // 5. Weathered Wooden Summit Bench (exact match for summit-lift-photo.jpg!)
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
  // Dusting of fresh snow on top backrest slat
  const benchSnow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.08), snowCapMat);
  benchSnow.position.set(0, 1.08, -0.29);
  bench.add(benchSnow);
  root.add(bench);

  return root;
}

await exportGlb(buildSnowboarderModel(), 'snowboarder.glb');
await exportGlb(buildCliffsideChaletModel(), 'chalet.glb');
await exportGlb(buildAlpinePropsModel(), 'alpine_props.glb');
