import * as THREE from 'three';

/**
 * Layer 5: Foreground & Midground Luxury Snowfall
 * - Delicate, restrained soft-bokeh snowfall drifting slowly downward
 * - Warm ivory / pale champagne tint that harmonizes with black-gold & emerald
 * - Larger soft out-of-focus foreground flakes + tiny distant specks
 */
export function createSnowAtmosphereLayer(scene) {
  const COUNT = 440;
  const positions = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT * 4); // x: size, y: fallSpeed, z: swayPhase, w: softness

  const spreadX = 24;
  const spreadY = 18;
  const spreadZ = 22;

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const i4 = i * 4;

    // Distribute across foreground & midground around the camera-tree axis
    positions[i3] = (Math.random() - 0.5) * spreadX;
    positions[i3 + 1] = (Math.random() - 0.5) * spreadY;
    positions[i3 + 2] = (Math.random() - 0.35) * spreadZ; // slightly biased toward foreground

    const isForeground = Math.random() < 0.22;
    seeds[i4] = isForeground ? 3.8 + Math.random() * 4.4 : 1.1 + Math.random() * 2.1; // diameter
    seeds[i4 + 1] = 0.34 + Math.random() * 0.48; // slow serene fall speed
    seeds[i4 + 2] = Math.random() * Math.PI * 2; // sway phase
    seeds[i4 + 3] = isForeground ? 1.0 : 0.35; // bokeh softness
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSpreadY: { value: spreadY },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;

      uniform float uTime;
      uniform float uOpacity;
      uniform float uPixelRatio;
      uniform float uSpreadY;

      varying float vAlpha;
      varying float vSoftness;

      void main() {
        float baseSize = aSeed.x;
        float speed = aSeed.y;
        float phase = aSeed.z;
        float softness = aSeed.w;

        vec3 pos = position;

        // Seamless vertical descent
        float halfY = uSpreadY * 0.5;
        pos.y = mod(pos.y - uTime * speed + halfY, uSpreadY) - halfY;

        // Gentle atmospheric air-current sway
        pos.x += sin(uTime * 0.42 + phase + pos.y * 0.22) * 0.58;
        pos.z += cos(uTime * 0.35 + phase * 1.4) * 0.36;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Fade smoothly near top and bottom bounds so snowflakes never pop in/out
        float edgeY = smoothstep(halfY, halfY - 2.6, abs(pos.y));
        float dist = max(1.8, -mvPos.z);

        // Soften opacity when very close to camera lens (cinematic foreground bokeh)
        float nearFade = smoothstep(1.6, 4.4, dist);
        float glint = 0.72 + 0.28 * sin(uTime * 1.6 + phase * 3.0);

        vAlpha = edgeY * nearFade * glint * uOpacity * mix(0.78, 0.46, softness);
        vSoftness = softness;

        gl_PointSize = clamp(baseSize * uPixelRatio * (19.5 / dist), 1.8, 46.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vSoftness;

      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        // Soft out-of-focus optical bokeh circle for foreground, crisper flake for midground
        float crisp = exp(-d * d * 18.0);
        float bokeh = smoothstep(0.5, 0.14, d) * (0.72 + 0.28 * exp(-d * d * 7.0));
        float shape = mix(crisp, bokeh, vSoftness);

        // Warm pale champagne-ivory snow so it never breaks the luxury black-gold palette
        vec3 col = mix(vec3(0.95, 0.94, 0.9), vec3(1.0, 0.94, 0.8), 0.35);
        gl_FragColor = vec4(col * shape * vAlpha, shape * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'SnowAtmosphere';
  points.frustumCulled = false;
  scene.add(points);

  return {
    points,
    setPixelRatio(pr) {
      material.uniforms.uPixelRatio.value = pr;
    },
    update(elapsed, state) {
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uOpacity.value = state.snowOpacity;
    },
  };
}
