import * as THREE from 'three';
import { TREE, getTreeEnvelopeRadius } from './constants.js';

/**
 * Helper: Evaluates a graceful ascending helical curve hugging the outside of the tree.
 */
function sampleHelixPoint(t, { turns, phaseOffset, radialClearance, yMin, yMax }) {
  const h = Math.max(0, Math.min(1, t));
  const envR = getTreeEnvelopeRadius(h);
  // Smooth organic breathing clearance outside the pine bough tips
  const clearance = radialClearance * (1.0 - h * 0.58) + 0.09 * Math.sin(h * Math.PI * 6.0 + phaseOffset);
  const radius = envR + clearance;
  const angle = h * turns * Math.PI * 2 + phaseOffset;
  const y = yMin + h * (yMax - yMin);

  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

/**
 * Builds a silk-like double-sided ribbon strip geometry along a helical path.
 */
function createSilkRibbonGeometry({
  segments = 420,
  widthBase = 0.26,
  widthTop = 0.06,
  turns = 3.85,
  phaseOffset = 0,
  radialClearance = 0.42,
  tiltBias = 0.35,
}) {
  const yMin = TREE.BASE_Y + 0.15;
  const yMax = TREE.TOP_Y + 0.18;

  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];

  const up = new THREE.Vector3(0, 1, 0);
  const pPrev = new THREE.Vector3();
  const pCurr = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const tPrev = Math.max(0, t - 1 / segments);
    const tNext = Math.min(1, t + 1 / segments);

    pCurr.copy(sampleHelixPoint(t, { turns, phaseOffset, radialClearance, yMin, yMax }));
    pPrev.copy(sampleHelixPoint(tPrev, { turns, phaseOffset, radialClearance, yMin, yMax }));
    pNext.copy(sampleHelixPoint(tNext, { turns, phaseOffset, radialClearance, yMin, yMax }));

    tangent.subVectors(pNext, pPrev).normalize();
    radial.set(pCurr.x, 0, pCurr.z).normalize();

    // Tilt ribbon cross-section gracefully between vertical (silk banner) and outward radial
    side.copy(up).multiplyScalar(1.0 - tiltBias).addScaledVector(radial, tiltBias).normalize();
    // Make orthogonal to tangent
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();

    // Smooth ribbon taper at bottom, elegant narrowing toward the top star
    const taperEnds = Math.sin(Math.min(1, t * 7.0) * Math.PI * 0.5) * Math.sin(Math.min(1, (1.0 - t) * 8.0) * Math.PI * 0.5);
    const halfW = (widthBase * (1.0 - t) + widthTop * t) * 0.5 * (0.25 + 0.75 * taperEnds);

    const vIdx = i * 2;
    const pIdx = vIdx * 3;
    const uvIdx = vIdx * 2;

    positions[pIdx] = pCurr.x - side.x * halfW;
    positions[pIdx + 1] = pCurr.y - side.y * halfW;
    positions[pIdx + 2] = pCurr.z - side.z * halfW;

    positions[pIdx + 3] = pCurr.x + side.x * halfW;
    positions[pIdx + 4] = pCurr.y + side.y * halfW;
    positions[pIdx + 5] = pCurr.z + side.z * halfW;

    uvs[uvIdx] = t;
    uvs[uvIdx + 1] = 0.0;
    uvs[uvIdx + 2] = t;
    uvs[uvIdx + 3] = 1.0;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Layer 3: Ascending Golden Silk Light Ribbons & Trailing Helical Stardust
 * - 5-7s: Smoothly draws upward from base to apex with a radiant leading comet tip
 * - 8s+:  Continuous upward-flowing light waves & spiraling golden stardust
 */
export function createGoldenRibbonsLayer(parentGroup) {
  const group = new THREE.Group();
  group.name = 'GoldenRibbonsLayer';

  const ribbonVertexShader = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  const ribbonFragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uReveal;
    uniform float uStarFlash;
    uniform vec3 uColorMain;
    uniform vec3 uColorCore;
    uniform float uOpacityScale;
    uniform float uFlowSpeed;

    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;

    void main() {
      float t = vUv.x; // 0 (bottom) -> 1 (top)
      float v = vUv.y; // 0..1 across silk ribbon width

      // Progressive upward unfurl during 5-7s
      float headSoftness = 0.045;
      float revealed = smoothstep(uReveal + 0.001, uReveal - headSoftness, t);
      if (revealed <= 0.001 || uReveal <= 0.001) discard;

      // Radiant leading comet flare right at the growing tip while unfurling
      float revealActive = smoothstep(0.0, 0.05, uReveal) * smoothstep(1.0, 0.92, uReveal);
      float leadingTip = exp(-pow((t - (uReveal - 0.015)) * 22.0, 2.0)) * revealActive;

      // Silk-like cross-section: bright molten-gold center filament + delicate glowing silk edges
      float centerDist = abs(v - 0.5) * 2.0; // 0 at center, 1 at edge
      float coreFilament = exp(-centerDist * centerDist * 14.0);
      float silkBody = exp(-centerDist * centerDist * 3.4) * 0.55;
      float edgeThread = exp(-pow((centerDist - 0.76) * 10.0, 2.0)) * 0.28;

      // Subtle silk longitudinal shimmer fibers
      float fibers = 0.82 + 0.18 * sin(v * 26.0 + t * 48.0 - uTime * 3.2);

      // Continuous upward-flowing golden energy pulses along the helix
      float flow1 = pow(0.5 + 0.5 * sin((t * 4.5 - uTime * uFlowSpeed) * 6.28318), 3.2);
      float flow2 = pow(0.5 + 0.5 * sin((t * 9.0 - uTime * (uFlowSpeed * 1.65) + 1.7) * 6.28318), 4.0);
      float energyPulse = 0.52 + 0.62 * flow1 + 0.35 * flow2;

      // Subtle fade-out right at bottom anchor and top peak
      float endMask = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.96, t);

      // Gentle grazing silk sheen
      float fresnel = 0.72 + 0.28 * (1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))));

      float intensity = (coreFilament * 1.15 + silkBody + edgeThread) * fibers * energyPulse * fresnel;
      intensity += leadingTip * (coreFilament * 2.4 + silkBody * 1.4);
      intensity *= (1.0 + uStarFlash * 0.65);

      vec3 color = mix(uColorMain, uColorCore, clamp(coreFilament * 0.78 + leadingTip * 0.7 + flow1 * 0.25, 0.0, 1.0));
      color *= intensity;

      float alpha = clamp(intensity * revealed * endMask * uOpacityScale, 0.0, 1.0);
      gl_FragColor = vec4(color * revealed * endMask * uOpacityScale, alpha);
    }
  `;

  // Ribbon 1: Primary Sweeping Luxury Gold Silk Light-Trail
  const primaryGeo = createSilkRibbonGeometry({
    segments: 440,
    widthBase: 0.25,
    widthTop: 0.055,
    turns: 3.75,
    phaseOffset: 0.2,
    radialClearance: 0.44,
    tiltBias: 0.32,
  });

  const primaryMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStarFlash: { value: 0 },
      uColorMain: { value: new THREE.Color('#c88216') },
      uColorCore: { value: new THREE.Color('#ffda75') },
      uOpacityScale: { value: 0.95 },
      uFlowSpeed: { value: 0.28 },
    },
    vertexShader: ribbonVertexShader,
    fragmentShader: ribbonFragmentShader,
  });

  const primaryRibbon = new THREE.Mesh(primaryGeo, primaryMat);
  group.add(primaryRibbon);

  // Ribbon 2: Delicate Companion Champagne-Gold Thread (counter-phased)
  const secondaryGeo = createSilkRibbonGeometry({
    segments: 380,
    widthBase: 0.11,
    widthTop: 0.032,
    turns: 3.75,
    phaseOffset: Math.PI + 0.55,
    radialClearance: 0.56,
    tiltBias: 0.48,
  });

  const secondaryMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStarFlash: { value: 0 },
      uColorMain: { value: new THREE.Color('#a86c14') },
      uColorCore: { value: new THREE.Color('#ffe088') },
      uOpacityScale: { value: 0.64 },
      uFlowSpeed: { value: 0.34 },
    },
    vertexShader: ribbonVertexShader,
    fragmentShader: ribbonFragmentShader,
  });

  const secondaryRibbon = new THREE.Mesh(secondaryGeo, secondaryMat);
  group.add(secondaryRibbon);

  // 3. Ascending Ribbon Stardust Stream (1,600 gliding golden sparks orbiting upward along both helices)
  const SPARK_COUNT = 1600;
  const sparkSeeds = new Float32Array(SPARK_COUNT * 4); // x: baseT, y: strand(0/1), z: radialJitter, w: speed/size
  const sparkDummyPos = new Float32Array(SPARK_COUNT * 3);

  for (let i = 0; i < SPARK_COUNT; i++) {
    const i4 = i * 4;
    sparkSeeds[i4] = Math.random(); // starting normalized height along ribbon
    sparkSeeds[i4 + 1] = i % 2 === 0 ? 0.0 : 1.0; // primary or secondary strand
    sparkSeeds[i4 + 2] = (Math.random() - 0.5) * 0.36; // slight scatter off the silk edge
    sparkSeeds[i4 + 3] = 0.65 + Math.random() * 1.85; // particle size
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkDummyPos, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeeds, 4));

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uStarFlash: { value: 0 },
      uBaseY: { value: TREE.BASE_Y + 0.15 },
      uHeight: { value: TREE.HEIGHT + 0.03 },
      uMaxRadius: { value: TREE.MAX_RADIUS },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;

      uniform float uTime;
      uniform float uReveal;
      uniform float uPixelRatio;
      uniform float uStarFlash;
      uniform float uBaseY;
      uniform float uHeight;
      uniform float uMaxRadius;

      varying float vAlpha;
      varying float vWarmth;

      float treeEnvelope(float h) {
        float c = clamp(h, 0.0, 1.0);
        float taper = pow(1.0 - c, 1.06);
        float flare = 1.0 + 0.1 * pow(1.0 - c, 3.0);
        return uMaxRadius * taper * flare;
      }

      void main() {
        float baseT = aSeed.x;
        float strand = aSeed.y;
        float jitter = aSeed.z;
        float pSize = aSeed.w;

        // Continuously ascend along the golden ribbon helix
        float speed = mix(0.065, 0.088, strand) * (0.85 + 0.3 * fract(baseT * 17.3));
        float h = fract(baseT + uTime * speed);

        // Only visible beneath the current ribbon reveal frontier
        float revealMask = smoothstep(uReveal + 0.001, uReveal - 0.06, h) * smoothstep(0.02, 0.12, uReveal);

        float turns = 3.75;
        float phaseOffset = strand < 0.5 ? 0.2 : (3.14159265 + 0.55);
        float baseClearance = strand < 0.5 ? 0.44 : 0.56;

        float envR = treeEnvelope(h);
        float clearance = baseClearance * (1.0 - h * 0.58) + 0.09 * sin(h * 18.8495 + phaseOffset);
        float radius = envR + clearance + jitter * (1.0 - h * 0.45);

        float angle = h * turns * 6.2831853 + phaseOffset + jitter * 0.35;
        float y = uBaseY + h * uHeight + sin(uTime * 2.2 + baseT * 25.0) * 0.06;

        vec3 pos = vec3(cos(angle) * radius, y, sin(angle) * radius);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.55 + 0.45 * sin(uTime * 4.5 + baseT * 62.8);
        float endFade = smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.9, h);

        vAlpha = revealMask * endFade * twinkle * (0.82 + uStarFlash * 0.35);
        vWarmth = fract(baseT * 13.7);

        float dist = max(1.5, -mvPosition.z);
        gl_PointSize = clamp(pSize * uPixelRatio * (17.0 / dist), 1.0, 26.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarmth;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 28.0);
        float halo = exp(-d * d * 7.0) * 0.45;
        float shape = (core + halo) * smoothstep(0.5, 0.15, d);

        vec3 col = mix(vec3(0.92, 0.62, 0.14), vec3(1.0, 0.86, 0.44), vWarmth * 0.65 + core * 0.35);
        gl_FragColor = vec4(col * shape * 1.15, shape * vAlpha);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  parentGroup.add(group);

  return {
    group,
    setPixelRatio(pr) {
      sparkMat.uniforms.uPixelRatio.value = pr;
    },
    update(elapsed, state) {
      primaryMat.uniforms.uTime.value = elapsed;
      primaryMat.uniforms.uReveal.value = state.ribbonReveal;
      primaryMat.uniforms.uStarFlash.value = state.starFlash;

      // Companion silk thread unfurls slightly behind primary ribbon for layered luxury rhythm
      const secondaryReveal = Math.max(0, Math.min(1, (state.ribbonReveal - 0.08) / 0.92));
      secondaryMat.uniforms.uTime.value = elapsed;
      secondaryMat.uniforms.uReveal.value = secondaryReveal;
      secondaryMat.uniforms.uStarFlash.value = state.starFlash;

      sparkMat.uniforms.uTime.value = elapsed;
      sparkMat.uniforms.uReveal.value = state.ribbonReveal;
      sparkMat.uniforms.uStarFlash.value = state.starFlash;
    },
  };
}
