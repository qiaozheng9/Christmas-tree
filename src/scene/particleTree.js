import * as THREE from 'three';
import { TREE, getTieredBranchRadius, getTreeEnvelopeRadius } from './constants.js';

/**
 * Layer 2: Luxury Golden Particle Christmas Tree
 * - 24,000 GPU-choreographed particles
 * - 0-2s: Drifting fine golden dust suspended across the obsidian void
 * - 2-5s: Graceful helical vortex convergence into a sculpted tiered evergreen silhouette
 * - 7-8s: Golden downward shimmer cascade triggered by crown star ignition
 * - 8s+:  Slow regal rotation, breathing luminescence, upward shimmer wave & diamond twinkle
 */
export function createParticleTreeLayer(parentGroup) {
  const COUNT = 24000;

  const startPositions = new Float32Array(COUNT * 3);
  const targetPositions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const memoryColors = new Float32Array(COUNT * 3);
  const memoryWeights = new Float32Array(COUNT);
  const particleAngles = new Float32Array(COUNT);
  const particleHeights = new Float32Array(COUNT);
  const sizes = new Float32Array(COUNT);
  const randoms = new Float32Array(COUNT * 4); // x: phase, y: delay, z: swirlSign/mag, w: heightNorm
  const kinds = new Float32Array(COUNT); // 0=emerald-core, 1=gold-foliage, 2=rim-diamond, 3=ambient-halo

  // Curated haute-luxury palette (Deep Emerald + Molten 24K Gold & Warm Champagne)
  const colDeepEmerald = new THREE.Color('#04291b');
  const colEmeraldGold = new THREE.Color('#133d28');
  const colAntiqueGold = new THREE.Color('#9c6311');
  const colPureGold = new THREE.Color('#e09e24');
  const colChampagne = new THREE.Color('#f6cb5a');
  const colDiamondIvory = new THREE.Color('#ffebb3');

  const tmpColor = new THREE.Color();

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const i4 = i * 4;

    // 1. Scattered void start position (0-2s golden dust cloud)
    const u = Math.random();
    const v = Math.random();
    const thetaStart = u * Math.PI * 2;
    const phiStart = Math.acos(2 * v - 1);
    const radiusStart = 5.5 + Math.pow(Math.random(), 0.65) * 16.5;

    startPositions[i3] = radiusStart * Math.sin(phiStart) * Math.cos(thetaStart) * 1.15;
    startPositions[i3 + 1] = (Math.random() - 0.48) * 15.5;
    startPositions[i3 + 2] = radiusStart * Math.sin(phiStart) * Math.sin(thetaStart) * 0.95;

    // 2. Sculpted luxury evergreen target position
    // Bias height distribution so density looks visually uniform on a cone surface
    const rChoice = Math.random();
    let hNorm;
    let kind;

    if (rChoice < 0.2) {
      // Deep Emerald-Bronze Volumetric Core (gives dark-green luxury depth)
      kind = 0.0;
      hNorm = 1.0 - Math.sqrt(Math.random());
    } else if (rChoice < 0.78) {
      // Sculpted Golden Foliage Boughs
      kind = 1.0;
      hNorm = 1.0 - Math.pow(Math.random(), 0.56);
    } else if (rChoice < 0.94) {
      // Crisp Luminous Outer Branch Tips / Silhouette Rim
      kind = 2.0;
      hNorm = 1.0 - Math.pow(Math.random(), 0.54);
    } else {
      // Ethereal Floating Golden Halo Dust lingering around the silhouette
      kind = 3.0;
      hNorm = Math.random();
    }

    hNorm = Math.max(0.0, Math.min(0.998, hNorm));
    const angle = Math.random() * Math.PI * 2;
    const branchMaxR = getTieredBranchRadius(hNorm, angle);

    let r;
    let yOffset = 0;

    if (kind === 0.0) {
      // Core volume
      r = branchMaxR * (0.12 + Math.pow(Math.random(), 0.8) * 0.62);
      yOffset = (Math.random() - 0.5) * 0.28;
    } else if (kind === 1.0) {
      // Layered foliage body — biased toward outer half of boughs
      const radialBias = 0.45 + 0.55 * Math.pow(Math.random(), 0.45);
      r = branchMaxR * radialBias;
      // Subtle graceful downward bough droop toward branch tips
      yOffset = -0.22 * radialBias * (1.0 - hNorm * 0.65) + (Math.random() - 0.5) * 0.14;
    } else if (kind === 2.0) {
      // Crisp outer silhouette edge & bough ridge highlights
      r = branchMaxR * (0.94 + Math.random() * 0.08);
      yOffset = -0.26 * (1.0 - hNorm * 0.65) + (Math.random() - 0.5) * 0.08;
    } else {
      // Floating luxury perfume-like stardust orbiting near tree contour
      const envR = getTreeEnvelopeRadius(hNorm);
      r = envR + 0.25 + Math.pow(Math.random(), 1.3) * 1.45;
      yOffset = (Math.random() - 0.5) * 0.65;
    }

    const ty = TREE.BASE_Y + hNorm * TREE.HEIGHT + yOffset;
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    targetPositions[i3] = tx;
    targetPositions[i3 + 1] = ty;
    targetPositions[i3 + 2] = tz;
    particleAngles[i] = angle;
    particleHeights[i] = hNorm;

    // 3. Luxury Palette Assignment
    const mixVal = Math.random();
    if (kind === 0.0) {
      // Dark emerald blended with antique bronze-gold
      tmpColor.copy(colDeepEmerald).lerp(colEmeraldGold, mixVal * 0.7);
      if (Math.random() < 0.35) {
        tmpColor.lerp(colAntiqueGold, 0.45);
      }
      sizes[i] = 1.6 + Math.random() * 2.4;
    } else if (kind === 1.0) {
      // Rich layered 24K gold to champagne
      if (mixVal < 0.32) {
        tmpColor.copy(colAntiqueGold).lerp(colPureGold, Math.random());
      } else if (mixVal < 0.82) {
        tmpColor.copy(colPureGold).lerp(colChampagne, Math.random() * 0.75);
      } else {
        // Occasional dark-emerald-tinted gold accent inside foliage
        tmpColor.copy(colEmeraldGold).lerp(colPureGold, 0.55);
      }
      sizes[i] = 1.15 + Math.pow(Math.random(), 1.8) * 2.6;
    } else if (kind === 2.0) {
      // Luminous champagne-gold & diamond-white tips
      tmpColor.copy(colChampagne).lerp(colDiamondIvory, Math.pow(mixVal, 1.5));
      sizes[i] = 1.4 + Math.pow(Math.random(), 2.2) * 3.1;
    } else {
      // Delicate floating ambient gold dust
      tmpColor.copy(colPureGold).lerp(colChampagne, mixVal);
      sizes[i] = 0.85 + Math.random() * 1.9;
    }

    colors[i3] = tmpColor.r;
    colors[i3 + 1] = tmpColor.g;
    colors[i3 + 2] = tmpColor.b;
    memoryColors[i3] = tmpColor.r;
    memoryColors[i3 + 1] = tmpColor.g;
    memoryColors[i3 + 2] = tmpColor.b;
    memoryWeights[i] = 0.0;

    // 4. Per-particle animation seeds
    // Delay: bottom particles begin converging slightly earlier, cascading upward to crown
    const delay = hNorm * 0.32 + Math.random() * 0.24;
    const swirlAmount = (1.6 + Math.random() * 2.2) * (Math.random() < 0.85 ? 1.0 : -0.6);

    randoms[i4] = Math.random() * Math.PI * 2; // twinkle/drift phase
    randoms[i4 + 1] = delay; // staggered arrival delay
    randoms[i4 + 2] = swirlAmount; // vortex spiral angle
    randoms[i4 + 3] = hNorm; // normalized height on tree

    kinds[i] = kind;
  }

  const memoryColorAttr = new THREE.BufferAttribute(memoryColors, 3);
  const memoryWeightAttr = new THREE.BufferAttribute(memoryWeights, 1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(targetPositions, 3));
  geometry.setAttribute('aStartPos', new THREE.BufferAttribute(startPositions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aMemoryColor', memoryColorAttr);
  geometry.setAttribute('aMemoryWeight', memoryWeightAttr);
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 4));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uDustOpacity: { value: 0 },
      uAssemble: { value: 0 },
      uStarWave: { value: -1.0 }, // sweeps from 1.0 -> -0.2 downward after star ignition
      uStarFlash: { value: 0 },
      uShowcase: { value: 0 },
      uMemoryMix: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aStartPos;
      attribute vec3 aColor;
      attribute vec3 aMemoryColor;
      attribute float aMemoryWeight;
      attribute float aSize;
      attribute vec4 aRandom;
      attribute float aKind;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uDustOpacity;
      uniform float uAssemble;
      uniform float uStarWave;
      uniform float uStarFlash;
      uniform float uShowcase;
      uniform float uMemoryMix;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;
      varying float vKind;

      float easeInOutCubic(float t) {
        return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
      }

      void main() {
        float phase = aRandom.x;
        float delay = aRandom.y;
        float swirl = aRandom.z;
        float hNorm = aRandom.w;

        // Individual particle convergence progress (smoothly staggered across 2-5s)
        float rawP = clamp((uAssemble * 1.56 - delay) / 0.96, 0.0, 1.0);
        float p = easeInOutCubic(rawP);

        // Gentle floating motion while suspended as golden dust (0-2s)
        vec3 dustDrift = vec3(
          sin(uTime * 0.42 + phase) * 0.48,
          cos(uTime * 0.34 + phase * 1.3) * 0.36 + sin(uTime * 0.2 + hNorm * 6.0) * 0.18,
          cos(uTime * 0.38 + phase * 0.8) * 0.48
        ) * (1.0 - p * 0.92);

        vec3 startPos = aStartPos + dustDrift;
        vec3 targetPos = position;

        // Ambient halo particles continue gently orbiting around their target
        if (aKind > 2.5) {
          float orbitA = uTime * 0.22 + phase;
          targetPos.x += cos(orbitA) * 0.16;
          targetPos.y += sin(uTime * 0.55 + phase) * 0.14;
          targetPos.z += sin(orbitA) * 0.16;
        } else {
          // Subtle micro breathing of the sculpted tree boughs
          float breathScale = 1.0 + 0.012 * sin(uTime * 1.25 - hNorm * 3.2) * p;
          targetPos.xz *= breathScale;
          targetPos.y += sin(uTime * 1.05 + phase) * 0.018 * p;
        }

        // Helical vortex interpolation from void to sculpted tree
        vec3 pos = mix(startPos, targetPos, p);

        // Add graceful rotational swirl mid-flight so particles flow inward like golden silk dust
        float midFlight = sin(p * 3.14159265);
        float rotAngle = swirl * midFlight * (1.0 - p * 0.35);
        float c = cos(rotAngle);
        float s = sin(rotAngle);
        pos.xz = mat2(c, -s, s, c) * pos.xz;
        pos.y += midFlight * (0.55 - hNorm * 0.35) * 0.7;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Luminous breathing & shimmer wave traveling up the tree in showcase state
        float breath = 0.84 + 0.16 * sin(uTime * 1.35 - hNorm * 4.5);
        float shimmerWave = exp(-pow(fract(hNorm - uTime * 0.16) - 0.5, 2.0) * 42.0) * 0.52 * uShowcase;

        // Individual jewelry-like diamond twinkle
        float tw = 0.5 + 0.5 * sin(uTime * (2.1 + fract(phase) * 2.6) + phase * 3.7);
        float twinkle = mix(0.65, 1.38, pow(tw, 2.6));

        // Downward golden cascade ripple triggered when crown star ignites at 7s
        float cascade = exp(-pow((hNorm - uStarWave) * 5.2, 2.0)) * step(-0.5, uStarWave) * 1.35;

        // Extra transient brightness when particles are gliding inward
        float flightGlow = midFlight * 0.35;

        // Compute dynamic HDR color & size
        float energy = (breath * twinkle + shimmerWave + cascade + flightGlow + uStarFlash * 0.45);
        // Subtle whispered color infusion from uploaded photo memories inside local vignette zones
        float memBlend = aMemoryWeight * uMemoryMix * p * 0.46;
        vec3 baseCol = mix(aColor, aMemoryColor, memBlend);

        // Blend slightly warmer 24K champagne during cascade or rim highlights
        vec3 finalCol = mix(baseCol, vec3(1.0, 0.80, 0.34), clamp(cascade * 0.55 + shimmerWave * 0.45, 0.0, 0.7));

        // Rich 24K molten gold presence while preserving crisp starry granularity
        float kindGain = aKind < 0.5 ? 0.44 : (aKind < 1.5 ? 0.74 : (aKind < 2.5 ? 1.12 : 0.66));

        vColor = finalCol * energy * kindGain;
        vSparkle = pow(tw, 4.5) * (aKind > 1.5 ? 1.0 : 0.48) + cascade * 0.5;
        vKind = aKind;

        // Alpha: lush starry fullness, carving a clean dark contrast pocket directly behind photo panels so faces & details read razor-sharply
        float dustVisibility = mix(0.48, 0.94, fract(phase * 1.73));
        float assembledAlpha = aKind < 0.5 ? 0.44 : (aKind < 1.5 ? 0.72 : (aKind < 2.5 ? 0.94 : 0.54));
        float photoPocket = 1.0 - aMemoryWeight * uMemoryMix * p * 0.86;
        vAlpha = mix(dustVisibility * 0.72, assembledAlpha * photoPocket, p) * uDustOpacity;

        // Perspective-correct size with delicate fine-dust proportions
        float sizeBoost = 1.0 + cascade * 0.4 + vSparkle * 0.3 + midFlight * 0.14;
        float dist = max(1.5, -mvPosition.z);
        gl_PointSize = clamp(aSize * sizeBoost * uPixelRatio * (16.4 / dist), 1.1, 32.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;
      varying float vKind;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        // Crisp jewel-like pinpoint core + subtle velvety halo (preserves starry granularity)
        float core = exp(-d * d * 38.0);
        float halo = exp(-d * d * 9.5) * 0.34;

        // Subtle 4-point micro-glint on sparkling rim particles
        float crossRays = (exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 8.5)
                         + exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 8.5)) * 0.52 * vSparkle;

        float shape = core + halo + crossRays;

        // Soft circular edge fade
        float edge = smoothstep(0.5, 0.18, d);
        float alpha = clamp(shape * edge * vAlpha, 0.0, 1.0);

        // Warm champagne highlight on intense sparkles
        vec3 col = vColor * shape + vec3(1.0, 0.87, 0.48) * core * vSparkle * 0.55;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'ParticleTree';
  points.frustumCulled = false;
  parentGroup.add(points);

  /**
   * Infuses local regions of the 24,000 tree particles with whispered colors sampled from uploaded photos.
   */
  function applyPhotoMemoryInfusion(memoryData) {
    if (!memoryData || !memoryData.slots || memoryData.slots.length === 0) {
      material.uniforms.uMemoryMix.value = 0.0;
      return;
    }

    const { slots, photoMeta } = memoryData;
    const TWO_PI = Math.PI * 2;
    const sampleColor = new THREE.Color();

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      const pAngle = particleAngles[i];
      const pH = particleHeights[i];

      let bestWeight = 0;
      let bestR = colors[i3];
      let bestG = colors[i3 + 1];
      let bestB = colors[i3 + 2];

      for (let s = 0; s < slots.length; s++) {
        const slot = slots[s];
        // Shortest wrapped angular delta
        let dTheta = pAngle - slot.treeAngle;
        while (dTheta > Math.PI) dTheta -= TWO_PI;
        while (dTheta < -Math.PI) dTheta += TWO_PI;

        const normX = dTheta / (slot.angularSpan * 0.62);
        const normY = (pH - slot.treeHeight) / (slot.heightSpan * 0.62);
        const d2 = normX * normX + normY * normY;

        if (d2 < 1.35) {
          const w = Math.exp(-d2 * 1.45);
          if (w > bestWeight) {
            bestWeight = w;
            const meta = photoMeta[slot.photoIdx];
            const sz = meta.sampleSize;
            const px = Math.max(0, Math.min(sz - 1, Math.floor((normX * 0.5 + 0.5) * sz)));
            const py = Math.max(0, Math.min(sz - 1, Math.floor((1.0 - (normY * 0.5 + 0.5)) * sz)));
            const pIdx = (py * sz + px) * 4;

            sampleColor.setRGB(
              meta.pixels[pIdx] / 255,
              meta.pixels[pIdx + 1] / 255,
              meta.pixels[pIdx + 2] / 255,
              THREE.SRGBColorSpace
            );
            bestR = sampleColor.r;
            bestG = sampleColor.g;
            bestB = sampleColor.b;
          }
        }
      }

      memoryColors[i3] = bestR;
      memoryColors[i3 + 1] = bestG;
      memoryColors[i3 + 2] = bestB;
      memoryWeights[i] = bestWeight;
    }

    memoryColorAttr.needsUpdate = true;
    memoryWeightAttr.needsUpdate = true;
    material.uniforms.uMemoryMix.value = 1.0;
  }

  return {
    points,
    material,
    applyPhotoMemoryInfusion,
    setPixelRatio(pr) {
      material.uniforms.uPixelRatio.value = pr;
    },
    update(elapsed, state) {
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uDustOpacity.value = state.dustOpacity;
      material.uniforms.uAssemble.value = state.treeAssemble;
      material.uniforms.uStarWave.value = state.starWave;
      material.uniforms.uStarFlash.value = state.starFlash;
      material.uniforms.uShowcase.value = state.showcase;
    },
  };
}
