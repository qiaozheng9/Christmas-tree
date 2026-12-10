import * as THREE from 'three';
import { TREE, getTreeEnvelopeRadius } from './constants.js';

const ATLAS_GRID = 3; // Up to 9 photos in a 3x3 GPU texture atlas
const CELL_SIZE = 682; // Crisp high-res 2046x2046 GPU atlas (~682px per photo!)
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
 * preserving natural aspect ratios (clamped gently to [0.72, 1.38] so portraits & landscapes never warp).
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

    // Cover-crop source image cleanly to displayAspect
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
 * Generates spacious, non-overlapping hero layouts wrapped cleanly around the tree surface.
 * Pre-leads the hero angle by +0.62 rad so Photo #1 glides dead-center front-stage right at 7-10s!
 */
function buildSlotLayouts(photoMeta) {
  const photoCount = photoMeta.length;
  // Echo 1-2 photos onto 2-4 well-spaced sides so every view showcases crisp memories
  const slotCount = photoCount === 1 ? 2 : photoCount === 2 ? 4 : photoCount;

  // Front-center lead angle compensating for opening rotation (~0.62 rad by t=8.5s)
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
      { angle: HERO_FRONT, h: 0.3, panelH: 2.9 },                 // Dead-center hero lower-mid!
      { angle: HERO_FRONT + Math.PI * 0.52, h: 0.52, panelH: 2.22 }, // Left upper-mid
      { angle: HERO_FRONT + Math.PI, h: 0.31, panelH: 2.85 },     // Back-center lower-mid
      { angle: HERO_FRONT - Math.PI * 0.52, h: 0.5, panelH: 2.26 }, // Right upper-mid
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

  const slots = [];

  for (let s = 0; s < slotCount; s++) {
    const photoIdx = s % photoCount;
    const meta = photoMeta[photoIdx];
    const frac = s / slotCount;

    // 1. Wide outer perimeter gallery placement around the screen edges
    const perimAngle = frac * Math.PI * 2 + (slotCount === 4 ? Math.PI * 0.22 : 0.32);
    const startX = Math.cos(perimAngle) * 8.4;
    const startY = Math.sin(perimAngle) * 3.8 + 0.35;
    const startZ = 2.4 + Math.sin(perimAngle * 2.0) * 1.0;

    const tiltY = -Math.cos(perimAngle) * 0.22;
    const tiltX = Math.sin(perimAngle) * 0.09;
    const tiltZ = -Math.cos(perimAngle) * 0.05;

    // 2. Non-overlapping target panel draped cleanly along the tree surface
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

    // Ensure even the TOP corners of the rectangular portrait stay comfortably inside the tree's golden cone silhouette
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
    const plateH = slotCount <= 4 ? 2.5 : slotCount <= 6 ? 2.1 : 1.82;
    const plateW = plateH * meta.aspect;

    slots.push({
      slotIndex: s,
      photoIdx,
      aspect: meta.aspect,
      startCenter: new THREE.Vector3(startX, startY, startZ),
      startTilt: new THREE.Euler(tiltX, tiltY, tiltZ),
      plateW,
      plateH,
      treeAngle,
      treeHeight: heightBand,
      panelW,
      panelH,
      angularSpan: panelW / rAtCenter,
      heightSpan: panelH / TREE.HEIGHT,
    });
  }

  return slots;
}

/**
 * Photo Memories Layer (High-Definition Pointillist Particle Portraits on the Tree):
 * - Up to 72x72 crisp glowing micro-particles per photo (razor-sharp faces, eyes & textures in pure particle style!)
 * - 0-2s: Photos float around screen edges & slice into glowing micro-squares
 * - 2-5s: Shards spiral inward into hero curved particle tapestries draped flush on the tree
 * - 5-8s+: Ultra-clear pointillist photo particles with organic starry-dissolve perimeter
 */
