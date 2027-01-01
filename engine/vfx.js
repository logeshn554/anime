import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createRng, randRange } from './prng.js';
import { BIO_CYAN_HEX, BLOOM_LAYER } from './shaders.js';

/**
 * Realistic Optics, Planar Reflections & Volumetric Anime VFX Module
 * - Real-time planar Reflector with masked roughness/puddle modulation
 * - Volumetric sun god-ray shafts + seeded floating dust motes
 * - Underground lab rising containment bubbles
 * - Rain streaks + cyan bio-energy aura sparks
 */

export function createMaskedPlanarReflector({
  width = 24,
  height = 24,
  textureWidth = 512,
  textureHeight = 512,
  color = 0x8ea0ba,
  opacity = 0.28,
  roughnessMap = null,
  puddleMode = false,
  y = 0.004,
} = {}) {
  const geo = new THREE.PlaneGeometry(width, height);
  const reflector = new Reflector(geo, {
    clipBias: 0.003,
    textureWidth,
    textureHeight,
    color,
  });

  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = y;
  reflector.userData.skipOutline = true;
  reflector.userData.isReflector = true;

  // Customize reflector shader to support translucent blend & masked puddle roughness
  const mat = reflector.material;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.uniforms.uReflectOpacity = { value: opacity };
  mat.uniforms.uRoughnessMap = { value: roughnessMap };
  mat.uniforms.uHasRoughnessMap = { value: roughnessMap ? 1.0 : 0.0 };
  mat.uniforms.uPuddleMode = { value: puddleMode ? 1.0 : 0.0 };

  mat.vertexShader = /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vSurfUv;
    void main() {
      vSurfUv = uv;
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  mat.fragmentShader = /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uReflectOpacity;
    uniform sampler2D uRoughnessMap;
    uniform float uHasRoughnessMap;
    uniform float uPuddleMode;
    varying vec4 vUv;
    varying vec2 vSurfUv;

    void main() {
      vec4 base = texture2DProj(tDiffuse, vUv);
      float mask = 1.0;
      if (uHasRoughnessMap > 0.5) {
        float r = texture2D(uRoughnessMap, vSurfUv * 3.0).r;
        // Low roughness = glossy varnish or wet puddle -> stronger reflection
        mask = uPuddleMode > 0.5
          ? smoothstep(0.55, 0.14, r)
          : mix(0.45, 1.0, 1.0 - r);
      }
      // Subtle edge fade so reflector blends seamlessly into baseboards
      vec2 edge = smoothstep(0.0, 0.06, vSurfUv) * smoothstep(1.0, 0.94, vSurfUv);
      float alpha = clamp(uReflectOpacity * mask * edge.x * edge.y, 0.0, 0.85);
      gl_FragColor = vec4(base.rgb * color, alpha);
    }
  `;

  return reflector;
}

/**
 * Volumetric dust god-ray shaft cone with soft Fresnel edge falloff.
 */
export function createGodRayShaft({
  topRadius = 0.75,
  bottomRadius = 2.6,
  length = 11.5,
  color = 0xfff0cc,
  opacity = 0.14,
} = {}) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, 24, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(vViewNormal, vViewDir)), 1.65);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 18.0 + uTime * 0.8);
        float a = fresnel * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.skipOutline = true;
  mesh.userData.isVfx = true;
  return mesh;
}

/**
 * Deterministic floating dust motes (pure function of time t).
 */
export function createDustMotes({
  count = 160,
  bounds = [14, 7, 14],
  offset = [0, 3.5, 0],
  color = 0xffe8bd,
  size = 0.08,
  seed = 'gym_dust',
  particleTexture = null,
} = {}) {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const basePos = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const x = offset[0] + randRange(rng, -bounds[0] * 0.5, bounds[0] * 0.5);
    const y = offset[1] + randRange(rng, -bounds[1] * 0.5, bounds[1] * 0.5);
    const z = offset[2] + randRange(rng, -bounds[2] * 0.5, bounds[2] * 0.5);
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    phases[i] = randRange(rng, 0, Math.PI * 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color,
    size,
    map: particleTexture,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.userData.skipOutline = true;
  points.userData.isVfx = true;
  points.frustumCulled = false;

  points.userData.update = (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const p = phases[i];
      arr[i * 3] = basePos[i * 3] + Math.sin(t * 0.45 + p) * 0.18;
      arr[i * 3 + 1] = basePos[i * 3 + 1] + Math.cos(t * 0.32 + p * 1.3) * 0.14;
      arr[i * 3 + 2] = basePos[i * 3 + 2] + Math.sin(t * 0.38 + p * 0.7) * 0.15;
    }
    geo.attributes.position.needsUpdate = true;
  };

  return points;
}

/**
 * Deterministic rising bubbles inside Secret Lab cyan containment chambers.
 */
export function createChamberBubbles({
  count = 48,
  radius = 0.52,
  height = 2.6,
  seed = 'chamber_bubbles',
  particleTexture = null,
} = {}) {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const angle = randRange(rng, 0, Math.PI * 2);
    const r = Math.sqrt(rng()) * radius;
    seeds.push({
      angle,
      r,
      y0: randRange(rng, 0, height),
      speed: randRange(rng, 0.35, 0.9),
      wobble: randRange(rng, 1.4, 3.2),
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xaaf7ff,
    size: 0.09,
    map: particleTexture,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.layers.enable(BLOOM_LAYER);
  pts.userData.skipOutline = true;
  pts.userData.isVfx = true;
  pts.frustumCulled = false;

  pts.userData.update = (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const y = (s.y0 + t * s.speed) % height;
      arr[i * 3] = Math.cos(s.angle + t * 0.4) * s.r + Math.sin(t * s.wobble + i) * 0.03;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(s.angle + t * 0.4) * s.r;
    }
    geo.attributes.position.needsUpdate = true;
  };
  pts.userData.update(0);
  return pts;
}

/**
 * Deterministic Cyan Bio-Energy Sparks orbiting Alex during power-up.
 */
export function createBioEnergySparks({
  count = 42,
  seed = 'alex_bio_sparks',
  particleTexture = null,
} = {}) {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const meta = [];
  for (let i = 0; i < count; i++) {
    meta.push({
      angle: randRange(rng, 0, Math.PI * 2),
      radius: randRange(rng, 0.22, 0.72),
      y0: randRange(rng, 0.15, 1.75),
      speed: randRange(rng, 0.5, 1.35),
      spin: randRange(rng, -1.8, 1.8),
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: BIO_CYAN_HEX,
    size: 0.085,
    map: particleTexture,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.layers.enable(BLOOM_LAYER);
  pts.userData.skipOutline = true;
  pts.userData.isVfx = true;
  pts.frustumCulled = false;

  pts.userData.update = (t, energyLevel = 0) => {
    pts.visible = energyLevel > 0.05;
    mat.opacity = Math.min(1.0, energyLevel * 1.15);
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const m = meta[i];
      const y = ((m.y0 + t * m.speed) % 1.75) + 0.08;
      const a = m.angle + t * m.spin;
      const r = m.radius * (0.75 + 0.25 * Math.sin(t * 4.0 + i));
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    geo.attributes.position.needsUpdate = true;
  };
  pts.userData.update(0, 0);
  return pts;
}

/**
 * Deterministic rain streak curtain for Alex's rainy night house exterior.
 */
export function createRainStreaks({ count = 240, width = 18, height = 10, depth = 14, seed = 'night_rain' } = {}) {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 6);
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({
      x: randRange(rng, -width / 2, width / 2),
      y0: randRange(rng, 0, height),
      z: randRange(rng, -depth / 2, depth / 2),
      speed: randRange(rng, 9.5, 14.5),
      len: randRange(rng, 0.35, 0.65),
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0x9ec8eb,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.userData.skipOutline = true;
  lines.userData.isVfx = true;
  lines.frustumCulled = false;

  lines.userData.update = (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      const y = height - (((height - d.y0) + t * d.speed) % height);
      const base = i * 6;
      arr[base] = d.x;
      arr[base + 1] = y;
      arr[base + 2] = d.z;
      arr[base + 3] = d.x - 0.08;
      arr[base + 4] = y - d.len;
      arr[base + 5] = d.z;
    }
    geo.attributes.position.needsUpdate = true;
  };
  lines.userData.update(0);
  return lines;
}
