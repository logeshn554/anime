import * as THREE from 'three';

/**
 * Hybrid 2.5D Realistic-Lighting Anime Shader Library
 * - 3-Step Cel Shading with Cool Indigo Shadow Tinting (#26325e)
 * - Directional Fresnel Rim Light + Stylized Specular Band
 * - Animated Glowing Cyan Bio-Energy Veins (uEnergyLevel 0..1, #00d9ff)
 * - Inverted-Hull Screen-Space Consistent Dark Indigo Ink Outlines (#1b1d2e)
 */

export const INK_COLOR_HEX = 0x1b1d2e;
export const SHADOW_TINT_HEX = 0x26325e;
export const BIO_CYAN_HEX = 0x00d9ff;
export const BLOOM_LAYER = 1;

const ANIME_TOON_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  uniform vec2 uUvRepeat;

  void main() {
    vUv = uv * uUvRepeat;
    vLocalPos = position;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * worldPosition;
    vViewPos = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ANIME_TOON_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform vec3 uBaseColor;
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec3 uShadowTint;
  uniform float uShadowStrength;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform vec3 uHemiSkyColor;
  uniform vec3 uHemiGroundColor;
  uniform float uAmbientBoost;

  uniform vec3 uRimColor;
  uniform float uRimPower;
  uniform float uRimIntensity;

  uniform float uSpecStrength;
  uniform float uSpecThreshold;

  // Secondary practical / containment accent light
  uniform vec3 uAccentLightPos;
  uniform vec3 uAccentLightColor;
  uniform float uAccentLightRange;
  uniform float uAccentLightIntensity;

  // Alex Bio-Energy Glowing Cyan Veins
  uniform float uHasVeins;
  uniform float uEnergyLevel;
  uniform vec3 uEnergyColor;
  uniform float uEnergyTime;
  uniform float uVeinScale;

  // Emissive override
  uniform vec3 uEmissive;
  uniform float uEmissiveIntensity;
  uniform float uOpacity;

  // Atmospheric distance fog
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uUseFog;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  // Procedural ridge-vein noise for cyan bio-energy beneath the skin
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float veinPattern(vec3 p, float t) {
    vec3 q = p * vec3(1.2, 0.55, 1.2) + vec3(0.0, -t * 0.45, 0.0);
    float n1 = noise3D(q * 3.8);
    float n2 = noise3D(q * 7.6 + vec3(n1 * 2.2, -n1 * 1.4, n1 * 1.8));
    float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
    float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
    float mainVein = pow(clamp(ridge1, 0.0, 1.0), 8.5);
    float fineVein = pow(clamp(ridge2, 0.0, 1.0), 10.0) * 0.65;
    float pulse = 0.78 + 0.22 * sin(t * 6.5 - p.y * 9.0 + n1 * 4.0);
    return clamp((mainVein + fineVein) * pulse, 0.0, 1.5);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);

    // Base albedo (linearized texture sample if bound)
    vec3 albedo = uBaseColor;
    if (uHasMap > 0.5) {
      vec4 tex = texture2D(uMap, vUv);
      albedo *= pow(tex.rgb, vec3(2.2));
    }

    // 3-Step Anime Cel Diffuse with crisp micro-AA transition
    float ndotl = dot(N, L);
    float step1 = smoothstep(-0.08, -0.02, ndotl); // deep shadow -> midtone
    float step2 = smoothstep(0.36, 0.42, ndotl);   // midtone -> lit key

    // Hemisphere ambient fill (cool shadow bounce)
    float hemiMix = N.y * 0.5 + 0.5;
    vec3 hemiColor = mix(uHemiGroundColor, uHemiSkyColor, hemiMix);

    // Cool indigo-blue shadow color (#26325e) — never flat black or grey
    vec3 deepShadow = mix(albedo * 0.36, albedo * uShadowTint * 1.15, uShadowStrength);
    deepShadow += hemiColor * albedo * (0.24 + uAmbientBoost);

    vec3 midTone = mix(deepShadow, albedo * (0.78 * uKeyLightColor + hemiColor * 0.26), 0.78);
    vec3 litTone = albedo * (1.06 * uKeyLightColor + hemiColor * 0.16);

    vec3 celColor = mix(deepShadow, midTone, step1);
    celColor = mix(celColor, litTone, step2);

    // Secondary practical accent point light (stepped hybrid)
    if (uAccentLightIntensity > 0.001) {
      vec3 toAccent = uAccentLightPos - vWorldPos;
      float dist = length(toAccent);
      float atten = clamp(1.0 - dist / max(uAccentLightRange, 0.1), 0.0, 1.0);
      atten = atten * atten;
      float aNdotL = max(dot(N, normalize(toAccent)), 0.0);
      float aStep = mix(smoothstep(0.05, 0.18, aNdotL), aNdotL, 0.35);
      celColor += albedo * uAccentLightColor * aStep * atten * uAccentLightIntensity;
    }

    // Crisp Cel Specular Highlight (for hair, leather, eyes, polished surfaces)
    if (uSpecStrength > 0.001) {
      vec3 H = normalize(L + V);
      float ndoth = max(dot(N, H), 0.0);
      float specBand = smoothstep(uSpecThreshold - 0.015, uSpecThreshold + 0.015, ndoth);
      celColor += uKeyLightColor * specBand * uSpecStrength * step1;
    }

    // Crisp Directional Fresnel Rim Light
    float fresnel = 1.0 - max(dot(N, V), 0.0);
    float rimMask = smoothstep(0.55, 0.68, pow(fresnel, uRimPower));
    float lightRimGate = smoothstep(-0.35, 0.25, ndotl);
    celColor += uRimColor * rimMask * (0.35 + 0.65 * lightRimGate) * uRimIntensity;

    // Animated Cyan Bio-Energy Veins beneath skin (Alex Level 1-6 power-up)
    if (uHasVeins > 0.5 && uEnergyLevel > 0.005) {
      float veins = veinPattern(vLocalPos * uVeinScale, uEnergyTime);
      float subSurfaceGlow = pow(fresnel, 2.2) * 0.45 * uEnergyLevel;
      float veinCore = smoothstep(0.22, 0.65, veins) * uEnergyLevel;
      // Push core over 1.2 so Selective Bloom ignites cyan veins brightly
      vec3 veinEmission = uEnergyColor * (veinCore * 2.4 + veins * uEnergyLevel * 0.9 + subSurfaceGlow);
      // Slight hot white-cyan center in the strongest veins
      veinEmission += vec3(0.6, 0.95, 1.0) * smoothstep(0.58, 0.92, veins) * uEnergyLevel * 1.1;
      celColor += veinEmission;
    }

    // Explicit Emissive (windows, lamps, glowing lab chambers, cyan eyes)
    celColor += uEmissive * uEmissiveIntensity;

    // Atmospheric distance fog
    if (uUseFog > 0.5) {
      float depth = length(vViewPos);
      float fogFactor = smoothstep(uFogNear, uFogFar, depth);
      celColor = mix(celColor, uFogColor, fogFactor);
    }

    // Convert linear back to sRGB for display / composer pipeline
    vec3 outColor = pow(max(celColor, vec3(0.0)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(outColor, uOpacity);
  }
`;

export function createAnimeToonMaterial(options = {}) {
  const {
    color = 0xffffff,
    map = null,
    uvRepeat = [1, 1],
    shadowTint = SHADOW_TINT_HEX,
    shadowStrength = 0.72,
    rimColor = 0xcfe8ff,
    rimPower = 2.6,
    rimIntensity = 0.34,
    specStrength = 0.08,
    specThreshold = 0.94,
    ambientBoost = 0.06,
    hasVeins = false,
    veinScale = 4.2,
    energyLevel = 0.0,
    emissive = 0x000000,
    emissiveIntensity = 0.0,
    side = THREE.FrontSide,
    transparent = false,
    opacity = 1.0,
    depthWrite = true,
  } = options;

  const baseColor = new THREE.Color(color).convertSRGBToLinear();
  const shadowColor = new THREE.Color(shadowTint).convertSRGBToLinear();
  const rimCol = new THREE.Color(rimColor).convertSRGBToLinear();
  const emCol = new THREE.Color(emissive).convertSRGBToLinear();
  const energyCol = new THREE.Color(BIO_CYAN_HEX).convertSRGBToLinear();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: baseColor },
      uMap: { value: map },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uUvRepeat: { value: new THREE.Vector2(uvRepeat[0], uvRepeat[1]) },
      uShadowTint: { value: shadowColor },
      uShadowStrength: { value: shadowStrength },
      uKeyLightDir: { value: new THREE.Vector3(0.55, 0.78, 0.42).normalize() },
      uKeyLightColor: { value: new THREE.Color(0xfff1dc).convertSRGBToLinear() },
      uHemiSkyColor: { value: new THREE.Color(0x88b4e8).convertSRGBToLinear() },
      uHemiGroundColor: { value: new THREE.Color(0x3a3248).convertSRGBToLinear() },
      uAmbientBoost: { value: ambientBoost },
      uRimColor: { value: rimCol },
      uRimPower: { value: rimPower },
      uRimIntensity: { value: rimIntensity },
      uSpecStrength: { value: specStrength },
      uSpecThreshold: { value: specThreshold },
      uAccentLightPos: { value: new THREE.Vector3(0, 2, 0) },
      uAccentLightColor: { value: new THREE.Color(BIO_CYAN_HEX).convertSRGBToLinear() },
      uAccentLightRange: { value: 12.0 },
      uAccentLightIntensity: { value: 0.0 },
      uHasVeins: { value: hasVeins ? 1.0 : 0.0 },
      uEnergyLevel: { value: energyLevel },
      uEnergyColor: { value: energyCol },
      uEnergyTime: { value: 0.0 },
      uVeinScale: { value: veinScale },
      uEmissive: { value: emCol },
      uEmissiveIntensity: { value: emissiveIntensity },
      uOpacity: { value: opacity },
      uFogColor: { value: new THREE.Color(0x1b2238).convertSRGBToLinear() },
      uFogNear: { value: 18.0 },
      uFogFar: { value: 65.0 },
      uUseFog: { value: 0.0 },
    },
    vertexShader: ANIME_TOON_VERTEX,
    fragmentShader: ANIME_TOON_FRAGMENT,
    side,
    transparent,
    depthWrite,
  });

  mat.userData.isAnimeToon = true;
  mat.userData.hasVeins = hasVeins;
  return mat;
}

/**
 * Computes averaged smooth normals across coincident vertex positions so
 * inverted-hull outlines never split apart along hard box/cylinder UV seams.
 */
export function computeAveragedSmoothNormals(geometry) {
  const posAttr = geometry.attributes.position;
  if (!posAttr) return geometry;

  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const normAttr = geometry.attributes.normal;
  const count = posAttr.count;
  const buckets = new Map();

  for (let i = 0; i < count; i++) {
    const key = `${Math.round(posAttr.getX(i) * 1000)},${Math.round(posAttr.getY(i) * 1000)},${Math.round(posAttr.getZ(i) * 1000)}`;
    let acc = buckets.get(key);
    if (!acc) {
      acc = [0, 0, 0];
      buckets.set(key, acc);
    }
    acc[0] += normAttr.getX(i);
    acc[1] += normAttr.getY(i);
    acc[2] += normAttr.getZ(i);
  }

  const smooth = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(posAttr.getX(i) * 1000)},${Math.round(posAttr.getY(i) * 1000)},${Math.round(posAttr.getZ(i) * 1000)}`;
    const acc = buckets.get(key);
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    smooth[i * 3] = acc[0] / len;
    smooth[i * 3 + 1] = acc[1] / len;
    smooth[i * 3 + 2] = acc[2] / len;
  }

  geometry.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
  return geometry;
}

