import * as THREE from 'three';
import { TREE, getTreeEnvelopeRadius } from './constants.js';

const ATLAS_GRID = 3; // Up to 9 photos in a 3x3 GPU texture atlas
const CELL_SIZE = 1024; // Ultra-HD 3072x3072 GPU atlas (1024px per photo for razor-sharp faces & fine details!)
const ATLAS_SIZE = ATLAS_GRID * CELL_SIZE;

/**
 * Loads an image File into a ready HTMLImageElement.
 */
export function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({ img, url, name: file.name || 'memory' });
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Packs 1..9 uploaded images into a high-resolution GPU CanvasTexture atlas,
 * preserving natural aspect ratios (clamped gently to [0.72, 1.38]).
 */
function buildPhotoAtlas(images) {
  const count = Math.min(images.length, ATLAS_GRID * ATLAS_GRID);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#040705';
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const sampleSize = 24;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleSize;
  sampleCanvas.height = sampleSize;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const photoMeta = [];

  for (let i = 0; i < count; i++) {
    const img = images[i];
    const col = i % ATLAS_GRID;
    const row = Math.floor(i / ATLAS_GRID);
    const dx = col * CELL_SIZE;
    const dy = row * CELL_SIZE;

    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const rawAspect = iw / ih;
    const displayAspect = Math.max(0.72, Math.min(1.38, rawAspect));

    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (rawAspect > displayAspect) {
      sw = ih * displayAspect;
      sx = (iw - sw) * 0.5;
    } else if (rawAspect < displayAspect) {
      sh = iw / displayAspect;
      sy = (ih - sh) * 0.5;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, CELL_SIZE, CELL_SIZE);

    sampleCtx.clearRect(0, 0, sampleSize, sampleSize);
    sampleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sampleSize, sampleSize);
    const imgData = sampleCtx.getImageData(0, 0, sampleSize, sampleSize).data;

    const u0 = col / ATLAS_GRID;
    const v0 = 1.0 - (row + 1) / ATLAS_GRID;
    const cellUv = 1.0 / ATLAS_GRID;

    photoMeta.push({
      index: i,
      aspect: displayAspect,
      u0,
      v0,
      cellUv,
      sampleSize,
      pixels: imgData,
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  return { texture, photoMeta, count };
}

/**
 * Computes flash-cut spotlight timing & perimeter waiting spots + regular tree panel placements.
 * Each unique uploaded photo gets its own sequential center spotlight beat:
 *   0.00 - 0.55s: Golden stardust swirls inward to synthesize the BIG clear particle photo at center
 *   0.55 - 1.50s: Punchy center showcase hold (crisp & large, flash-cut luxury rhythm)
 *   1.50 - 2.02s: Shrinks & glides smoothly to its waiting spot along the outer perimeter
 */
function buildSlotLayouts(photoMeta) {
  const photoCount = photoMeta.length;
  const slotCount = photoCount === 1 ? 2 : photoCount === 2 ? 4 : photoCount;

  // Snappy luxury flash-cut rhythm: slightly brisker when user uploads 5+ photos
  const firstBeatStart = 0.35;
  const beatStep = photoCount <= 4 ? 1.85 : photoCount <= 6 ? 1.62 : 1.45;
  const singleBeatLength = 2.05;
  const galleryFinishTime = firstBeatStart + (photoCount - 1) * beatStep + singleBeatLength;

  // Simultaneous flowing-sand erosion ("流沙"):
  // ALL waiting photos begin eroding at the exact same moment, pouring silky sand-grain rivers
  // from their inner edges smoothly across to their outer edges straight into the growing Christmas tree!
  const convergeBaseStart = galleryFinishTime + 0.45;
  const erosionSweepDur = 2.45; // Duration for the sand erosion wave to sweep across each photo
  const grainFlightDur = 1.72;  // Smooth laminar flight duration of each detached sand grain into the tree
  const convergeEndTime = convergeBaseStart + erosionSweepDur + grainFlightDur;

  // Front-center lead angle compensating for tree assembly rotation so Photo #1 lands dead-center at star ignition
  const HERO_FRONT = Math.PI * 0.5 + 0.62;

  const presetsByCount = {
    2: [
      { angle: HERO_FRONT, h: 0.34, panelH: 3.18 },
      { angle: HERO_FRONT + Math.PI, h: 0.35, panelH: 3.18 },
    ],
    3: [
      { angle: HERO_FRONT, h: 0.32, panelH: 2.95 },
      { angle: HERO_FRONT + (Math.PI * 2) / 3, h: 0.36, panelH: 2.85 },
      { angle: HERO_FRONT + (Math.PI * 4) / 3, h: 0.36, panelH: 2.85 },
    ],
    4: [
      { angle: HERO_FRONT, h: 0.3, panelH: 2.9 },
      { angle: HERO_FRONT + Math.PI * 0.52, h: 0.52, panelH: 2.22 },
      { angle: HERO_FRONT + Math.PI, h: 0.31, panelH: 2.85 },
      { angle: HERO_FRONT - Math.PI * 0.52, h: 0.5, panelH: 2.26 },
    ],
    5: [
      { angle: HERO_FRONT, h: 0.28, panelH: 2.75 },
      { angle: HERO_FRONT + Math.PI * 0.44, h: 0.54, panelH: 2.08 },
      { angle: HERO_FRONT + Math.PI * 0.82, h: 0.28, panelH: 2.72 },
      { angle: HERO_FRONT + Math.PI * 1.28, h: 0.52, panelH: 2.12 },
      { angle: HERO_FRONT + Math.PI * 1.58, h: 0.3, panelH: 2.68 },
    ],
    6: [
      { angle: HERO_FRONT, h: 0.27, panelH: 2.62 },
      { angle: HERO_FRONT + (Math.PI * 2) / 3, h: 0.27, panelH: 2.62 },
      { angle: HERO_FRONT + (Math.PI * 4) / 3, h: 0.27, panelH: 2.62 },
      { angle: HERO_FRONT + Math.PI / 3, h: 0.55, panelH: 2.02 },
      { angle: HERO_FRONT + Math.PI, h: 0.55, panelH: 2.02 },
      { angle: HERO_FRONT + (Math.PI * 5) / 3, h: 0.55, panelH: 2.02 },
    ],
  };

  // Curated outer perimeter waiting positions around the edges of the screen (leaving center wide open for next photo!)
  function getPerimeterSpot(primaryIdx, totalPrimary) {
    if (totalPrimary === 1) {
      return { x: -7.6, y: 1.8, z: 1.4 };
    }
    if (totalPrimary === 2) {
      return primaryIdx === 0
        ? { x: -7.8, y: 1.6, z: 1.4 }
        : { x: 7.8, y: 1.6, z: 1.4 };
    }
    // Distribute cleanly along left & right outer gallery wings (keeps center spotlight unobstructed!)
    const side = primaryIdx % 2 === 0 ? -1 : 1;
    const perSide = Math.ceil(totalPrimary / 2);
    const rowOnSide = Math.floor(primaryIdx / 2);
    const yNorm = perSide === 1 ? 0 : (rowOnSide / (perSide - 1)) * 2 - 1; // -1..+1
    // Slight arc outward on middle rows for luxury gallery symmetry
    const xDist = 8.45 + (1.0 - Math.abs(yNorm)) * 0.65;
    const yPos = -yNorm * 3.15 + 0.35; // top-to-bottom order
    const zPos = 1.2 + Math.abs(yNorm) * 0.6;
    return { x: side * xDist, y: yPos, z: zPos };
  }

  const slots = [];

  for (let s = 0; s < slotCount; s++) {
    const isPrimary = s < photoCount;
    const photoIdx = s % photoCount;
    const meta = photoMeta[photoIdx];

    // 1. Perimeter waiting spot (where each photo parks after its big center spotlight!)
    const perim = getPerimeterSpot(photoIdx, photoCount);
    const tiltY = -Math.sign(perim.x || 1) * 0.22;
    const tiltX = (perim.y - 0.35) * 0.025;
    const tiltZ = -Math.sign(perim.x || 1) * 0.03;

    // 2. Non-overlapping target panel on the tree
    let treeAngle;
    let heightBand;
    let panelH;

    if (presetsByCount[slotCount]) {
      const p = presetsByCount[slotCount][s];
      treeAngle = p.angle;
      heightBand = p.h;
      panelH = p.panelH;
    } else {
      const lowerCount = Math.ceil(slotCount * 0.56);
      if (s < lowerCount) {
        treeAngle = HERO_FRONT + (s / lowerCount) * Math.PI * 2;
        heightBand = 0.25;
        panelH = 2.45;
      } else {
        const uIdx = s - lowerCount;
        const upperCount = slotCount - lowerCount;
        treeAngle = HERO_FRONT + ((uIdx + 0.5) / upperCount) * Math.PI * 2;
        heightBand = 0.56;
        panelH = 1.92;
      }
    }

    const hTop = Math.min(0.92, heightBand + (panelH * 0.5) / TREE.HEIGHT);
    const rAtTop = Math.max(0.75, getTreeEnvelopeRadius(hTop) + 0.14);
    const maxSafeWidth = rAtTop * 1.55;
    let panelW = panelH * meta.aspect;
    if (panelW > maxSafeWidth) {
      const scaleDown = maxSafeWidth / panelW;
      panelW *= scaleDown;
      panelH *= scaleDown;
    }

    const rAtCenter = Math.max(0.95, getTreeEnvelopeRadius(heightBand) + 0.16);

    // Waiting perimeter thumbnail size (compact, neat, out of the way of the center spotlight)
    const waitH = photoCount <= 4 ? 2.15 : photoCount <= 6 ? 1.82 : 1.55;
    const waitW = waitH * meta.aspect;

    // BIG Center Spotlight Hero size (commanding, crystal-clear particle photograph right at center screen!)
    const heroBaseH = 5.4;
    let heroH = heroBaseH;
    let heroW = heroH * meta.aspect;
    if (heroW > 6.6) {
      const sc = 6.6 / heroW;
      heroW *= sc;
      heroH *= sc;
    }

    slots.push({
      slotIndex: s,
      isPrimary,
      photoIdx,
      aspect: meta.aspect,
      beatStart: isPrimary ? firstBeatStart + photoIdx * beatStep : -10.0,
      convergeStart: convergeBaseStart,
      erosionSweepDur,
      grainFlightDur,
      heroW,
      heroH,
      startCenter: new THREE.Vector3(perim.x, perim.y, perim.z),
      startTilt: new THREE.Euler(tiltX, tiltY, tiltZ),
      plateW: waitW,
      plateH: waitH,
      treeAngle,
      treeHeight: heightBand,
      panelW,
      panelH,
      angularSpan: panelW / rAtCenter,
      heightSpan: panelH / TREE.HEIGHT,
    });
  }

  return {
    slots,
    galleryFinishTime,
    convergeBaseStart,
    convergeEndTime,
  };
}

/**
 * Photo Memories Layer:
 * - Opening Flash-Cut Spotlight:
 *     Golden stardust synthesizes each uploaded photo ONE BY ONE at dead-center of the screen
 *     as a LARGE, crystal-clear particle photograph, holds briefly, then shrinks & glides to the side to wait.
 * - Tree Convergence:
 *     Once all photos have had their spotlight turn, all waiting photos shatter into glowing micro-squares
 *     and spiral inward to weave into the Golden Particle Christmas Tree as regular rounded-rectangle particle portraits.
 */
export function createPhotoMemoriesLayer(parentGroup) {
  const group = new THREE.Group();
  group.name = 'PhotoMemoriesLayer';
  parentGroup.add(group);

  let activeMesh = null;
  let activeMaterial = null;
  let activeTexture = null;
  let hasMemories = false;
  let timingInfo = {
    galleryFinishTime: 0,
    convergeBaseStart: 0,
    convergeEndTime: 0,
  };
  let memoryVividness = 0.96;

  function disposeCurrent() {
    if (activeMesh) {
      group.remove(activeMesh);
      activeMesh.geometry.dispose();
      activeMesh = null;
    }
    if (activeMaterial) {
      activeMaterial.dispose();
      activeMaterial = null;
    }
    if (activeTexture) {
      activeTexture.dispose();
      activeTexture = null;
    }
    hasMemories = false;
    timingInfo = {
      galleryFinishTime: 0,
      convergeBaseStart: 0,
      convergeEndTime: 0,
    };
  }

  function setPhotos(images) {
    disposeCurrent();

    if (!images || images.length === 0) {
      return null;
    }

    const { texture, photoMeta } = buildPhotoAtlas(images);
    activeTexture = texture;

    const { slots, galleryFinishTime, convergeBaseStart, convergeEndTime } = buildSlotLayouts(photoMeta);
    timingInfo = {
      galleryFinishTime,
      convergeBaseStart,
      convergeEndTime,
    };

    // Ultra-fine particle resolution: 96x96 (9,216 particles/photo) for 1-2 photos, 84x84 (7,056) for 3-4 photos!
    const gridN = slots.length <= 2 ? 96 : slots.length <= 4 ? 84 : slots.length <= 6 ? 68 : 56;
    const totalInstances = slots.length * gridN * gridN;

    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseQuad.index;
    instGeo.attributes.position = baseQuad.attributes.position;
    instGeo.attributes.uv = baseQuad.attributes.uv;
    instGeo.instanceCount = totalInstances;

    const aHeroPos = new Float32Array(totalInstances * 3);     // Big center spotlight position
    const aStartPos = new Float32Array(totalInstances * 3);    // Perimeter waiting position
    const aTargetPos = new Float32Array(totalInstances * 3);   // Regular rounded-rect panel on tree
    const aUvBounds = new Float32Array(totalInstances * 4);
    const aTileMeta = new Float32Array(totalInstances * 4);    // x: waitDotSize, y: treeDotSize, z: edgeKeep, w: borderGlow
    const aPhotoStage = new Float32Array(totalInstances * 4);  // x: beatStart, y: heroDotSize, z: isPrimary, w: gatherSeed
    const aSeed = new Float32Array(totalInstances * 4);        // x: phase, y: delay, z: swirl, w: targetH
    const aShatterDir = new Float32Array(totalInstances * 3);

    const rotMat = new THREE.Matrix4();
    const localPt = new THREE.Vector3();
    const shatterVec = new THREE.Vector3();

    let idx = 0;

    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s];
      const meta = photoMeta[slot.photoIdx];

      // Particle dot sizes at the 3 scales:
      // 1. Big Center Spotlight: seamless micro-tile pitch (1.07x) so the assembled center photo is RAZOR-SHARP HD while shimmering with fine particles!
      const heroPitch = Math.min(slot.heroW, slot.heroH) / gridN;
      const heroDotSize = heroPitch * 1.07;

      // 2. Waiting on Perimeter: crisp compact particle photo
      const waitPitch = Math.min(slot.plateW, slot.plateH) / gridN;
      const waitDotSize = waitPitch * 1.12;

      // 3. Settled on Tree: ultra-fine HD pointillist particle portrait
      const gridPitch = Math.min(slot.panelW, slot.panelH) / gridN;
      const baseTreeDotSize = gridPitch * 1.18;

      rotMat.makeRotationFromEuler(slot.startTilt);

      // Exact orthonormal tangent frame flush along the tree cone slope
      const yCenter = TREE.BASE_Y + slot.treeHeight * TREE.HEIGHT;
      const rCenter = getTreeEnvelopeRadius(slot.treeHeight) + 0.18;
      const hStep = 0.04;
      const rBelow = getTreeEnvelopeRadius(Math.max(0.01, slot.treeHeight - hStep)) + 0.18;
      const rAbove = getTreeEnvelopeRadius(Math.min(0.98, slot.treeHeight + hStep)) + 0.18;
      const drPerUnitY = (rAbove - rBelow) / (2 * hStep * TREE.HEIGHT);

      const cosA = Math.cos(slot.treeAngle);
      const sinA = Math.sin(slot.treeAngle);
      const rightDir = new THREE.Vector3(sinA, 0, -cosA).normalize();
      const upSlopeDir = new THREE.Vector3(
        cosA * drPerUnitY,
        1.0,
        sinA * drPerUnitY
      ).normalize();
      const panelNormal = new THREE.Vector3().crossVectors(rightDir, upSlopeDir).normalize();
      const panelOrigin = new THREE.Vector3(cosA * rCenter, yCenter, sinA * rCenter);

      for (let gy = 0; gy < gridN; gy++) {
        for (let gx = 0; gx < gridN; gx++) {
          const i3 = idx * 3;
          const i4 = idx * 4;

          const uFrac = (gx + 0.5) / gridN;
          const vFrac = (gy + 0.5) / gridN;
          const cx = uFrac - 0.5;
          const cy = vFrac - 0.5;

          // Clean, regular rounded-rectangle signed distance (sleek 6% corner radius)
          const cornerR = 0.06;
          const qx = Math.abs(cx) - (0.5 - cornerR);
          const qy = Math.abs(cy) - (0.5 - cornerR);
          const rectSdf =
            Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
            Math.min(Math.max(qx, qy), 0) -
            cornerR;

          const radDist = Math.hypot(cx * 2.0, cy * 2.0);

          // 1. BIG Center Spotlight position (dead-center in front of viewer!)
          aHeroPos[i3] = cx * slot.heroW;
          aHeroPos[i3 + 1] = cy * slot.heroH + 0.35;
          aHeroPos[i3 + 2] = 3.4;

          // 2. Perimeter waiting center & laminar sand-stream drift vector (flows gently inward toward tree!)
          aStartPos[i3] = slot.startCenter.x;
          aStartPos[i3 + 1] = slot.startCenter.y;
          aStartPos[i3 + 2] = slot.startCenter.z;

          const inwardSignX = slot.startCenter.x < 0 ? 1.0 : -1.0;
          // Coherent, graceful flowing-sand release drift (drifts softly inward & slightly downward like silk sand!)
          aShatterDir[i3] = inwardSignX * (0.45 + Math.random() * 0.45);
          aShatterDir[i3 + 1] = -0.28 + (Math.random() - 0.5) * 0.42;
          aShatterDir[i3 + 2] = 0.22 + (Math.random() - 0.5) * 0.35;

          // 3. Clean regular rounded-rectangle particle position on the tree
          const localX = cx * slot.panelW + (Math.random() - 0.5) * gridPitch * 0.03;
          const localY = cy * slot.panelH + (Math.random() - 0.5) * gridPitch * 0.03;
          const gentleCurveBack = -((localX * localX) / Math.max(2.6, rCenter * 2.2));

          const tx =
            panelOrigin.x +
            rightDir.x * localX +
            upSlopeDir.x * localY +
            panelNormal.x * gentleCurveBack;
          const ty =
            panelOrigin.y +
            rightDir.y * localX +
            upSlopeDir.y * localY +
            panelNormal.y * gentleCurveBack;
          const tz =
            panelOrigin.z +
            rightDir.z * localX +
            upSlopeDir.z * localY +
            panelNormal.z * gentleCurveBack;

          const targetH = THREE.MathUtils.clamp((ty - TREE.BASE_Y) / TREE.HEIGHT, 0.03, 0.94);

          aTargetPos[i3] = tx;
          aTargetPos[i3 + 1] = ty;
          aTargetPos[i3 + 2] = tz;

          // 4. Exact sub-pixel UV window in GPU atlas
          const tileUvSpan = meta.cellUv / gridN;
          aUvBounds[i4] = meta.u0 + (gx / gridN) * meta.cellUv;
          aUvBounds[i4 + 1] = meta.v0 + (gy / gridN) * meta.cellUv;
          aUvBounds[i4 + 2] = tileUvSpan;
          aUvBounds[i4 + 3] = tileUvSpan;

          // 5. Rounded-rectangle mask & subtle golden perimeter hairline glow
          const edgeKeep = 1.0 - THREE.MathUtils.smoothstep(rectSdf, -0.015, 0.012);
          const borderGlow = Math.max(0, Math.min(1, 1.0 - Math.abs(rectSdf + 0.016) / 0.022));

          aTileMeta[i4] = waitDotSize;
          aTileMeta[i4 + 1] = baseTreeDotSize * (0.96 + Math.random() * 0.08);
          aTileMeta[i4 + 2] = edgeKeep;
          aTileMeta[i4 + 3] = borderGlow;

          // 6. Per-photo flash-cut spotlight parameters
          aPhotoStage[i4] = slot.beatStart;
          aPhotoStage[i4 + 1] = heroDotSize;
          aPhotoStage[i4 + 2] = slot.isPrimary ? 1.0 : 0.0;
          aPhotoStage[i4 + 3] = Math.random(); // individual gather stagger seed

          // 7. Flowing-Sand Erosion Wave ("流沙"):
          // Erodes smoothly from the inner-bottom edge closest to the tree across to the outer-top corner!
          const isOnLeft = slot.startCenter.x < 0;
          const inwardAxis = isOnLeft ? (0.5 - cx) : (0.5 + cx); // 0 on inner edge closest to tree -> 1 on outer edge
          const gravityAxis = cy + 0.5; // 0 at bottom -> 1 at top (pours from bottom-inner corner first like an hourglass!)
          const sandDuneWave =
            0.075 * Math.sin(cy * 11.5 + s * 2.1) +
            0.045 * Math.cos(cx * 16.0 - cy * 12.0 + s * 1.3);
          const grainNoise = Math.random() * 0.13;
          const sandOrder = THREE.MathUtils.clamp(
            inwardAxis * 0.68 + gravityAxis * 0.24 + sandDuneWave + grainNoise,
            0.0,
            1.0
          );

          const grainReleaseTime = slot.convergeStart + sandOrder * slot.erosionSweepDur;
          // Cohesive stream swirl (consistent gentle spiral direction per photo so particles flow as unified rivers of sand!)
          const streamDir = isOnLeft ? 1.0 : -1.0;
          const swirl = streamDir * (0.95 + (Math.random() - 0.5) * 0.35);

          aSeed[i4] = Math.random() * Math.PI * 2;
          aSeed[i4 + 1] = grainReleaseTime;
          aSeed[i4 + 2] = swirl;
          aSeed[i4 + 3] = targetH;

          idx++;
        }
      }
    }

    instGeo.setAttribute('aHeroPos', new THREE.InstancedBufferAttribute(aHeroPos, 3));
    instGeo.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(aStartPos, 3));
    instGeo.setAttribute('aTargetPos', new THREE.InstancedBufferAttribute(aTargetPos, 3));
    instGeo.setAttribute('aUvBounds', new THREE.InstancedBufferAttribute(aUvBounds, 4));
    instGeo.setAttribute('aTileMeta', new THREE.InstancedBufferAttribute(aTileMeta, 4));
    instGeo.setAttribute('aPhotoStage', new THREE.InstancedBufferAttribute(aPhotoStage, 4));
    instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 4));
    instGeo.setAttribute('aShatterDir', new THREE.InstancedBufferAttribute(aShatterDir, 3));

    activeMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uAtlas: { value: texture },
        uTime: { value: 0 },
        uShatter: { value: 0 },
        uFlyProgress: { value: 0 },
        uStarFlash: { value: 0 },
        uStarWave: { value: -1.0 },
        uShowcase: { value: 0 },
        uVividness: { value: memoryVividness },
        uViewportScale: { value: new THREE.Vector2(1, 1) },
        uHeroScale: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aHeroPos;
        attribute vec3 aStartPos;
        attribute vec3 aTargetPos;
        attribute vec4 aUvBounds;
        attribute vec4 aTileMeta;
        attribute vec4 aPhotoStage;
        attribute vec4 aSeed;
        attribute vec3 aShatterDir;

        uniform float uTime;
        uniform float uShatter;
        uniform float uFlyProgress;
        uniform float uStarFlash;
        uniform float uStarWave;
        uniform float uShowcase;
        uniform vec2 uViewportScale;
        uniform float uHeroScale;

        varying vec2 vTileUv;
        varying vec2 vAtlasUv;
        varying vec2 vCenterAtlasUv;
        varying float vFlyP;
        varying float vShatterP;
        varying float vGoldMix;
        varying float vHeroCrisp;
        varying float vSpotlightBoost;
        varying float vBorderGlow;
        varying float vTwinkle;
        varying float vCascade;
        varying float vFacing;
        varying float vAlpha;

        float easeOutCubic(float t) {
          float f = 1.0 - t;
          return 1.0 - f * f * f;
        }

        float easeInOutCubic(float t) {
          return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
        }

        void main() {
          vTileUv = uv;
          vAtlasUv = aUvBounds.xy + uv * aUvBounds.zw;
          vCenterAtlasUv = aUvBounds.xy + 0.5 * aUvBounds.zw;

          float waitDotSize = aTileMeta.x;
          float treeDotSize = aTileMeta.y;
          float edgeKeep = aTileMeta.z;
          float borderGlow = aTileMeta.w;

          float beatStart = aPhotoStage.x;
          float heroDotSize = aPhotoStage.y * uHeroScale;
          float isPrimary = aPhotoStage.z;
          float gatherSeed = aPhotoStage.w;

          float phase = aSeed.x;
          float grainReleaseTime = aSeed.y;
          float swirl = aSeed.z;
          float targetH = aSeed.w;

          // Flowing-Sand Erosion ("流沙"):
          // - Before grainReleaseTime: this grain stays 100% intact & crisp on the photo!
          // - At grainReleaseTime: catches a molten-gold sand-front glint and peels smoothly off the photo!
          // - After grainReleaseTime: flows in a silky, cohesive golden sand river straight into the Christmas tree!
          float cLocalT = uTime - grainReleaseTime;
          float peelP = clamp(cLocalT / 0.22, 0.0, 1.0);
          float rawFly = clamp(cLocalT / 1.72, 0.0, 1.0);
          float flyP = easeInOutCubic(rawFly);

          // Glowing golden erosion front dancing right along the melting sand edge of each photo
          float erosionEdgeGlow = exp(-pow((cLocalT - 0.06) * 7.5, 2.0)) * step(-0.22, cLocalT);

          vFlyP = flyP;
          vShatterP = clamp(peelP * (1.0 - flyP) + erosionEdgeGlow * 0.95, 0.0, 1.0);
          vBorderGlow = borderGlow;

          // Responsive perimeter waiting spot — scales ONLY the anchor center, keeping photo aspect ratio 100% undistorted on 9:16 & 16:9!
          float waitRatio = waitDotSize / max(0.0001, aPhotoStage.y);
          float waitResponsiveScale = uHeroScale * (uViewportScale.x < 0.7 ? 0.72 : 1.0);
          vec3 heroLocal = vec3(aHeroPos.x, aHeroPos.y - 0.35, 0.0);
          // Subtle inward gallery tilt toward center
          float sideSign = sign(aStartPos.x + 0.0001);
          float tiltAng = -sideSign * 0.2;
          float ct = cos(tiltAng);
          float st = sin(tiltAng);
          vec3 waitLocal = vec3(
            heroLocal.x * ct * waitRatio * waitResponsiveScale,
            heroLocal.y * waitRatio * waitResponsiveScale,
            -heroLocal.x * st * waitRatio * waitResponsiveScale
          );
          vec3 waitPos = vec3(
            aStartPos.x * uViewportScale.x,
            aStartPos.y * uViewportScale.y + sin(uTime * 0.85) * 0.06 * (1.0 - flyP),
            aStartPos.z
          ) + waitLocal;

          // =================================================================
          // FLASH-CUT SPOTLIGHT SEQUENCE (Primary uploaded photos 0..N-1)
          // =================================================================
          float localT = uTime - beatStart;

          // Stage 1 (0.00 - 0.58s): Golden stardust swirls inward to synthesize BIG particle photo at center
          float gDelay = gatherSeed * 0.14;
          float gatherRaw = clamp((localT - gDelay) / 0.48, 0.0, 1.0);
          float gatherP = easeOutCubic(gatherRaw);

          // Stage 2 (0.58 - 1.52s): Crisp BIG center showcase with subtle luxury zoom breath
          float holdBreath = 1.0 + 0.032 * smoothstep(0.45, 1.52, localT) * (1.0 - smoothstep(1.52, 2.05, localT));

          // Stage 3 (1.52 - 2.05s): Shrink & glide smoothly from center to outer perimeter waiting spot
          float parkRaw = clamp((localT - 1.52) / 0.52, 0.0, 1.0);
          float parkP = easeInOutCubic(parkRaw);

          // Scale big center hero photo responsively for 16:9 & 9:16
          vec3 heroCenter = vec3(
            aHeroPos.x * uHeroScale * holdBreath,
            (aHeroPos.y - 0.35) * uHeroScale * holdBreath + 0.35,
            aHeroPos.z
          );

          // Swirling golden dust origin cloud around center before condensing into the photo
          float gAngle = phase * 3.0 + (1.0 - gatherP) * 3.8;
          float gRadius = (2.8 + gatherSeed * 5.2) * (1.0 - gatherP);
          vec3 dustOriginOffset = vec3(
            cos(gAngle) * gRadius,
            sin(gAngle * 1.15) * gRadius * 0.72,
            (gatherSeed - 0.5) * 3.8 * (1.0 - gatherP)
          );
          vec3 gatheredHeroPos = heroCenter + dustOriginOffset;

          // Smooth arc from BIG center photo -> outer waiting perimeter
          vec3 stagePos = mix(gatheredHeroPos, waitPos, parkP);
          float parkArc = sin(parkP * 3.14159265);
          stagePos.z += parkArc * 0.85;
          stagePos.y += parkArc * 0.32;

          // Back-side echo slots (only when 1-2 photos uploaded) spawn directly from golden stardust during tree assembly
          if (isPrimary < 0.5) {
            stagePos = waitPos + vec3(cos(phase) * 4.5, sin(phase) * 3.5, -2.5);
          }

          // Laminar flowing-sand trajectory:
          // Untouched grains sit cleanly at stagePos; released grains peel softly inward and stream like silk sand into targetPos!
          float midFlight = sin(flyP * 3.14159265);
          float earlyStream = sin(min(1.0, flyP * 1.45) * 3.14159265);
          vec3 sandStreamOffset = aShatterDir * earlyStream * 0.65;

          vec3 targetPos = aTargetPos;
          float breathScale = 1.0 + 0.008 * sin(uTime * 1.25 - targetH * 3.0) * flyP;
          targetPos.xz *= breathScale;
          targetPos.y += sin(uTime * 1.15 + phase) * 0.004 * flyP;

          // Smooth curved sand river flowing from each photo's eroding edge directly into the Christmas tree
          vec3 centerPos = mix(stagePos, targetPos, flyP) + sandStreamOffset;
          // Gentle cohesive helical stream ribbon + soft organic wind-ripple along the flowing sand
          float rotAngle = swirl * midFlight * (1.0 - flyP * 0.35);
          float cR = cos(rotAngle);
          float sR = sin(rotAngle);
          centerPos.xz = mat2(cR, -sR, sR, cR) * centerPos.xz;
          centerPos.y += midFlight * (sin(flyP * 6.28318 + phase * 0.5) * 0.24 - 0.22 * (1.0 - flyP));

          // Facing fade once settled on the 3D tree
          vec3 worldCenter = (modelMatrix * vec4(centerPos, 1.0)).xyz;
          vec3 outwardDir = normalize(vec3(worldCenter.x, 0.0, worldCenter.z) + vec3(0.0, 0.0, 0.0001));
          vec3 toCamDir = normalize(cameraPosition - worldCenter);
          float facingDot = dot(outwardDir, toCamDir);
          vFacing = mix(1.0, smoothstep(0.45, 0.72, facingDot), flyP);

          // Twinkle & ignition cascade
          float tw = 0.5 + 0.5 * sin(uTime * (2.0 + fract(phase) * 1.8) + phase * 4.1);
          vTwinkle = mix(0.92, 1.12, pow(tw, 2.4));
          vCascade = exp(-pow((targetH - uStarWave) * 5.0, 2.0)) * step(-0.5, uStarWave);

          // Dynamic particle dot size:
          // Crisp intact waiting photo -> fine glistening sand grains mid-stream -> crisp HD tree particles
          float dustDotSize = heroDotSize * mix(0.62, 1.0, gatherP);
          float stageDotSize = mix(dustDotSize, waitDotSize * waitResponsiveScale, parkP);
          float sandGrainScale = 1.0 - midFlight * 0.34;
          float settledSize = treeDotSize * (0.96 + 0.08 * tw + vCascade * 0.18);
          float tileSize = mix(stageDotSize, settledSize, flyP) * sandGrainScale;

          // Intact part of the photo stays RAZOR-SHARP (vHeroCrisp = 1.0) right up until the golden sand wave reaches each grain!
          float intactStage = smoothstep(0.76, 0.99, gatherP) * (1.0 - peelP) * (1.0 - flyP);
          vHeroCrisp = intactStage * (1.0 - parkArc * 0.75);

          // Flowing sand turns warmly golden along the eroding edge & mid-stream, then resolves back into crisp photo colors on the tree!
          vGoldMix = (1.0 - smoothstep(0.32, 0.95, gatherP)) * (1.0 - flyP)
                   + parkArc * 0.3
                   + erosionEdgeGlow * 0.72
                   + midFlight * 0.42;
          float isWaitingOnSide = parkP * (1.0 - flyP);
          vSpotlightBoost = mix(1.0, 0.84, isWaitingOnSide);

          // Camera-facing billboard micro-particle (ZERO flutter on intact portion, gentle grain shimmer mid-stream)
          vec4 mvCenter = modelViewMatrix * vec4(centerPos, 1.0);
          float flutterAngle = midFlight * (phase * 1.8 + uTime * 2.6)
                             + (1.0 - gatherP) * phase * 2.4;
          float cf = cos(flutterAngle);
          float sf = sin(flutterAngle);
          vec2 quadOffset = mat2(cf, -sf, sf, cf) * (position.xy * tileSize);

          mvCenter.xy += quadOffset;
          gl_Position = projectionMatrix * mvCenter;

          // Visibility gating:
          float primaryVis = smoothstep(0.0, 0.14, localT - gDelay * 0.5) * edgeKeep;
          float echoVis = smoothstep(0.05, 0.35, flyP) * edgeKeep;
          float baseVis = isPrimary > 0.5 ? primaryVis : echoVis;

          vAlpha = baseVis * mix(mix(1.0, 0.88, isWaitingOnSide), vFacing, flyP);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        uniform float uTime;
        uniform float uVividness;
        uniform float uStarFlash;

        varying vec2 vTileUv;
        varying vec2 vAtlasUv;
        varying vec2 vCenterAtlasUv;
        varying float vFlyP;
        varying float vShatterP;
        varying float vGoldMix;
        varying float vHeroCrisp;
        varying float vSpotlightBoost;
        varying float vBorderGlow;
        varying float vTwinkle;
        varying float vCascade;
        varying float vFacing;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.008) discard;

          vec2 centered = vTileUv - 0.5;
          float dist = length(centered);

          // FULL-RESOLUTION sub-pixel UV sampling (1024px per photo!) for crystal-clear faces, eyes & textures!
          vec3 photoCol = texture2D(uAtlas, vAtlasUv).rgb;
          float luma = dot(photoCol, vec3(0.299, 0.587, 0.114));

          // Particle shape morph:
          // - Swirling / shattering / flying / on tree: crisp glowing micro-particle orbs
          // - Locked BIG at center spotlight (vHeroCrisp -> 1): seamless razor-sharp HD micro-tiles with delicate particle-grain luster!
          float dotRadius = mix(0.42, 0.50, sqrt(clamp(luma * 1.1, 0.0, 1.0)));
          float particleDisc = smoothstep(dotRadius, dotRadius * 0.45, dist);
          float particleCore = exp(-dist * dist * 16.0);
          float particleShape = clamp(particleDisc * 0.94 + particleCore * 0.22, 0.0, 1.0);

          // Ultra-fine luminous micro-tile texture when crisp at center (keeps subtle particle-art feel with ZERO loss of HD clarity!)
          float squareEdge = max(abs(centered.x), abs(centered.y));
          float crispTileMask = 1.0 - smoothstep(0.47, 0.505, squareEdge);
          float fineMicroGrid = 0.91 + 0.09 * smoothstep(0.52, 0.08, dist);

          float shapeMask = mix(particleShape, crispTileMask, vHeroCrisp);
          if (shapeMask <= 0.015) discard;

          // Clean, true-to-life filmic photo colors (zero pixelation, zero over-bloom)
          vec3 contrasted = pow(max(photoCol, vec3(0.0)), vec3(0.96));
          vec3 filmPhoto = contrasted * vec3(1.06, 1.02, 0.97);
          vec3 goldParticle = vec3(1.0, 0.78, 0.28) * (0.48 + luma * 0.85);
          vec3 goldPalette = vec3(0.9, 0.62, 0.18) * (0.28 + luma * 0.95);

          // Opening spotlight: golden dust condenses into razor-sharp HD photo shimmering with subtle fine particle luster
          vec3 openCol = mix(filmPhoto * mix(1.0, fineMicroGrid, vHeroCrisp), goldParticle * 1.25, clamp(vGoldMix, 0.0, 1.0));
          openCol = mix(openCol, vec3(1.0, 0.86, 0.48), vBorderGlow * 0.48);
          openCol *= vSpotlightBoost;

          // Settled on tree: crisp HD particle photograph with champagne-gold hairline frame
          float colorMix = clamp(uVividness, 0.35, 0.98);
          vec3 settledCol = mix(goldPalette, filmPhoto, colorMix);
          settledCol = mix(settledCol, vec3(1.0, 0.84, 0.42), vBorderGlow * 0.52);

          vec3 col = mix(openCol, settledCol, vFlyP);
          // Gentle twinkle (subtler during crisp center hold so facial details never flicker)
          col *= mix(vTwinkle, 0.96 + 0.06 * vTwinkle, vHeroCrisp);

          float midFlightSpark = sin(vFlyP * 3.14159265);
          col += vec3(1.0, 0.84, 0.40) * particleCore * (mix(0.04, 0.015, vHeroCrisp) + vBorderGlow * 0.2 + vCascade * 0.5 + uStarFlash * 0.22);
          col += vec3(0.98, 0.76, 0.30) * (midFlightSpark * 0.32 + vShatterP * (1.0 - vFlyP) * 0.26);

          float lumaAlpha = mix(0.88, 1.0, smoothstep(0.01, 0.14, luma));
          float finalAlpha = shapeMask * vAlpha * mix(lumaAlpha, 1.0, vHeroCrisp);

          gl_FragColor = vec4(col, clamp(finalAlpha, 0.0, 1.0));
        }
      `,
    });

    activeMesh = new THREE.Mesh(instGeo, activeMaterial);
    activeMesh.frustumCulled = false;
    activeMesh.renderOrder = 5;
    group.add(activeMesh);
    hasMemories = true;

    return {
      slots,
      photoMeta,
      galleryFinishTime,
      convergeBaseStart,
      convergeEndTime,
    };
  }

  function setVividness(v) {
    memoryVividness = v;
    if (activeMaterial) {
      activeMaterial.uniforms.uVividness.value = v;
    }
  }

  function update(elapsed, state, camera) {
    if (!hasMemories || !activeMaterial) return;

    // Responsive sizing for both 16:9 widescreen & 9:16 portrait Xiaohongshu framing
    const aspect = camera.aspect || 1.6;
    const scaleX = aspect < 0.72 ? 0.34 : aspect < 1.05 ? 0.62 : aspect < 1.35 ? 0.84 : 1.0;
    const scaleY = aspect < 0.72 ? 1.62 : 1.0;
    const heroScale = aspect < 0.72 ? 0.96 : aspect < 1.1 ? 0.98 : 1.14;

    activeMaterial.uniforms.uViewportScale.value.set(scaleX, scaleY);
    activeMaterial.uniforms.uHeroScale.value = heroScale;

    activeMaterial.uniforms.uTime.value = elapsed;
    activeMaterial.uniforms.uShatter.value = state.photoShatter;
    activeMaterial.uniforms.uFlyProgress.value = state.treeAssemble;
    activeMaterial.uniforms.uStarFlash.value = state.starFlash;
    activeMaterial.uniforms.uStarWave.value = state.starWave;
    activeMaterial.uniforms.uShowcase.value = state.showcase;
  }

  return {
    group,
    setPhotos,
    clearPhotos: disposeCurrent,
    setVividness,
    hasPhotos: () => hasMemories,
    getGalleryDuration: () => timingInfo.galleryFinishTime,
    getTimingInfo: () => timingInfo,
    update,
  };
}
