import * as THREE from 'three';
import { TREE, getTieredBranchRadius } from './constants.js';

/**
 * Layer 4: Haute-Luxury Decorations
 * - Crown Star ("啪" dramatic ignition at 7-8s): 3D faceted diamond star + 8-point optical lens flare + shockwave ring + radial spark burst
 * - Twinkling 4-point jewelry diamond glints nested along the tree boughs
 * - Minimalist architectural luxury gift light-nodes nestled at the obsidian base
 */
export function createDecorationsLayer(parentGroup) {
  const group = new THREE.Group();
  group.name = 'DecorationsLayer';

  // =========================================================================
  // 1. CROWN STAR AT APEX (y = TREE.STAR_Y)
  // =========================================================================
  const starGroup = new THREE.Group();
  starGroup.position.set(0, TREE.STAR_Y, 0);
  group.add(starGroup);

  // 1a. Sculptural 3D Stellated Faceted Diamond Core (elongated luxury star crystal)
  const coreGeo = new THREE.OctahedronGeometry(0.26, 0);
  coreGeo.scale(0.75, 1.35, 0.75);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fff7df'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  starGroup.add(coreMesh);

  // Secondary cross-rotated crystal shard for faceted diamond silhouette
  const crossGeo = new THREE.OctahedronGeometry(0.24, 0);
  crossGeo.scale(1.25, 0.58, 0.58);
  const crossMesh = new THREE.Mesh(crossGeo, coreMat);
  starGroup.add(crossMesh);

  // 1b. Camera-facing 8-Point Luxury Optical Starburst Shader Billboard
  const flareGeo = new THREE.PlaneGeometry(4.8, 4.8);
  const flareMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIgnite: { value: 0 }, // 0 -> 1 snap at 7.0s
      uFlash: { value: 0 }, // brief intense ignition burst
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIgnite;
      uniform float uFlash;
      varying vec2 vUv;

      void main() {
        if (uIgnite <= 0.001) discard;

        vec2 p = (vUv - 0.5) * 2.0; // -1..1
        float r = length(p);
        if (r > 1.0) discard;

        float breath = 0.92 + 0.08 * sin(uTime * 2.1);

        // Incandescent champagne-diamond center (tight & jewel-sharp)
        float centerCore = exp(-r * r * 110.0) * 1.55;
        float warmAura = exp(-r * r * 12.5) * 0.46;
        float wideHalo = exp(-r * r * 3.4) * 0.14;

        // Crisp vertical & horizontal anamorphic optical rays (signature luxury look)
        float rayV = exp(-abs(p.x) * 52.0) * exp(-abs(p.y) * 2.45) * 1.35;
        float rayH = exp(-abs(p.y) * 52.0) * exp(-abs(p.x) * 2.85) * 1.2;

        // Subtle rotating secondary 45-degree diamond rays
        float ang = 0.785398 + sin(uTime * 0.35) * 0.04;
        float c = cos(ang);
        float s = sin(ang);
        vec2 dp = mat2(c, -s, s, c) * p;
        float rayD1 = exp(-abs(dp.x) * 62.0) * exp(-abs(dp.y) * 4.8) * 0.78;
        float rayD2 = exp(-abs(dp.y) * 62.0) * exp(-abs(dp.x) * 4.8) * 0.78;

        // Delicate high-frequency crown shimmer around core
        float theta = atan(p.y, p.x);
        float microRays = pow(max(0.0, cos(theta * 8.0 + uTime * 0.4)), 14.0) * exp(-r * 6.5) * 0.45;

        float total = (centerCore + warmAura + wideHalo + rayV + rayH + rayD1 + rayD2 + microRays) * breath;

        // Intense ignition surge ("啪" snap brightness)
        float flashBoost = 1.0 + uFlash * 2.3;
        float edgeMask = smoothstep(1.0, 0.55, r);

        vec3 colWhiteGold = vec3(1.0, 0.94, 0.74);
        vec3 colGold = vec3(0.92, 0.62, 0.14);
        vec3 colChampagne = vec3(1.0, 0.82, 0.38);

        vec3 col = mix(colGold, colChampagne, smoothstep(0.6, 0.08, r));
        col = mix(col, colWhiteGold, clamp(centerCore * 0.55 + (rayV + rayH) * 0.3 + uFlash * 0.4, 0.0, 1.0));

        vec3 finalCol = col * total * flashBoost * uIgnite * edgeMask;
        float alpha = clamp(total * flashBoost * uIgnite * edgeMask, 0.0, 1.0);

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  const flareMesh = new THREE.Mesh(flareGeo, flareMat);
  flareMesh.renderOrder = 10;
  starGroup.add(flareMesh);

  // 1c. Expanding Golden Ignition Shockwave Ring (fires at t = 7.0s)
  const ringGeo = new THREE.PlaneGeometry(7.2, 7.2);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 }, // 0 -> 1 over 7.0..8.1s
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      varying vec2 vUv;

      void main() {
        if (uProgress <= 0.001 || uProgress >= 0.999) discard;

        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        // Smooth eased expanding ring radius
        float ease = 1.0 - pow(1.0 - uProgress, 3.0);
        float targetR = mix(0.04, 0.92, ease);
        float ringWidth = mix(0.035, 0.014, ease);

        float ring = exp(-pow((r - targetR) / ringWidth, 2.0));
        float innerMist = exp(-pow((r - targetR * 0.86) / (ringWidth * 3.8), 2.0)) * 0.25;
        float fade = (1.0 - uProgress) * smoothstep(0.0, 0.06, uProgress);

        vec3 col = mix(vec3(0.95, 0.77, 0.38), vec3(1.0, 0.96, 0.84), ring);
        float val = (ring + innerMist) * fade * 1.45;
        gl_FragColor = vec4(col * val, clamp(val, 0.0, 1.0));
      }
    `,
  });

  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.renderOrder = 9;
  starGroup.add(shockRing);

  // 1d. Radial Ignition Spark Burst (180 luxury micro-sparks erupting from star at 7.0s)
  const BURST_COUNT = 180;
  const burstPos = new Float32Array(BURST_COUNT * 3);
  const burstVel = new Float32Array(BURST_COUNT * 3);
  const burstSeeds = new Float32Array(BURST_COUNT * 2); // x: size, y: phase

  for (let i = 0; i < BURST_COUNT; i++) {
    const i3 = i * 3;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 0.8 + Math.pow(Math.random(), 0.75) * 3.1;

    burstPos[i3] = 0;
    burstPos[i3 + 1] = 0;
    burstPos[i3 + 2] = 0;

    burstVel[i3] = Math.sin(phi) * Math.cos(theta) * speed;
    burstVel[i3 + 1] = Math.cos(phi) * speed * 0.85;
    burstVel[i3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

    burstSeeds[i * 2] = 1.2 + Math.random() * 2.4;
    burstSeeds[i * 2 + 1] = Math.random() * Math.PI * 2;
  }

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('aVelocity', new THREE.BufferAttribute(burstVel, 3));
  burstGeo.setAttribute('aSeed', new THREE.BufferAttribute(burstSeeds, 2));

  const burstMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uBurstTime: { value: -1 }, // seconds since 7.0s ignition
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aVelocity;
      attribute vec2 aSeed;

      uniform float uBurstTime;
      uniform float uPixelRatio;

      varying float vAlpha;

      void main() {
        if (uBurstTime <= 0.0 || uBurstTime > 2.4) {
          vAlpha = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        // Decelerating luxury firework drag + gentle gravity drift
        float t = uBurstTime;
        float drag = (1.0 - exp(-t * 2.8)) / 2.8;
        vec3 pos = aVelocity * drag;
        pos.y -= 0.18 * t * t;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float fade = smoothstep(0.0, 0.05, t) * smoothstep(2.35, 0.55, t);
        float twinkle = 0.55 + 0.45 * sin(t * 14.0 + aSeed.y * 6.0);
        vAlpha = fade * twinkle;

        float dist = max(1.5, -mvPos.z);
        gl_PointSize = clamp(aSeed.x * (1.2 - t * 0.35) * uPixelRatio * (18.0 / dist), 1.0, 22.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 28.0);
        float halo = exp(-d * d * 7.5) * 0.4;
        float shape = (core + halo) * smoothstep(0.5, 0.16, d);

        vec3 col = mix(vec3(0.98, 0.82, 0.42), vec3(1.0, 0.98, 0.9), core);
        gl_FragColor = vec4(col * shape * 1.5, shape * vAlpha);
      }
    `,
  });

  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  starGroup.add(burstPoints);

  // =========================================================================
  // 2. LUXURY JEWELRY GLINT ORNAMENTS ON TREE BOUGHS
  // =========================================================================
  const GLINT_COUNT = 165;
  const glintPos = new Float32Array(GLINT_COUNT * 3);
  const glintColors = new Float32Array(GLINT_COUNT * 3);
  const glintSeeds = new Float32Array(GLINT_COUNT * 3); // x: size, y: phase, z: speed

  const colGlintGold = new THREE.Color('#f6d786');
  const colGlintDiamond = new THREE.Color('#fffaf0');
  const colGlintEmerald = new THREE.Color('#52b989');

  for (let i = 0; i < GLINT_COUNT; i++) {
    const i3 = i * 3;
    // Golden ratio spiral placement for balanced editorial composition
    const frac = (i + 0.5) / GLINT_COUNT;
    const h = 0.06 + (1.0 - Math.sqrt(1.0 - frac * 0.94)) * 0.89;
    const angle = i * 2.3999632 + Math.random() * 0.25;
    const r = getTieredBranchRadius(h, angle) * (0.94 + Math.random() * 0.07);

    glintPos[i3] = Math.cos(angle) * r;
    glintPos[i3 + 1] = TREE.BASE_Y + h * TREE.HEIGHT - 0.18 * (1.0 - h * 0.6);
    glintPos[i3 + 2] = Math.sin(angle) * r;

    const cPick = Math.random();
    const c = cPick < 0.55 ? colGlintGold : cPick < 0.88 ? colGlintDiamond : colGlintEmerald;
    glintColors[i3] = c.r;
    glintColors[i3 + 1] = c.g;
    glintColors[i3 + 2] = c.b;

    glintSeeds[i3] = 2.6 + Math.random() * 3.8;
    glintSeeds[i3 + 1] = Math.random() * Math.PI * 2;
    glintSeeds[i3 + 2] = 1.2 + Math.random() * 2.2;
  }

  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
  glintGeo.setAttribute('aColor', new THREE.BufferAttribute(glintColors, 3));
  glintGeo.setAttribute('aSeed', new THREE.BufferAttribute(glintSeeds, 3));

  const glintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uStarFlash: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec3 aSeed;

      uniform float uTime;
      uniform float uOpacity;
      uniform float uStarFlash;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float wave = 0.5 + 0.5 * sin(uTime * aSeed.z + aSeed.y * 5.0);
        // Sharp jewelry sparkle peaks
        float sparkle = 0.25 + 0.95 * pow(wave, 3.5) + uStarFlash * 0.55;

        vColor = aColor;
        vTwinkle = sparkle * uOpacity;

        float dist = max(1.5, -mvPos.z);
        gl_PointSize = clamp(aSeed.x * (0.75 + 0.55 * sparkle) * uPixelRatio * (22.0 / dist), 2.0, 44.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        if (vTwinkle <= 0.01) discard;
        vec2 uv = (gl_PointCoord - 0.5) * 2.0;
        float d = length(uv);
        if (d > 1.0) discard;

        // Razor-sharp 4-point diamond glint
        float core = exp(-d * d * 28.0);
        float rayX = exp(-abs(uv.y) * 18.0) * exp(-abs(uv.x) * 3.6);
        float rayY = exp(-abs(uv.x) * 18.0) * exp(-abs(uv.y) * 3.6);
        float shape = (core * 1.15 + (rayX + rayY) * 0.72) * smoothstep(1.0, 0.35, d);

        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.7);
        gl_FragColor = vec4(col * shape * vTwinkle * 1.35, clamp(shape * vTwinkle, 0.0, 1.0));
      }
    `,
  });

  const glintPoints = new THREE.Points(glintGeo, glintMat);
  group.add(glintPoints);

  // =========================================================================
  // 3. ABSTRACT LUXURY GIFT LIGHT-NODES AROUND THE OBSIDIAN BASE
  // =========================================================================
  const giftsGroup = new THREE.Group();
  group.add(giftsGroup);

  const giftConfigs = [
    { angle: 0.42, dist: 2.95, w: 0.64, h: 0.48, d: 0.64, rotY: 0.32 },
    { angle: 1.26, dist: 3.35, w: 0.48, h: 0.68, d: 0.48, rotY: -0.45 },
    { angle: 2.15, dist: 3.05, w: 0.74, h: 0.44, d: 0.56, rotY: 0.78 },
    { angle: 3.12, dist: 3.3, w: 0.54, h: 0.54, d: 0.54, rotY: -0.22 },
    { angle: 4.05, dist: 2.98, w: 0.66, h: 0.48, d: 0.6, rotY: 0.54 },
    { angle: 4.95, dist: 3.35, w: 0.5, h: 0.64, d: 0.5, rotY: -0.68 },
    { angle: 5.72, dist: 2.88, w: 0.58, h: 0.4, d: 0.58, rotY: 0.18 },
  ];

  const giftBodyMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#07261b'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const giftEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#e6be62'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const giftRibbonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f7dfa0'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Floating golden light-point nodes resting on each luxury gift bow
  const giftLightPos = new Float32Array(giftConfigs.length * 3);
  const giftLightSeeds = new Float32Array(giftConfigs.length);

  giftConfigs.forEach((cfg, idx) => {
    const gx = Math.cos(cfg.angle) * cfg.dist;
    const gz = Math.sin(cfg.angle) * cfg.dist;
    const gy = TREE.BASE_Y + cfg.h * 0.5 - 0.05;

    const boxHolder = new THREE.Group();
    boxHolder.position.set(gx, gy, gz);
    boxHolder.rotation.y = cfg.rotY;

    // Translucent obsidian-emerald crystal volume
    const boxGeo = new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d);
    const boxMesh = new THREE.Mesh(boxGeo, giftBodyMat);
    boxHolder.add(boxMesh);

    // Hairline luminous golden wireframe outline
    const edges = new THREE.EdgesGeometry(boxGeo);
    const line = new THREE.LineSegments(edges, giftEdgeMat);
    boxHolder.add(line);

    // Delicate golden cross-ribbon lines on top face
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.01, 0.018, 0.025), giftRibbonMat);
    bandA.position.y = cfg.h * 0.5 + 0.005;
    boxHolder.add(bandA);

    const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, cfg.d + 0.01), giftRibbonMat);
    bandB.position.y = cfg.h * 0.5 + 0.005;
    boxHolder.add(bandB);

    giftsGroup.add(boxHolder);

    giftLightPos[idx * 3] = gx;
    giftLightPos[idx * 3 + 1] = TREE.BASE_Y + cfg.h + 0.06;
    giftLightPos[idx * 3 + 2] = gz;
    giftLightSeeds[idx] = idx * 1.15;
  });

  const giftLightsGeo = new THREE.BufferGeometry();
  giftLightsGeo.setAttribute('position', new THREE.BufferAttribute(giftLightPos, 3));
  giftLightsGeo.setAttribute('aPhase', new THREE.BufferAttribute(giftLightSeeds, 1));

  const giftLightsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPixelRatio;
      varying float vIntensity;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float pulse = 0.72 + 0.28 * sin(uTime * 1.8 + aPhase);
        vIntensity = pulse * uOpacity;
        float dist = max(1.5, -mvPos.z);
        gl_PointSize = clamp(8.5 * pulse * uPixelRatio * (18.0 / dist), 6.0, 56.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vIntensity;
      void main() {
        if (vIntensity <= 0.01) discard;
        vec2 uv = (gl_PointCoord - 0.5) * 2.0;
        float d = length(uv);
        if (d > 1.0) discard;

        float core = exp(-d * d * 22.0);
        float halo = exp(-d * d * 4.5) * 0.45;
        float rayX = exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) * 3.8) * 0.5;
        float rayY = exp(-abs(uv.x) * 16.0) * exp(-abs(uv.y) * 3.8) * 0.5;
        float shape = (core + halo + rayX + rayY) * smoothstep(1.0, 0.3, d);

        vec3 col = mix(vec3(0.94, 0.74, 0.34), vec3(1.0, 0.96, 0.84), core);
        gl_FragColor = vec4(col * shape * vIntensity * 1.15, clamp(shape * vIntensity, 0.0, 1.0));
      }
    `,
  });

  const giftLightPoints = new THREE.Points(giftLightsGeo, giftLightsMat);
  giftsGroup.add(giftLightPoints);

  parentGroup.add(group);
  const tmpParentQuat = new THREE.Quaternion();
  const tmpLocalBillboardQuat = new THREE.Quaternion();

  return {
    group,
    starGroup,
    setPixelRatio(pr) {
      burstMat.uniforms.uPixelRatio.value = pr;
      glintMat.uniforms.uPixelRatio.value = pr;
      giftLightsMat.uniforms.uPixelRatio.value = pr;
    },
    update(elapsed, state, camera) {
      // Crown star ignition & majestic rotation
      const ignite = state.starIgnite;
      const flash = state.starFlash;

      coreMat.opacity = ignite * (0.85 + flash * 0.4);
      const starScale = 0.01 + ignite * (1.0 + flash * 0.42);
      coreMesh.scale.setScalar(starScale);
      crossMesh.scale.setScalar(starScale);
      coreMesh.rotation.y = elapsed * 0.65;
      crossMesh.rotation.y = -elapsed * 0.45;

      // Convert camera world quaternion into starGroup's local space so billboard & shockwave stay perfectly circular/face-on even as treeRoot rotates
      starGroup.getWorldQuaternion(tmpParentQuat);
      tmpLocalBillboardQuat.copy(tmpParentQuat).invert().multiply(camera.quaternion);
      flareMesh.quaternion.copy(tmpLocalBillboardQuat);
      shockRing.quaternion.copy(tmpLocalBillboardQuat);

      flareMat.uniforms.uTime.value = elapsed;
      flareMat.uniforms.uIgnite.value = ignite;
      flareMat.uniforms.uFlash.value = flash;

      ringMat.uniforms.uProgress.value = state.starRingProgress;
      burstMat.uniforms.uBurstTime.value = state.starBurstTime;

      // Tree diamond glints
      glintMat.uniforms.uTime.value = elapsed;
      glintMat.uniforms.uOpacity.value = state.glintsOpacity;
      glintMat.uniforms.uStarFlash.value = flash;

      // Minimalist gift light-nodes
      const gOp = state.giftsOpacity;
      const gBreath = 0.86 + 0.14 * Math.sin(elapsed * 1.25);
      giftBodyMat.opacity = gOp * 0.42;
      giftEdgeMat.opacity = gOp * 0.68 * gBreath;
      giftRibbonMat.opacity = gOp * 0.78 * gBreath;
      giftLightsMat.uniforms.uTime.value = elapsed;
      giftLightsMat.uniforms.uOpacity.value = gOp * 1.15;
    },
  };
}