const OUTLINE_VERTEX = /* glsl */ `
  attribute vec3 aSmoothNormal;
  uniform float uThickness;
  uniform float uMinWorld;
  uniform float uMaxWorld;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    // Scale extrusion by clip-space w for uniform screen-space ink line thickness
    float distScale = clamp(clipPos.w * uThickness, uMinWorld, uMaxWorld);
    vec3 extruded = position + normalize(aSmoothNormal) * distScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
  }
`;

const OUTLINE_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform vec3 uInkColor;
  void main() {
    gl_FragColor = vec4(uInkColor, 1.0);
  }
`;

const sharedOutlineMaterials = new Map();

export function getOutlineMaterial(thickness = 0.0022, inkColor = INK_COLOR_HEX) {
  const key = `${thickness.toFixed(5)}_${inkColor}`;
  if (sharedOutlineMaterials.has(key)) {
    return sharedOutlineMaterials.get(key);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uMinWorld: { value: thickness * 1.1 },
      uMaxWorld: { value: thickness * 6.5 },
      uInkColor: { value: new THREE.Color(inkColor) },
    },
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 2.0,
    depthWrite: true,
  });
  mat.userData.isOutlineMaterial = true;
  sharedOutlineMaterials.set(key, mat);
  return mat;
}

/**
 * Attaches an inverted-hull BackSide ink outline directly as a child of a mesh
 * so it follows the exact skeleton/joint hierarchy automatically.
 */
export function attachInkOutline(mesh, thickness = 0.0021, inkColor = INK_COLOR_HEX) {
  if (!mesh.isMesh || !mesh.geometry || mesh.userData.skipOutline || mesh.userData.isOutline) {
    return null;
  }
  if (!mesh.geometry.attributes.aSmoothNormal) {
    computeAveragedSmoothNormals(mesh.geometry);
  }
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(thickness, inkColor));
  outline.name = `${mesh.name || 'mesh'}_inkOutline`;
  outline.userData.isOutline = true;
  outline.userData.skipOutline = true;
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.renderOrder = -1;
  mesh.add(outline);
  return outline;
}

export function applyOutlinesToCharacter(root, thickness = 0.0021) {
  const meshes = [];
  root.traverse((obj) => {
    if (obj.isMesh && !obj.userData.skipOutline && !obj.userData.isOutline) {
      meshes.push(obj);
    }
  });
  for (const m of meshes) {
    const customT = m.userData.outlineThickness ?? thickness;
    attachInkOutline(m, customT, INK_COLOR_HEX);
  }
}

/**
 * Synchronizes lighting, shadow tint, fog, and accent lights across all
 * custom Anime Toon materials in the scene.
 */
export function syncSceneToonUniforms(scene, config) {
  const {
    keyLightDir = new THREE.Vector3(0.55, 0.78, 0.42).normalize(),
    keyLightColor = 0xfff1dc,
    hemiSkyColor = 0x8bb6ea,
    hemiGroundColor = 0x3b334f,
    shadowTint = SHADOW_TINT_HEX,
    accentPos = null,
    accentColor = BIO_CYAN_HEX,
    accentRange = 12.0,
    accentIntensity = 0.0,
    fogColor = 0x1b2238,
    fogNear = 18.0,
    fogFar = 65.0,
    useFog = false,
    time = 0.0,
  } = config || {};

  const kCol = new THREE.Color(keyLightColor).convertSRGBToLinear();
  const skyCol = new THREE.Color(hemiSkyColor).convertSRGBToLinear();
  const grdCol = new THREE.Color(hemiGroundColor).convertSRGBToLinear();
  const shCol = new THREE.Color(shadowTint).convertSRGBToLinear();
  const accCol = new THREE.Color(accentColor).convertSRGBToLinear();
  const fgCol = new THREE.Color(fogColor).convertSRGBToLinear();

  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat.userData || !mat.userData.isAnimeToon) continue;
      const u = mat.uniforms;
      u.uKeyLightDir.value.copy(keyLightDir).normalize();
      u.uKeyLightColor.value.copy(kCol);
      u.uHemiSkyColor.value.copy(skyCol);
      u.uHemiGroundColor.value.copy(grdCol);
      u.uShadowTint.value.copy(shCol);
      if (accentPos) {
        u.uAccentLightPos.value.copy(accentPos);
      }
      u.uAccentLightColor.value.copy(accCol);
      u.uAccentLightRange.value = accentRange;
      u.uAccentLightIntensity.value = accentIntensity;
      u.uFogColor.value.copy(fgCol);
      u.uFogNear.value = fogNear;
      u.uFogFar.value = fogFar;
      u.uUseFog.value = useFog ? 1.0 : 0.0;
      u.uEnergyTime.value = time;
    }
  });
}
