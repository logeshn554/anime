import * as THREE from 'three';
import {
  applyOutlinesToCharacter,
  BIO_CYAN_HEX,
  BLOOM_LAYER,
  createAnimeToonMaterial,
} from '../../engine/shaders.js';
import { AnimeFaceRig } from '../../engine/faceRig.js';
import { computeAutoBlink, computeIdleBreath, clamp } from '../../engine/anim.js';

/**
 * Shared Articulated Anime Character Rig Builder (1 unit = 1 meter)
 * - Exact foot sole grounding at y = 0.000 (zero floating feet)
 * - Sculpted anime head LatheGeometry (tapered chin & jaw)
 * - Curved conforming 2D Canvas Projected Face Plate + Selective Bloom Eye Overlay
 * - Floating 2D Comic Overlay (?, !, sweat drop)
 * - Hierarchical joints: pelvis, spine, chest, neck, head, hairSway,
 *   left/right shoulder, elbow, wrist, hip, knee, ankle
 * - Inverted-hull dark indigo (#1b1d2e) ink outlines bound to exact hierarchy
 */

const VEIN_BLOOM_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VEIN_BLOOM_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uEnergyLevel;
  uniform float uEnergyTime;
  uniform float uVeinScale;
  uniform vec3 uEnergyColor;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }
  void main() {
    if (uEnergyLevel < 0.02) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
    vec3 p = vLocalPos * uVeinScale;
    vec3 q = p * vec3(1.2, 0.55, 1.2) + vec3(0.0, -uEnergyTime * 0.45, 0.0);
    float n1 = noise3D(q * 3.8);
    float n2 = noise3D(q * 7.6 + vec3(n1 * 2.2, -n1 * 1.4, n1 * 1.8));
    float ridge1 = pow(clamp(1.0 - abs(n1 * 2.0 - 1.0), 0.0, 1.0), 8.0);
    float ridge2 = pow(clamp(1.0 - abs(n2 * 2.0 - 1.0), 0.0, 1.0), 9.5) * 0.6;
    float pulse = 0.78 + 0.22 * sin(uEnergyTime * 6.5 - p.y * 9.0 + n1 * 4.0);
    float v = smoothstep(0.18, 0.65, (ridge1 + ridge2) * pulse) * uEnergyLevel;
    vec3 col = uEnergyColor * v * 1.65;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createVeinBloomMaterial(veinScale = 14.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uEnergyLevel: { value: 0.0 },
      uEnergyTime: { value: 0.0 },
      uVeinScale: { value: veinScale },
      uEnergyColor: { value: new THREE.Color(BIO_CYAN_HEX) },
    },
    vertexShader: VEIN_BLOOM_VERTEX,
    fragmentShader: VEIN_BLOOM_FRAGMENT,
  });
}

