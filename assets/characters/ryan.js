import * as THREE from 'three';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';

/**
 * Ryan Miller (18, 1.86m)
 * Muscular broad-shouldered build, short swept brown hair,
 * black-and-cream varsity jacket with chest emblem, dark trousers, sneakers.
 */

export function createRyanRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'Ryan',
      height: 1.86,
      shoulderWidth: 0.46,
      chestDepth: 0.24,
      waistWidth: 0.31,
      hipWidth: 0.33,
      limbScale: 1.15,
      skinColor: 0xeac2a4,
      shirtColor: 0xe8ebf2,
      jacketColor: 0x1b2030,       // black-navy wool body
      jacketSleeveColor: 0xeae2ce, // cream leather sleeves
      pantsColor: 0x202636,
      shoeColor: 0x252a38,
      shoeTrimColor: 0xede6d8,
      hairColor: 0x523726,
      shortSleeves: false,
      faceProfile: {
        eyeColor: '#3f5038',
        eyeHighlight: '#7c9466',
        browColor: '#3d281c',
        eyeShape: 'narrow',
        lashStyle: 'heavy',
      },
      outlineThickness: 0.0022,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const { hairGroup, hairSway, chest } = rig.joints;

  // Short swept athletic brown hair (tilted back to expose brow & eyes cleanly)
  const capGeo = new THREE.SphereGeometry(r * 1.07, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  capGeo.scale(0.96, 1.02, 1.05);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.024 * s, -0.014 * s);
  cap.rotation.x = -0.24;
  hairGroup.add(cap);

  // Swept-up pompadour / side-swept front wave
  const waveSpikes = [
    { pos: [-0.045, 0.112, 0.095], rot: [-1.15, 0.35, -0.35], len: 0.11, rad: 0.032 },
    { pos: [0.01, 0.120, 0.098], rot: [-1.25, 0.25, -0.45], len: 0.125, rad: 0.035 },
    { pos: [0.062, 0.110, 0.088], rot: [-1.05, 0.1, -0.52], len: 0.105, rad: 0.030 },
    { pos: [-0.095, 0.06, 0.02], rot: [0.0, 0.1, -0.1], len: 0.09, rad: 0.022 },
    { pos: [0.095, 0.06, 0.02], rot: [0.0, -0.1, 0.1], len: 0.09, rad: 0.022 },
    { pos: [0.0, 0.055, -0.102], rot: [0.22, 0, 0], len: 0.11, rad: 0.042 },
  ];
  waveSpikes.forEach((d) => {
    const m = new THREE.Mesh(createHairStrandGeometry(d.len * s, d.rad * s), hairMat);
    m.position.set(d.pos[0] * s, d.pos[1] * s, d.pos[2] * s);
    m.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
    m.userData.outlineThickness = 0.0017;
    hairSway.add(m);
  });

  // Varsity Jacket Ribbed Collar & Hem Trim + Snap Buttons + Chest 'M' Emblem
  const trimMat = createAnimeToonMaterial({ color: 0xeae2ce, rimIntensity: 0.22 });
  const emblemMat = createAnimeToonMaterial({ color: 0xc93b42, rimColor: 0xffd0c0, rimIntensity: 0.3 });

  const hemTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * s, 0.155 * s, 0.045 * s, 16).scale(1.0, 1.0, 0.72),
    trimMat
  );
  hemTrim.position.set(0, 0.015 * s, 0);
  hemTrim.userData.skipOutline = true;
  chest.add(hemTrim);

  // Snap strip down front
  const snapStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022 * s, 0.32 * s, 0.012 * s), trimMat);
  snapStrip.position.set(0, 0.175 * s, 0.112 * s);
  snapStrip.userData.skipOutline = true;
  chest.add(snapStrip);

  // Varsity chest patch emblem on left chest
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.072 * s, 0.078 * s, 0.012 * s), emblemMat);
  patch.position.set(0.088 * s, 0.22 * s, 0.106 * s);
  patch.rotation.y = 0.22;
  patch.userData.skipOutline = true;
  chest.add(patch);

  return rig.finalizeOutlines();
}