export function createPhotoMemoriesLayer(parentGroup) {
  const group = new THREE.Group();
  group.name = 'PhotoMemoriesLayer';
  parentGroup.add(group);

  let activeMesh = null;
  let activeMaterial = null;
  let activeTexture = null;
  let hasMemories = false;
  let memoryVividness = 0.96; // Default: crisp HD particle clarity!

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
  }

  function setPhotos(images) {
    disposeCurrent();

    if (!images || images.length === 0) {
      return null;
    }

    const { texture, photoMeta } = buildPhotoAtlas(images);
    activeTexture = texture;

    const slots = buildSlotLayouts(photoMeta);

    // High-definition particle density per photo for razor-sharp recognizability in pure particle style!
    const gridN = slots.length <= 2 ? 72 : slots.length <= 4 ? 64 : slots.length <= 6 ? 54 : 46;
    const totalInstances = slots.length * gridN * gridN;

    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseQuad.index;
    instGeo.attributes.position = baseQuad.attributes.position;
    instGeo.attributes.uv = baseQuad.attributes.uv;
    instGeo.instanceCount = totalInstances;

    const aStartPos = new Float32Array(totalInstances * 3);
    const aTargetPos = new Float32Array(totalInstances * 3);
    const aUvBounds = new Float32Array(totalInstances * 4);
    const aTileMeta = new Float32Array(totalInstances * 4); // x: startSize, y: treeDotSize, z: edgeKeep, w: slotFrac
    const aSeed = new Float32Array(totalInstances * 4); // x: phase, y: delay, z: swirl, w: targetH
    const aShatterDir = new Float32Array(totalInstances * 3);

    const rotMat = new THREE.Matrix4();
    const localPt = new THREE.Vector3();
    const shatterVec = new THREE.Vector3();

    let idx = 0;

    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s];
      const meta = photoMeta[slot.photoIdx];
      const tileStartW = (slot.plateW / gridN) * 1.05;
      const tileStartH = (slot.plateH / gridN) * 1.05;
      const tileStartSize = Math.max(tileStartW, tileStartH);

      // Crisp particle pitch: slightly > 1.0 so bright particles form a lush luminous image while dark gaps show starry texture
      const gridPitch = Math.min(slot.panelW, slot.panelH) / gridN;
      const baseTreeDotSize = gridPitch * 1.24;

      rotMat.makeRotationFromEuler(slot.startTilt);

      // Build an EXACT orthonormal tangent frame flush along the tree cone slope at (slot.treeAngle, yCenter):
      // Guarantees a 100% regular, undistorted rectangular silhouette (zero pear/egg tapering or jagged edges!)
      const yCenter = TREE.BASE_Y + slot.treeHeight * TREE.HEIGHT;
      const rCenter = getTreeEnvelopeRadius(slot.treeHeight) + 0.18;
      const hStep = 0.04;
      const rBelow = getTreeEnvelopeRadius(Math.max(0.01, slot.treeHeight - hStep)) + 0.18;
      const rAbove = getTreeEnvelopeRadius(Math.min(0.98, slot.treeHeight + hStep)) + 0.18;
      const drPerUnitY = (rAbove - rBelow) / (2 * hStep * TREE.HEIGHT);

      const cosA = Math.cos(slot.treeAngle);
      const sinA = Math.sin(slot.treeAngle);
      // Rightward tangent vector (when facing +Z at theta = PI/2, right is +X = (sinA, 0, -cosA))
      const rightDir = new THREE.Vector3(sinA, 0, -cosA).normalize();
      // Upward vector tilted gracefully along the Christmas tree cone slope
      const upSlopeDir = new THREE.Vector3(
        cosA * drPerUnitY,
        1.0,
        sinA * drPerUnitY
      ).normalize();
      // Outward surface normal perpendicular to the tilted rectangular panel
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

          // Clean, regular rounded-rectangle signed distance (sleek 6% corner radius — ZERO oval/jagged blob!)
          const halfX = 0.5;
          const halfY = 0.5;
          const cornerR = 0.06;
          const qx = Math.abs(cx) - (halfX - cornerR);
          const qy = Math.abs(cy) - (halfY - cornerR);
          const rectSdf =
            Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
            Math.min(Math.max(qx, qy), 0) -
            cornerR; // <= 0 inside clean rounded rectangle, > 0 outside corners

          const radDist = Math.hypot(cx * 2.0, cy * 2.0);

          // 1. Outer perimeter start plate
          localPt.set(cx * slot.plateW, cy * slot.plateH, 0);
          localPt.applyMatrix4(rotMat);
          aStartPos[i3] = slot.startCenter.x + localPt.x;
          aStartPos[i3 + 1] = slot.startCenter.y + localPt.y;
          aStartPos[i3 + 2] = slot.startCenter.z + localPt.z;

          shatterVec.set(
            cx * (1.2 + Math.random() * 1.3),
            cy * (1.2 + Math.random() * 1.3),
            (Math.random() - 0.35) * 1.25
          );
          shatterVec.applyMatrix4(rotMat);
          aShatterDir[i3] = shatterVec.x;
          aShatterDir[i3 + 1] = shatterVec.y;
          aShatterDir[i3 + 2] = shatterVec.z;

          // 2. Clean, geometrically regular rectangular particle grid on the tree!
          // Tiny micro-jitter (0.03 * pitch) keeps the photo silhouette crisp, straight, and 100% regular
          const localX = cx * slot.panelW + (Math.random() - 0.5) * gridPitch * 0.03;
          const localY = cy * slot.panelH + (Math.random() - 0.5) * gridPitch * 0.03;
          // Very gentle uniform cylindrical bend inward along horizontal edges so it hugs the 3D tree cleanly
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

          // 3. Exact sub-pixel UV window in GPU atlas
          const tileUvSpan = meta.cellUv / gridN;
          aUvBounds[i4] = meta.u0 + (gx / gridN) * meta.cellUv;
          aUvBounds[i4 + 1] = meta.v0 + (gy / gridN) * meta.cellUv;
          aUvBounds[i4 + 2] = tileUvSpan;
          aUvBounds[i4 + 3] = tileUvSpan;

          // 4. Clean rounded-rectangle visibility (1.0 everywhere inside the crisp photo, smooth 0 at rounded corners)
          const edgeKeep = 1.0 - THREE.MathUtils.smoothstep(rectSdf, -0.015, 0.012);
          const dotSize = baseTreeDotSize * (0.96 + Math.random() * 0.08);

          aTileMeta[i4] = tileStartSize;
          aTileMeta[i4 + 1] = dotSize;
          aTileMeta[i4 + 2] = edgeKeep;
          aTileMeta[i4 + 3] = Math.max(0, Math.min(1, 1.0 - Math.abs(rectSdf + 0.016) / 0.022));

          // 5. Shatter & flight seeds
          const edgeLead = Math.max(0, 1.0 - radDist * 0.65);
          const delay = edgeLead * 0.22 + (s / Math.max(1, slots.length)) * 0.14 + Math.random() * 0.14;
          const swirl = (1.4 + Math.random() * 1.9) * (s % 2 === 0 ? 1.0 : -0.85);

          aSeed[i4] = Math.random() * Math.PI * 2;
          aSeed[i4 + 1] = delay;
          aSeed[i4 + 2] = swirl;
          aSeed[i4 + 3] = targetH;

          idx++;
        }
      }
    }

    instGeo.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(aStartPos, 3));
    instGeo.setAttribute('aTargetPos', new THREE.InstancedBufferAttribute(aTargetPos, 3));
    instGeo.setAttribute('aUvBounds', new THREE.InstancedBufferAttribute(aUvBounds, 4));
    instGeo.setAttribute('aTileMeta', new THREE.InstancedBufferAttribute(aTileMeta, 4));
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
        uPhotoAppear: { value: 0 },
        uShatter: { value: 0 },
        uFlyProgress: { value: 0 },
        uStarFlash: { value: 0 },
        uStarWave: { value: -1.0 },
        uShowcase: { value: 0 },
        uVividness: { value: memoryVividness },
        uViewportScale: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aStartPos;
        attribute vec3 aTargetPos;
        attribute vec4 aUvBounds;
        attribute vec4 aTileMeta;
        attribute vec4 aSeed;
        attribute vec3 aShatterDir;

        uniform float uTime;
        uniform float uPhotoAppear;
        uniform float uShatter;
        uniform float uFlyProgress;
        uniform float uStarFlash;
        uniform float uStarWave;
        uniform float uShowcase;
        uniform vec2 uViewportScale;

        varying vec2 vTileUv;
        varying vec2 vAtlasUv;
        varying vec2 vCenterAtlasUv;
        varying float vFlyP;
        varying float vShatterP;
        varying float vEdgeKeep;
        varying float vBorderGlow;
        varying float vTwinkle;
        varying float vCascade;
        varying float vFacing;
        varying float vAlpha;

        float easeInOutCubic(float t) {
          return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
        }

        void main() {
          vTileUv = uv;
          vAtlasUv = aUvBounds.xy + uv * aUvBounds.zw;
          vCenterAtlasUv = aUvBounds.xy + 0.5 * aUvBounds.zw;

          float startSize = aTileMeta.x;
          float treeDotSize = aTileMeta.y;
          float edgeKeep = aTileMeta.z;
          float borderGlow = aTileMeta.w;

          float phase = aSeed.x;
          float delay = aSeed.y;
          float swirl = aSeed.z;
          float targetH = aSeed.w;

          // Staggered shatter & flight progress
          float shatterP = clamp((uShatter * 1.42 - delay * 0.65) / 0.78, 0.0, 1.0);
          shatterP = shatterP * shatterP * (3.0 - 2.0 * shatterP);

          float rawFly = clamp((uFlyProgress * 1.54 - delay) / 0.96, 0.0, 1.0);
          float flyP = easeInOutCubic(rawFly);

          vFlyP = flyP;
          vShatterP = shatterP;
          vEdgeKeep = edgeKeep;
          vBorderGlow = borderGlow;

          vec3 startPos = vec3(
            aStartPos.x * uViewportScale.x,
            aStartPos.y * uViewportScale.y + sin(uTime * 0.85) * 0.07 * (1.0 - flyP),
            aStartPos.z
          );

          vec3 fracturedPos = startPos + aShatterDir * shatterP * 0.42 * (1.0 - flyP * 0.72);
          fracturedPos.y += sin(uTime * 1.6 + phase) * 0.04 * shatterP * (1.0 - flyP);

          // Ultra-subtle breathing on tree so particle picture stays crisp
          vec3 targetPos = aTargetPos;
          float breathScale = 1.0 + 0.008 * sin(uTime * 1.25 - targetH * 3.0) * flyP;
          targetPos.xz *= breathScale;
          targetPos.y += sin(uTime * 1.15 + phase) * 0.004 * flyP;

          // Helical inward flight
          vec3 centerPos = mix(fracturedPos, targetPos, flyP);
          float midFlight = sin(flyP * 3.14159265);
          float rotAngle = swirl * midFlight * (1.0 - flyP * 0.3);
          float cR = cos(rotAngle);
          float sR = sin(rotAngle);
          centerPos.xz = mat2(cR, -sR, sR, cR) * centerPos.xz;
          centerPos.y += midFlight * (0.45 - targetH * 0.28) * 0.85;

          // Crisp front-facing clarity window; grazing side-on panels vanish cleanly so no thin edge lines show on the silhouette
          vec3 worldCenter = (modelMatrix * vec4(centerPos, 1.0)).xyz;
          vec3 outwardDir = normalize(vec3(worldCenter.x, 0.0, worldCenter.z) + vec3(0.0, 0.0, 0.0001));
          vec3 toCamDir = normalize(cameraPosition - worldCenter);
          float facingDot = dot(outwardDir, toCamDir);
          vFacing = mix(1.0, smoothstep(0.45, 0.72, facingDot), flyP);

          // Delicate sparkle without muddying the photograph
          float tw = 0.5 + 0.5 * sin(uTime * (2.0 + fract(phase) * 1.8) + phase * 4.1);
          vTwinkle = mix(0.92, 1.12, pow(tw, 2.4));
          vCascade = exp(-pow((targetH - uStarWave) * 5.0, 2.0)) * step(-0.5, uStarWave);

          float flightShrink = 1.0 - midFlight * 0.22;
          float settledSize = treeDotSize * (0.96 + 0.08 * tw + vCascade * 0.18);
          float tileSize = mix(startSize * mix(1.0, 0.74, shatterP), settledSize, flyP) * flightShrink;

          vec4 mvCenter = modelViewMatrix * vec4(centerPos, 1.0);
          float flutterAngle = midFlight * (phase * 2.0 + uTime * 3.2) + shatterP * (1.0 - flyP) * sin(phase * 5.0) * 0.35;
          float cf = cos(flutterAngle);
          float sf = sin(flutterAngle);
          vec2 quadOffset = mat2(cf, -sf, sf, cf) * (position.xy * tileSize);

          mvCenter.xy += quadOffset;
          gl_Position = projectionMatrix * mvCenter;

          vAlpha = uPhotoAppear * mix(0.98, edgeKeep * vFacing, flyP);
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
        varying float vEdgeKeep;
        varying float vBorderGlow;
        varying float vTwinkle;
        varying float vCascade;
        varying float vFacing;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.008) discard;

          vec2 centered = vTileUv - 0.5;
          float dist = length(centered);

          // Sample crisp pixel texture for opening/flying, and crisp sub-pixel dot color when settled as particles
          vec3 texCol = texture2D(uAtlas, vAtlasUv).rgb;
          vec3 dotCol = texture2D(uAtlas, vCenterAtlasUv).rgb;
          vec3 photoCol = mix(texCol, mix(dotCol, texCol, 0.65), vFlyP);
          float luma = dot(photoCol, vec3(0.299, 0.587, 0.114));

          // Crisp jewel-dot particle shape when settled on tree:
          // Clear circular micro-particles with fine starry spacing so the picture looks BOTH super crisp AND 100% particle-made!
          float squareEdge = max(abs(centered.x), abs(centered.y));
          float squareMask = 1.0 - smoothstep(0.46, 0.5, squareEdge);

          float dotRadius = mix(0.38, 0.49, sqrt(clamp(luma * 1.1, 0.0, 1.0)));
          float particleDisc = smoothstep(dotRadius, dotRadius * 0.48, dist);
          float particleCore = exp(-dist * dist * 18.0);
          float particleShape = clamp(particleDisc * 0.92 + particleCore * 0.25, 0.0, 1.0);

          float shapeMask = mix(squareMask, particleShape, smoothstep(0.35, 0.96, vFlyP));
          if (shapeMask <= 0.015) discard;

          // Clean, high-clarity filmic contrast (slightly warm luxury tone, true vivid colors, zero white bloom washout)
          vec3 contrasted = pow(max(photoCol, vec3(0.0)), vec3(0.94));
          vec3 filmPhoto = contrasted * vec3(1.12, 1.06, 0.98);
          vec3 goldPalette = vec3(0.9, 0.62, 0.18) * (0.28 + luma * 0.95);

          float borderLine = smoothstep(0.35, 0.48, squareEdge) * vShatterP * (1.0 - vFlyP * 0.85);
          float midFlightSpark = sin(vFlyP * 3.14159265);

          // Keep true crisp photo color across the entire regular rounded rectangle; subtle champagne-gold particle hairline on clean perimeter
          float colorMix = mix(0.99, clamp(uVividness, 0.35, 0.98), vFlyP);
          vec3 settledCol = mix(goldPalette, filmPhoto, colorMix);
          settledCol = mix(settledCol, vec3(1.0, 0.84, 0.42), vBorderGlow * 0.55);

          settledCol *= vTwinkle;
          settledCol += vec3(1.0, 0.84, 0.40) * particleCore * (0.04 + vBorderGlow * 0.25 + vCascade * 0.5 + uStarFlash * 0.22);

          vec3 startCol = filmPhoto * 0.84;
          vec3 col = mix(startCol, settledCol, vFlyP);
          col += vec3(1.0, 0.78, 0.32) * borderLine * 0.85;
          col += vec3(0.95, 0.72, 0.28) * midFlightSpark * 0.3;

          // Keep even rich shadows clearly structured so dark hair/outlines/eyes read crisply
          float lumaAlpha = mix(0.84, 1.0, smoothstep(0.01, 0.16, luma));
          float finalAlpha = shapeMask * vAlpha * mix(1.0, lumaAlpha, vFlyP);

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

    const aspect = camera.aspect || 1.6;
    const scaleX = aspect < 0.85 ? 0.52 : aspect < 1.25 ? 0.78 : 1.0;
    const scaleY = aspect < 0.85 ? 1.28 : 1.0;
    activeMaterial.uniforms.uViewportScale.value.set(scaleX, scaleY);

    activeMaterial.uniforms.uTime.value = elapsed;
    activeMaterial.uniforms.uPhotoAppear.value = state.photoAppear;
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
    update,
  };
}