function createAnimeHeadGeometry(radius = 0.112) {
  // Sculpted anime cranium + softly tapered jaw & pointed chin
  const pts = [
    new THREE.Vector2(0.0, -radius * 1.12),       // chin tip
    new THREE.Vector2(radius * 0.42, -radius * 0.96),
    new THREE.Vector2(radius * 0.74, -radius * 0.62), // jawline
    new THREE.Vector2(radius * 0.92, -radius * 0.18), // cheek
    new THREE.Vector2(radius * 0.98, radius * 0.28),  // temple
    new THREE.Vector2(radius * 0.92, radius * 0.72),  // forehead
    new THREE.Vector2(radius * 0.64, radius * 1.02),
    new THREE.Vector2(0.0, radius * 1.12),            // crown
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(0.95, 1.0, 1.02); // slightly oval anime proportions
  geo.computeVertexNormals();
  return geo;
}

function createConformingFacePlateGeometry(radius = 0.112) {
  // Curved shell matching front (+Z) of the anime head cleanly with zero clipping.
  // In Three.js SphereGeometry, phi = PI/2 points straight at +Z (x = -cos(phi)*sin(theta), z = sin(phi)*sin(theta))
  // and u runs left-to-right across the front face.
  const geo = new THREE.SphereGeometry(
    radius * 1.032,
    22,
    18,
    Math.PI * 0.23,
    Math.PI * 0.54,
    Math.PI * 0.28,
    Math.PI * 0.50
  );
  geo.scale(0.95, 1.0, 1.03);
  return geo;
}

export function createHairStrandGeometry(length = 0.18, radius = 0.032) {
  const geo = new THREE.ConeGeometry(radius, length, 6, 3);
  geo.translate(0, -length * 0.5, 0);
  // Subtle natural anime curve backward/inward
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.abs(y) / length;
    pos.setZ(i, pos.getZ(i) + t * t * 0.022);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildHumanoidRig(config, textures) {
  const {
    name = 'Character',
    height = 1.73,
    shoulderWidth = 0.38,
    chestDepth = 0.20,
    waistWidth = 0.27,
    hipWidth = 0.30,
    limbScale = 1.0,
    skinColor = 0xf2cfb8,
    shirtColor = 0xf2f4f8,
    pantsColor = 0x1e2230,
    shoeColor = 0x1e202c,
    shoeTrimColor = 0xe8ecf5,
    hairColor = 0x1e202e,
    jacketColor = null,
    jacketSleeveColor = null,
    skirtMode = false,
    skirtColor = 0x223052,
    sockColor = 0x1f2436,
    shortSleeves = true,
    hasVeins = false,
    faceProfile = {},
    outlineThickness = 0.0021,
  } = config;

  const s = height / 1.73; // uniform scale relative to 1.73m reference
  const root = new THREE.Group();
  root.name = name;

  const fabricMap = textures?.fabric || null;

  // Materials
  const skinMat = createAnimeToonMaterial({
    color: skinColor,
    rimColor: 0xffe4d0,
    rimIntensity: 0.28,
    specStrength: 0.04,
  });

  const veinSkinMat = hasVeins
    ? createAnimeToonMaterial({
        color: skinColor,
        rimColor: 0x99ecff,
        rimIntensity: 0.34,
        hasVeins: true,
        veinScale: 16.0,
        energyLevel: 0.0,
      })
    : skinMat;

  const veinBloomMat = hasVeins ? createVeinBloomMaterial(16.0) : null;

  const shirtMat = createAnimeToonMaterial({
    color: shirtColor,
    map: fabricMap,
    uvRepeat: [2, 2],
    rimColor: 0xdcecff,
    rimIntensity: 0.3,
  });

  const pantsMat = createAnimeToonMaterial({
    color: pantsColor,
    map: fabricMap,
    uvRepeat: [2, 3],
    rimColor: 0x9ab8e8,
    rimIntensity: 0.28,
  });

  const shoeMat = createAnimeToonMaterial({
    color: shoeColor,
    rimColor: 0xb0c8f0,
    rimIntensity: 0.25,
    specStrength: 0.14,
  });

  const shoeTrimMat = createAnimeToonMaterial({
    color: shoeTrimColor,
    rimIntensity: 0.2,
  });

  const hairMat = createAnimeToonMaterial({
    color: hairColor,
    rimColor: 0x9ec8ff,
    rimIntensity: 0.38,
    specStrength: 0.24,
    specThreshold: 0.91,
  });

  const jacketMat = jacketColor
    ? createAnimeToonMaterial({
        color: jacketColor,
        map: fabricMap,
        uvRepeat: [2, 2],
        rimColor: 0xc2daff,
        rimIntensity: 0.34,
      })
    : null;

  const jacketSleeveMat = jacketSleeveColor
    ? createAnimeToonMaterial({
        color: jacketSleeveColor,
        map: fabricMap,
        uvRepeat: [2, 2],
        rimColor: 0xfff0d8,
        rimIntensity: 0.32,
        specStrength: 0.12,
      })
    : jacketMat;

  const skirtMat = skirtMode
    ? createAnimeToonMaterial({
        color: skirtColor,
        map: fabricMap,
        uvRepeat: [3, 1],
        rimColor: 0xa4c0ef,
        rimIntensity: 0.3,
      })
    : null;

  const sockMat = createAnimeToonMaterial({
    color: sockColor,
    rimIntensity: 0.2,
  });

  // Exact vertical landmarks (grounded so sole bottom = 0.000)
  const soleH = 0.026 * s;
  const footH = 0.068 * s;
  const ankleY = footH;
  const kneeY = 0.48 * s;
  const hipY = 0.90 * s;
  const shinLen = kneeY - ankleY;
  const thighLen = hipY - kneeY;
  const torsoLowerLen = 0.16 * s;
  const torsoUpperLen = 0.34 * s;
  const neckLen = 0.095 * s;
  const headRadius = 0.112 * s;

  const upperArmLen = 0.27 * s;
  const forearmLen = 0.255 * s;

  // Ground Contact Shadow Disc (y = 0.008)
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.36 * s, 24),
    new THREE.MeshBasicMaterial({
      map: textures?.contactShadow || null,
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  contactShadow.userData.skipOutline = true;
  contactShadow.userData.isVfx = true;
  root.add(contactShadow);

  // Articulated Skeleton Hierarchy
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, hipY, 0);
  root.add(pelvis);

  // Pelvis / hip block
  const pelvisGeo = new THREE.CylinderGeometry(
    waistWidth * 0.48 * s,
    hipWidth * 0.48 * s,
    0.15 * s,
    14
  );
  pelvisGeo.scale(1.0, 1.0, 0.68);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, skirtMode ? skirtMat : pantsMat);
  pelvisMesh.position.y = 0.02 * s;
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Pleated Skirt if skirtMode (Emma)
  let skirtGroup = null;
  if (skirtMode) {
    skirtGroup = new THREE.Group();
    skirtGroup.position.y = 0.06 * s;
    const skirtGeo = new THREE.CylinderGeometry(
      waistWidth * 0.50 * s,
      hipWidth * 0.80 * s,
      0.38 * s,
      18,
      1,
      false
    );
    skirtGeo.scale(1.0, 1.0, 0.78);
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.position.y = -0.17 * s;
    skirtMesh.castShadow = true;
    skirtGroup.add(skirtMesh);

    // Pleat ribs around skirt hem
    const pleatGeo = new THREE.BoxGeometry(0.016 * s, 0.36 * s, 0.014 * s);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const p = new THREE.Mesh(pleatGeo, skirtMat);
      p.position.set(Math.sin(a) * hipWidth * 0.62 * s, -0.17 * s, Math.cos(a) * hipWidth * 0.48 * s);
      p.rotation.y = a;
      p.rotation.x = -0.18;
      p.userData.skipOutline = true;
      skirtGroup.add(p);
    }
    pelvis.add(skirtGroup);
  }

  // Spine & Chest
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.08 * s, 0);
  pelvis.add(spine);

  const waistMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(waistWidth * 0.52 * s, waistWidth * 0.47 * s, torsoLowerLen, 14).scale(1, 1, 0.68),
    jacketMat || shirtMat
  );
  waistMesh.position.y = torsoLowerLen * 0.5;
  waistMesh.castShadow = true;
  spine.add(waistMesh);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, torsoLowerLen, 0);
  spine.add(chest);

  const chestW = shoulderWidth * 0.46 * s;
  const chestGeo = new THREE.CylinderGeometry(chestW, waistWidth * 0.51 * s, torsoUpperLen, 16);
  chestGeo.scale(1.0, 1.0, (chestDepth * s) / (chestW * 1.9));
  const chestMesh = new THREE.Mesh(chestGeo, jacketMat || shirtMat);
  chestMesh.position.y = torsoUpperLen * 0.5;
  chestMesh.castShadow = true;
  chest.add(chestMesh);

  // Shirt collar
  const collarMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * s, 0.082 * s, 0.045 * s, 12),
    shirtMat
  );
  collarMesh.position.y = torsoUpperLen + 0.01 * s;
  chest.add(collarMesh);

  // Neck & Head
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, torsoUpperLen + 0.01 * s, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048 * s, 0.056 * s, neckLen, 12),
    veinSkinMat
  );
  neckMesh.position.y = neckLen * 0.5;
  neckMesh.castShadow = true;
  if (hasVeins) {
    neckMesh.userData.veinMesh = true;
    neckMesh.userData.bloomMaterial = veinBloomMat;
  }
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, neckLen + headRadius * 0.78, 0.006 * s);
  neck.add(head);

  const headMesh = new THREE.Mesh(createAnimeHeadGeometry(headRadius), skinMat);
  headMesh.name = `${name}_headMesh`;
  headMesh.castShadow = true;
  headMesh.userData.outlineThickness = outlineThickness * 0.88;
  head.add(headMesh);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.022 * s, 8, 8);
  earGeo.scale(0.55, 1.15, 0.7);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * headRadius * 0.93, -0.01 * s, -0.005 * s);
    ear.userData.outlineThickness = outlineThickness * 0.7;
    head.add(ear);
  }

  // 2D Canvas Projected Face Rig on conforming curved face shell
  const faceRig = new AnimeFaceRig({
    skinColor: `#${new THREE.Color(skinColor).getHexString()}`,
    ...faceProfile,
  });

  const faceGeo = createConformingFacePlateGeometry(headRadius);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceRig.texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const facePlate = new THREE.Mesh(faceGeo, faceMat);
  facePlate.name = `${name}_facePlate`;
  facePlate.position.set(0, -0.004 * s, 0.003 * s);
  facePlate.userData.skipOutline = true;
  head.add(facePlate);

  // Separate Emissive Eye Glow Shell for Selective Bloom (BLOOM_LAYER = 1)
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    map: faceRig.emissiveTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.0,
  });
  const eyeGlowPlate = new THREE.Mesh(faceGeo, eyeGlowMat);
  eyeGlowPlate.position.set(0, -0.004 * s, 0.005 * s);
  eyeGlowPlate.userData.skipOutline = true;
  eyeGlowPlate.userData.isVfx = true;
  eyeGlowPlate.layers.enable(BLOOM_LAYER);
  head.add(eyeGlowPlate);

  // Floating 2D Comic Overlay Billboard (?, !, sweat drop)
  const comicSpriteMat = new THREE.SpriteMaterial({
    map: faceRig.comicTexture,
    transparent: true,
    depthWrite: false,
  });
  const comicSprite = new THREE.Sprite(comicSpriteMat);
  comicSprite.position.set(headRadius * 1.45, headRadius * 1.25, 0.02);
  comicSprite.scale.set(0.22 * s, 0.22 * s, 1);
  comicSprite.visible = false;
  comicSprite.userData.skipOutline = true;
  comicSprite.userData.isVfx = true;
  head.add(comicSprite);

  // Secondary Hair Sway Pivot
  const hairGroup = new THREE.Group();
  hairGroup.name = 'hairGroup';
  head.add(hairGroup);

  const hairSway = new THREE.Group();
  hairSway.name = 'hairSway';
  hairGroup.add(hairSway);

  // Arms builder (Left = +X, Right = -X in character facing +Z convention)
  const buildArm = (side) => {
    const prefix = side > 0 ? 'left' : 'right';
    const shoulder = new THREE.Group();
    shoulder.name = `${prefix}Shoulder`;
    shoulder.position.set(side * (shoulderWidth * 0.50 * s), torsoUpperLen - 0.045 * s, 0);
    chest.add(shoulder);

    const sleeveMat = jacketSleeveMat || shirtMat;
    const upperR = 0.043 * limbScale * s;
    const lowerR = 0.035 * limbScale * s;

    // Shoulder joint cap
    const cap = new THREE.Mesh(new THREE.SphereGeometry(upperR * 1.12, 12, 10), sleeveMat);
    shoulder.add(cap);

    if (shortSleeves && !jacketMat) {
      // Short sleeve cuff + exposed lower upper-arm
      const sleeveLen = upperArmLen * 0.58;
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(upperR * 1.16, upperR * 1.10, sleeveLen, 12),
        shirtMat
      );
      sleeve.position.y = -sleeveLen * 0.5;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const skinArmLen = upperArmLen * 0.52;
      const skinArm = new THREE.Mesh(
        new THREE.CylinderGeometry(upperR * 0.88, lowerR * 1.02, skinArmLen, 12),
        veinSkinMat
      );
      skinArm.position.y = -(upperArmLen - skinArmLen * 0.5);
      skinArm.castShadow = true;
      if (hasVeins) {
        skinArm.userData.veinMesh = true;
        skinArm.userData.bloomMaterial = veinBloomMat;
      }
      shoulder.add(skinArm);
    } else {
      const upperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(upperR * 1.15, lowerR * 1.18, upperArmLen, 12),
        sleeveMat
      );
      upperArm.position.y = -upperArmLen * 0.5;
      upperArm.castShadow = true;
      shoulder.add(upperArm);
    }

    const elbow = new THREE.Group();
    elbow.name = `${prefix}Elbow`;
    elbow.position.set(0, -upperArmLen, 0);
    shoulder.add(elbow);

    const elbowMat = shortSleeves && !jacketMat ? veinSkinMat : sleeveMat;
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(lowerR * 1.02, 10, 8), elbowMat);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(lowerR * 1.02, lowerR * 0.78, forearmLen, 12),
      shortSleeves && !jacketMat ? veinSkinMat : sleeveMat
    );
    forearm.position.y = -forearmLen * 0.5;
    forearm.castShadow = true;
    if (hasVeins && shortSleeves && !jacketMat) {
      forearm.userData.veinMesh = true;
      forearm.userData.bloomMaterial = veinBloomMat;
    }
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.name = `${prefix}Wrist`;
    wrist.position.set(0, -forearmLen, 0);
    elbow.add(wrist);

    // Sculpted anime hand (palm + curled fingers + thumb)
    const handPalm = new THREE.Mesh(
      new THREE.BoxGeometry(0.056 * s, 0.072 * s, 0.032 * s),
      veinSkinMat
    );
    handPalm.position.set(0, -0.036 * s, 0.005 * s);
    handPalm.userData.outlineThickness = outlineThickness * 0.75;
    if (hasVeins) {
      handPalm.userData.veinMesh = true;
      handPalm.userData.bloomMaterial = veinBloomMat;
    }
    wrist.add(handPalm);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011 * s, 0.025 * s, 4, 6),
      veinSkinMat
    );
    thumb.position.set(-side * 0.028 * s, -0.024 * s, 0.022 * s);
    thumb.rotation.z = side * 0.45;
    thumb.userData.outlineThickness = outlineThickness * 0.65;
    if (hasVeins) {
      thumb.userData.veinMesh = true;
      thumb.userData.bloomMaterial = veinBloomMat;
    }
    wrist.add(thumb);

    return { shoulder, elbow, wrist };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Legs builder — Exact sole bottom at y = 0.000
  const buildLeg = (side) => {
    const prefix = side > 0 ? 'left' : 'right';
    const hip = new THREE.Group();
    hip.name = `${prefix}Hip`;
    hip.position.set(side * (hipWidth * 0.30 * s), 0, 0);
    pelvis.add(hip);

    const thighRTop = 0.068 * limbScale * s;
    const thighRBot = 0.052 * limbScale * s;
    const shinRTop = 0.048 * limbScale * s;
    const shinRBot = 0.036 * limbScale * s;

    const thighMat = skirtMode ? skinMat : pantsMat;
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(thighRTop, thighRBot, thighLen, 12),
      thighMat
    );
    thigh.position.y = -thighLen * 0.5;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.name = `${prefix}Knee`;
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(shinRTop * 1.04, 10, 8), thighMat);
    knee.add(kneeCap);

    if (skirtMode) {
      // Exposed upper calf + dark school sock on lower shin
      const skinShinLen = shinLen * 0.46;
      const sockShinLen = shinLen * 0.56;
      const skinShin = new THREE.Mesh(
        new THREE.CylinderGeometry(shinRTop, shinRBot * 1.15, skinShinLen, 12),
        skinMat
      );
      skinShin.position.y = -skinShinLen * 0.5;
      skinShin.castShadow = true;
      knee.add(skinShin);

      const sockShin = new THREE.Mesh(
        new THREE.CylinderGeometry(shinRBot * 1.18, shinRBot * 0.98, sockShinLen, 12),
        sockMat
      );
      sockShin.position.y = -(shinLen - sockShinLen * 0.5);
      sockShin.castShadow = true;
      knee.add(sockShin);
    } else {
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(shinRTop * 1.08, shinRBot * 1.12, shinLen, 12),
        pantsMat
      );
      shin.position.y = -shinLen * 0.5;
      shin.castShadow = true;
      knee.add(shin);
    }

    // Ankle pivot sits at y = footH above ground -> shoe sole bottom reaches exact y = -footH => world y = 0.000!
    const ankle = new THREE.Group();
    ankle.name = `${prefix}Ankle`;
    ankle.position.set(0, -shinLen, 0);
    knee.add(ankle);

    // Sculpted sneaker/loafer (upper + sole trim, bottom at exactly -footH)
    const shoeUpperH = footH - soleH;
    const shoeUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * s, shoeUpperH, 0.22 * s),
      shoeMat
    );
    shoeUpper.position.set(0, -shoeUpperH * 0.5, 0.042 * s);
    shoeUpper.castShadow = true;
    ankle.add(shoeUpper);

    const shoeToe = new THREE.Mesh(
      new THREE.SphereGeometry(0.044 * s, 10, 8).scale(1.0, 0.62, 1.15),
      shoeMat
    );
    shoeToe.position.set(0, -shoeUpperH * 0.58, 0.145 * s);
    ankle.add(shoeToe);

    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.092 * s, soleH, 0.245 * s),
      shoeTrimMat
    );
    shoeSole.position.set(0, -(shoeUpperH + soleH * 0.5), 0.048 * s);
    ankle.add(shoeSole);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const joints = {
    pelvis,
    spine,
    chest,
    neck,
    head,
    hairGroup,
    hairSway,
    skirtGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftWrist: leftArm.wrist,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightWrist: rightArm.wrist,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
  };

  const rig = {
    name,
    root,
    joints,
    faceRig,
    materials: {
      skinMat,
      veinSkinMat,
      veinBloomMat,
      shirtMat,
      pantsMat,
      shoeMat,
      shoeTrimMat,
      hairMat,
      jacketMat,
      jacketSleeveMat,
      skirtMat,
      eyeGlowMat,
    },
    comicSprite,
    eyeGlowPlate,
    scale: s,
    height,
    baseHipY: hipY,
    headRadius,
    _energyLevel: 0,
    _phaseOffset: (name.charCodeAt(0) * 0.73) % 4.0,

    finalizeOutlines() {
      applyOutlinesToCharacter(root, outlineThickness);
      return rig;
    },

    setEnergyLevel(level, time = 0) {
      const lv = clamp(level, 0, 1);
      rig._energyLevel = lv;
      if (hasVeins) {
        veinSkinMat.uniforms.uEnergyLevel.value = lv;
        veinSkinMat.uniforms.uEnergyTime.value = time;
        if (veinBloomMat) {
          veinBloomMat.uniforms.uEnergyLevel.value = lv;
          veinBloomMat.uniforms.uEnergyTime.value = time;
        }
        root.traverse((obj) => {
          if (obj.userData.veinMesh) {
            if (lv > 0.04) obj.layers.enable(BLOOM_LAYER);
            else obj.layers.disable(BLOOM_LAYER);
          }
        });
      }
      faceRig.setState({ energyGlow: lv });
      eyeGlowMat.opacity = lv > 0.15 ? clamp(lv * 1.15, 0, 1) : 0;
      eyeGlowPlate.visible = lv > 0.15 || faceRig.state.expression === 'glowing_eyes';
      if (faceRig.state.expression === 'glowing_eyes') {
        eyeGlowMat.opacity = Math.max(0.9, eyeGlowMat.opacity);
      }
    },

    setFace(patch) {
      faceRig.setState(patch);
      const showComic = faceRig.state.comicOverlay && faceRig.state.comicOverlay !== 'none';
      comicSprite.visible = Boolean(showComic);
      const ring = faceRig.state.eyeCyanRing || 0;
      if (faceRig.state.expression === 'glowing_eyes') {
        eyeGlowPlate.visible = true;
        eyeGlowMat.opacity = Math.max(0.92, rig._energyLevel);
      } else if (ring > 0.05) {
        eyeGlowPlate.visible = true;
        eyeGlowMat.opacity = Math.max(ring * 0.85, rig._energyLevel);
      }
    },

    /**
     * Applies a deterministic pose dictionary + smooth 24fps secondary motion (breath, hair sway, auto-blink).
     * poseTime can be quantized to 12fps ("on 2s") while smoothTime stays at 24fps.
     */
    applyPose(pose = {}, { smoothTime = 0, autoBlink = true, idleBreath = true } = {}) {
      // Reset joint rotations to neutral first so pure function of t never accumulates drift
      for (const key of [
        'pelvis', 'spine', 'chest', 'neck', 'head',
        'leftShoulder', 'leftElbow', 'leftWrist',
        'rightShoulder', 'rightElbow', 'rightWrist',
        'leftHip', 'leftKnee', 'leftAnkle',
        'rightHip', 'rightKnee', 'rightAnkle',
      ]) {
        const j = joints[key];
        if (!j) continue;
        const rot = pose[key];
        if (rot) {
          j.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
        } else {
          j.rotation.set(0, 0, 0);
        }
      }

      // Ground-safe pelvis vertical drop (e.g. crouch/combat stance)
      const pelvisDrop = pose.pelvisDrop || 0;
      pelvis.position.y = hipY - pelvisDrop;

      if (idleBreath) {
        const b = computeIdleBreath(smoothTime, rig._phaseOffset);
        chest.rotation.x += b.chestPitch;
        pelvis.position.x = b.swayX;
      } else {
        pelvis.position.x = 0;
      }

      // Smooth 24fps secondary hair & skirt sway
      hairSway.rotation.z = Math.sin(smoothTime * 2.1 + rig._phaseOffset) * 0.032;
      hairSway.rotation.x = Math.cos(smoothTime * 1.7 + rig._phaseOffset) * 0.022;
      if (skirtGroup) {
        skirtGroup.rotation.z = Math.sin(smoothTime * 1.9 + rig._phaseOffset) * 0.028;
      }

      if (autoBlink) {
        const blink = computeAutoBlink(smoothTime, rig._phaseOffset * 1.3);
        faceRig.setState({ blink });
      }
    },

    getHeadWorldPosition(out = new THREE.Vector3()) {
      head.getWorldPosition(out);
      return out;
    },
  };

  return rig;
}
