import * as THREE from 'three';
import { buildHumanoidRig } from './rigBase.js';
import { BLOOM_LAYER, createAnimeToonMaterial } from '../../engine/shaders.js';
import { createRng, randRange } from '../../engine/prng.js';

/**
 * Noah Davis (17, 1.71m)
 * Curly brown hair volume, thick black glasses (with stylized anime lens glint),
 * slightly untucked white school shirt, black trousers, smartphone prop with procedural 2D Canvas UI.
 */

export function createNoahRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'Noah',
      height: 1.71,
      shoulderWidth: 0.36,
      chestDepth: 0.19,
      waistWidth: 0.27,
      hipWidth: 0.295,
      limbScale: 0.92,
      skinColor: 0xf0cbb4,
      shirtColor: 0xf3f5f9,
      pantsColor: 0x202536,
      shoeColor: 0x2a3146,
      shoeTrimColor: 0xeaf0f8,
      hairColor: 0x4b3224,
      shortSleeves: true,
      faceProfile: {
        eyeColor: '#483b2e',
        eyeHighlight: '#856d54',
        browColor: '#3d281c',
        eyeShape: 'wide',
        lashStyle: 'standard',
      },
      outlineThickness: 0.0020,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const { head, hairGroup, hairSway, spine, rightWrist } = rig.joints;

  // Curly brown hair volume (seeded cluster of organic curls)
  const rng = createRng('noah_curls');
  const curlGeo = new THREE.IcosahedronGeometry(0.044 * s, 1);

  // Inner cap lifted above glasses & brow line
  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.08, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    hairMat
  );
  baseCap.position.set(0, 0.026 * s, -0.014 * s);
  baseCap.rotation.x = -0.24;
  hairGroup.add(baseCap);

  // 26 sculpted curl puffs over crown, temples, and back
  for (let i = 0; i < 26; i++) {
    const theta = randRange(rng, 0, Math.PI * 2);
    const phi = randRange(rng, 0.12, Math.PI * 0.48);
    const dist = r * randRange(rng, 0.94, 1.15);
    const x = Math.sin(phi) * Math.sin(theta) * dist;
    const y = Math.cos(phi) * dist + 0.032 * s;
    const z = Math.sin(phi) * Math.cos(theta) * dist;
    // Keep front eye & glasses zone clear
    if (z > r * 0.45 && y < r * 0.85) continue;

    const puff = new THREE.Mesh(curlGeo, hairMat);
    const sc = randRange(rng, 0.78, 1.22);
    puff.scale.set(sc, sc * 0.92, sc);
    puff.position.set(x, y, z);
    puff.userData.outlineThickness = 0.0015;
    hairSway.add(puff);
  }

  // Thick Black Glasses with Stylized Diagonal Anime Lens Glint
  const glassesGroup = new THREE.Group();
  glassesGroup.name = 'Noah_glasses';
  const frameMat = createAnimeToonMaterial({ color: 0x161822, specStrength: 0.25 });
  const lensMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const frameZ = r * 1.07;
  const eyeY = 0.006 * s;
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031 * s, 0.0046 * s, 8, 18), frameMat);
    rim.scale.set(1.15, 0.88, 1.0);
    rim.position.set(side * 0.041 * s, eyeY, frameZ);
    rim.userData.skipOutline = true;
    glassesGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029 * s, 16), lensMat);
    lens.scale.set(1.12, 0.85, 1);
    lens.position.set(side * 0.041 * s, eyeY, frameZ - 0.001);
    lens.userData.skipOutline = true;
    glassesGroup.add(lens);

    // Stylized diagonal anime lens glint slash
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.011 * s, 0.042 * s), glintMat);
    glint.position.set(side * 0.041 * s - 0.008 * s, eyeY + 0.003 * s, frameZ + 0.002);
    glint.rotation.z = -0.52;
    glint.userData.skipOutline = true;
    glassesGroup.add(glint);

    // Side temples
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.005 * s, 0.006 * s, 0.11 * s), frameMat);
    temple.position.set(side * 0.082 * s, eyeY + 0.005 * s, frameZ - 0.055 * s);
    temple.userData.skipOutline = true;
    glassesGroup.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022 * s, 0.005 * s, 0.006 * s), frameMat);
  bridge.position.set(0, eyeY + 0.005 * s, frameZ);
  bridge.userData.skipOutline = true;
  glassesGroup.add(bridge);
  head.add(glassesGroup);

  // Slightly untucked white shirt hem flap
  const untuckedHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145 * s, 0.168 * s, 0.11 * s, 14).scale(1, 1, 0.72),
    rig.materials.shirtMat
  );
  untuckedHem.position.set(0.006 * s, -0.04 * s, 0.008 * s);
  untuckedHem.rotation.z = -0.06;
  spine.add(untuckedHem);

  // Smartphone Prop with Procedural 2D Canvas UI attached to right hand
  const phoneGroup = new THREE.Group();
  phoneGroup.name = 'Noah_smartphone';
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.074 * s, 0.148 * s, 0.011 * s),
    createAnimeToonMaterial({ color: 0x1a1e2a, specStrength: 0.35 })
  );
  phoneGroup.add(phoneBody);

  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.066 * s, 0.136 * s),
    new THREE.MeshBasicMaterial({ map: textures?.smartphoneUI || null })
  );
  phoneScreen.position.z = 0.0062 * s;
  phoneScreen.layers.enable(BLOOM_LAYER);
  phoneScreen.userData.skipOutline = true;
  phoneGroup.add(phoneScreen);

  phoneGroup.position.set(0, -0.065 * s, 0.045 * s);
  phoneGroup.rotation.set(-0.35, 0.18, 0);
  rightWrist.add(phoneGroup);
  rig.phone = phoneGroup;
  rig.setPhoneVisible = (visible) => {
    phoneGroup.visible = Boolean(visible);
  };

  return rig.finalizeOutlines();
}
