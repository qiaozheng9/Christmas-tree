import * as THREE from 'three';
import { TREE } from './constants.js';

/**
 * Layer 1: Background Atmosphere & Base Halo Stage
 * - Obsidian black to deep emerald velvet gradient sky dome with slow misty depth
 * - Soft radial golden-emerald floor halo with delicate concentric light rings
 */
export function createBackgroundLayer(scene) {
  const group = new THREE.Group();
  group.name = 'BackgroundLayer';

  // 1. Atmospheric Obsidian + Deep Emerald Velvet Sky Dome
  const domeGeo = new THREE.SphereGeometry(62, 48, 32);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uAwaken: { value: 0 },
      uStarFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vDir;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAwaken;
      uniform float uStarFlash;
      varying vec3 vWorldPos;
      varying vec3 vDir;

      // Smooth procedural 2D noise for subtle dark emerald velvet mist
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);

        // Linear RGB values tuned for ACES + sRGB: almost pure obsidian black with mysterious dark-emerald mist
        vec3 colObsidian = vec3(0.0005, 0.0012, 0.0009);
        vec3 colDeepEmerald = vec3(0.0022, 0.0145, 0.0095);
        vec3 colPineMist = vec3(0.0045, 0.025, 0.0165);
        vec3 colWarmGoldMist = vec3(0.045, 0.026, 0.005);

        // Soft vertical atmospheric veil concentrated subtly behind the tree
        float verticalBand = exp(-pow((d.y + 0.05) * 3.4, 2.0));
        float lowerMist = smoothstep(-0.38, 0.08, d.y) * smoothstep(0.55, -0.05, d.y);

        // Slow drifting velvety dark-emerald mist
        vec2 mistUV = vec2(atan(d.x, d.z) * 1.4, d.y * 3.2);
        float m1 = fbm(mistUV + vec2(uTime * 0.018, -uTime * 0.01));
        float m2 = fbm(mistUV * 1.7 - vec2(uTime * 0.012, uTime * 0.015));
        float mist = smoothstep(0.32, 0.85, m1 * 0.62 + m2 * 0.38);

        vec3 col = colObsidian;
        col = mix(col, colDeepEmerald, verticalBand * (0.42 + 0.58 * uAwaken));
        col += colPineMist * mist * lowerMist * (0.25 + 0.4 * uAwaken);

        // Subtle warm golden undertone behind the tree center
        float centerAura = exp(-pow(d.y * 2.6, 2.0)) * (0.18 * uAwaken + 0.45 * uStarFlash);
        col += colWarmGoldMist * centerAura * (0.5 + 0.5 * mist);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = -10;
  group.add(dome);

  // 2. Luxury Base Halo & Reflective Obsidian Floor Stage
  const floorGeo = new THREE.PlaneGeometry(24, 24, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);

  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uStarFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStarFlash;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        float dist = length(vLocalPos.xz);

        // Soft warm golden center halo beneath the tree skirt
        float innerGlow = exp(-dist * dist * 0.145);
        float midHalo = exp(-pow((dist - 2.65) * 0.62, 2.0)) * 0.52;
        float outerEmerald = exp(-dist * dist * 0.028) * 0.42;

        // Delicate luxury concentric golden rings
        float ring1 = exp(-pow((dist - 3.35) * 8.0, 2.0)) * 0.48;
        float ring2 = exp(-pow((dist - 4.35) * 10.5, 2.0)) * 0.24;
        float pulseWave = exp(-pow((dist - mod(uTime * 1.15, 7.2)) * 2.4, 2.0)) * smoothstep(7.2, 1.5, dist) * 0.16;

        // Subtle angular sheen rotating gently
        float angle = atan(vLocalPos.z, vLocalPos.x);
        float sheen = 0.86 + 0.14 * sin(angle * 3.0 - uTime * 0.55);

        // Gentle breathing rhythm
        float breath = 0.9 + 0.1 * sin(uTime * 1.35);

        vec3 colGoldCore = vec3(0.88, 0.58, 0.14);
        vec3 colChampagne = vec3(1.0, 0.78, 0.30);
        vec3 colEmeraldHalo = vec3(0.012, 0.085, 0.052);

        vec3 color = vec3(0.0);
        color += colGoldCore * innerGlow * 0.34 * breath;
        color += colChampagne * midHalo * 0.22 * sheen * breath;
        color += colEmeraldHalo * outerEmerald * 0.45;
        color += colChampagne * (ring1 + ring2) * sheen * (0.58 + 0.28 * breath);
        color += colGoldCore * pulseWave * 0.85;

        // Star ignition golden floor ripple
        color += colChampagne * exp(-dist * dist * 0.08) * uStarFlash * 0.48;

        // Smooth circular radial vignette so plane edges are 100% invisible
        float edgeMask = smoothstep(11.6, 5.2, dist);
        float alpha = clamp((innerGlow * 0.7 + midHalo * 0.45 + outerEmerald * 0.4 + ring1 + ring2 + pulseWave + uStarFlash * 0.3), 0.0, 1.0) * edgeMask * uIntensity;

        gl_FragColor = vec4(color * uIntensity * edgeMask, alpha);
      }
    `,
  });

  const floorHalo = new THREE.Mesh(floorGeo, floorMat);
  floorHalo.position.y = TREE.BASE_Y - 0.08;
  floorHalo.renderOrder = -2;
  group.add(floorHalo);

  // 3. Soft Volumetric Vertical Emerald-Gold Mist Disc behind tree for luminous depth
  const backGlowGeo = new THREE.PlaneGeometry(14, 18);
  const backGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uStarFlash: { value: 0 },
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
      uniform float uIntensity;
      uniform float uStarFlash;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - vec2(0.5, 0.46)) * vec2(1.45, 1.0);
        float r = length(p);
        float core = exp(-r * r * 5.2);
        float wide = exp(-r * r * 1.9);

        float breath = 0.92 + 0.08 * sin(uTime * 1.1);
        vec3 colEmerald = vec3(0.005, 0.042, 0.026);
        vec3 colGold = vec3(0.16, 0.095, 0.018);

        vec3 col = colEmerald * wide * 0.55 + colGold * core * (0.24 + 0.42 * uStarFlash);
        col *= breath * uIntensity;

        float mask = smoothstep(0.95, 0.15, r);
        gl_FragColor = vec4(col * mask, mask * uIntensity * 0.45);
      }
    `,
  });

  const backGlow = new THREE.Mesh(backGlowGeo, backGlowMat);
  backGlow.position.set(0, 0.6, -2.5);
  backGlow.renderOrder = -5;
  group.add(backGlow);

  scene.add(group);

  return {
    group,
    update(elapsed, state, camera) {
      domeMat.uniforms.uTime.value = elapsed;
      domeMat.uniforms.uAwaken.value = state.treeAssemble;
      domeMat.uniforms.uStarFlash.value = state.starFlash;

      floorMat.uniforms.uTime.value = elapsed;
      floorMat.uniforms.uIntensity.value = state.baseHalo;
      floorMat.uniforms.uStarFlash.value = state.starFlash;

      backGlowMat.uniforms.uTime.value = elapsed;
      backGlowMat.uniforms.uIntensity.value = state.treeAssemble * 0.85 + state.dustOpacity * 0.15;
      backGlowMat.uniforms.uStarFlash.value = state.starFlash;

      // Keep backdrop glow gently facing camera horizontally
      backGlow.quaternion.copy(camera.quaternion);
    },
  };
}
