import * as THREE from 'three';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';

/**
 * Elderly Scientist (68, 1.75m)
 * Gaunt silhouette, swept silver hair, wire-rim glasses, crisp white lab coat over dark turtleneck.
 */

export function createScientistRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'Scientist',
      height: 1.75,
      shoulderWidth: 0.35,
      chestDepth: 0.18,
      waistWidth: 0.24,
      hipWidth: 0.26,
      limbScale: 0.84,
      skinColor: 0xe6cbb8,
      shirtColor: 0x1b202e,       // dark turtleneck under coat
      jacketColor: 0xf1f4fa,      // crisp white lab coat
      jacketSleeveColor: 0xf1f4fa,
      pantsColor: 0x1d212e,
      shoeColor: 0x181a24,
      shoeTrimColor: 0x262a38,
      hairColor: 0xd4dae6,        // silver hair
      shortSleeves: false,
      faceProfile: {
        eyeColor: '#4e6378',
        eyeHighlight: '#96b4d2',
        browColor: '#98a0b2',
        eyeShape: 'narrow',
        isOlder: true,
      },
      outlineThickness: 0.0020,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const { head, hairGroup, hairSway, pelvis, chest, leftWrist } = rig.joints;

  // Swept-back silver scientist hair
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.07, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
    hairMat
  );
  cap.position.set(0, 0.024 * s, -0.014 * s);
  cap.rotation.x = -0.22;
  hairGroup.add(cap);

  const silverLocks = [
    { pos: [-0.088, 0.075, 0.035], rot: [-0.45, 0.4, -0.22], len: 0.14, rad: 0.024 },
    { pos: [0.088, 0.075, 0.035], rot: [-0.45, -0.4, 0.22], len: 0.14, rad: 0.024 },
    { pos: [-0.05, 0.095, -0.075], rot: [0.35, 0.1, -0.15], len: 0.18, rad: 0.032 },
    { pos: [0.0, 0.098, -0.092], rot: [0.42, 0, 0], len: 0.19, rad: 0.034 },
    { pos: [0.05, 0.095, -0.075], rot: [0.35, -0.1, 0.15], len: 0.18, rad: 0.032 },
  ];
  silverLocks.forEach((d) => {
    const m = new THREE.Mesh(createHairStrandGeometry(d.len * s, d.rad * s), hairMat);
    m.position.set(d.pos[0] * s, d.pos[1] * s, d.pos[2] * s);
    m.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
    m.userData.outlineThickness = 0.0015;
    hairSway.add(m);
  });

  // Wire-rim silver glasses
  const wireMat = createAnimeToonMaterial({ color: 0xb8c4d8, specStrength: 0.45 });
  const frameZ = r * 1.07;
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028 * s, 0.0024 * s, 8, 18), wireMat);
    ring.position.set(side * 0.04 * s, 0.006 * s, frameZ);
    ring.userData.skipOutline = true;
    head.add(ring);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02 * s, 0.0024 * s, 0.003 * s), wireMat);
  bridge.position.set(0, 0.008 * s, frameZ);
  bridge.userData.skipOutline = true;
  head.add(bridge);

  // Dark turtleneck collar + long flowing white lab coat skirt
  const turtleneck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058 * s, 0.068 * s, 0.065 * s, 12),
    rig.materials.shirtMat
  );
  turtleneck.position.set(0, 0.345 * s, 0);
  chest.add(turtleneck);

  // Dark inner placket strip showing turtleneck beneath open lab coat
  const innerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.075 * s, 0.33 * s, 0.012 * s),
    rig.materials.shirtMat
  );
  innerStrip.position.set(0, 0.17 * s, 0.088 * s);
  innerStrip.userData.skipOutline = true;
  chest.add(innerStrip);

  // Long white lab coat tails hanging cleanly from waist to mid-calf
  const coatMat = rig.materials.jacketMat;
  const coatGeo = new THREE.CylinderGeometry(0.118 * s, 0.195 * s, 0.62 * s, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56);
  coatGeo.scale(1.0, 1.0, 0.72);
  const coatBack = new THREE.Mesh(coatGeo, coatMat);
  coatBack.material.side = THREE.DoubleSide;
  coatBack.position.set(0, -0.22 * s, 0);
  pelvis.add(coatBack);

  // Tablet / Clipboard prop in left hand
  const clipboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.20 * s, 0.27 * s, 0.016 * s),
    createAnimeToonMaterial({ color: 0x263144, rimColor: 0x6ce8ff, rimIntensity: 0.4 })
  );
  clipboard.position.set(0.03 * s, -0.07 * s, 0.06 * s);
  clipboard.rotation.set(0.45, 0.2, 0);
  leftWrist.add(clipboard);

  return rig.finalizeOutlines();
}
