import * as THREE from 'three';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';

/**
 * Emma Wilson (17, 1.66m)
 * Shoulder-length layered brown hair, white school shirt with navy ribbon collar,
 * pleated navy skirt, dark socks, black shoes.
 */

export function createEmmaRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'Emma',
      height: 1.66,
      shoulderWidth: 0.33,
      chestDepth: 0.18,
      waistWidth: 0.23,
      hipWidth: 0.29,
      limbScale: 0.86,
      skinColor: 0xf7d8c4,
      shirtColor: 0xf6f8fc,
      skirtMode: true,
      skirtColor: 0x223258,
      sockColor: 0x1e2438,
      shoeColor: 0x1b1e2c,
      shoeTrimColor: 0x353b52,
      hairColor: 0x6b4430,
      shortSleeves: true,
      faceProfile: {
        eyeColor: '#4e6f56',
        eyeHighlight: '#8bc296',
        browColor: '#563626',
        eyeShape: 'wide',
        lashStyle: 'feminine',
      },
      outlineThickness: 0.0020,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const { hairGroup, hairSway, chest } = rig.joints;

  // Smooth layered shoulder-length brown hair dome (lifted above eyes)
  const capGeo = new THREE.SphereGeometry(r * 1.09, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46);
  capGeo.scale(0.98, 1.03, 1.05);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.024 * s, -0.014 * s);
  cap.rotation.x = -0.22;
  hairGroup.add(cap);

  // Soft parted front forehead bangs + shoulder-length flowing back & side curtains
  const layers = [
    // Front bangs (stopping cleanly at eyebrow line)
    { pos: [-0.068, 0.106, 0.092], rot: [-0.08, 0.18, -0.22], len: 0.066, rad: 0.022 },
    { pos: [-0.022, 0.114, 0.104], rot: [-0.06, 0.05, -0.08], len: 0.058, rad: 0.022 },
    { pos: [0.028, 0.114, 0.102], rot: [-0.06, -0.08, 0.10], len: 0.060, rad: 0.022 },
    { pos: [0.074, 0.105, 0.090], rot: [-0.08, -0.22, 0.24], len: 0.068, rad: 0.022 },
    // Long cheek-framing side locks (reaching past chin to shoulders)
    { pos: [-0.106, 0.045, 0.048], rot: [0.04, 0.2, -0.08], len: 0.25, rad: 0.030 },
    { pos: [0.106, 0.045, 0.048], rot: [0.04, -0.2, 0.08], len: 0.25, rad: 0.030 },
    // Layered shoulder-length back curtain
    { pos: [-0.105, 0.05, -0.042], rot: [0.12, 0.1, -0.14], len: 0.30, rad: 0.044 },
    { pos: [-0.055, 0.052, -0.096], rot: [0.18, 0.05, -0.08], len: 0.32, rad: 0.048 },
    { pos: [0.0, 0.054, -0.112], rot: [0.20, 0, 0], len: 0.33, rad: 0.052 },
    { pos: [0.055, 0.052, -0.096], rot: [0.18, -0.05, 0.08], len: 0.32, rad: 0.048 },
    { pos: [0.105, 0.05, -0.042], rot: [0.12, -0.1, 0.14], len: 0.30, rad: 0.044 },
  ];

  layers.forEach((d, idx) => {
    const strand = new THREE.Mesh(createHairStrandGeometry(d.len * s, d.rad * s), hairMat);
    strand.position.set(d.pos[0] * s, d.pos[1] * s, d.pos[2] * s);
    strand.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
    strand.userData.outlineThickness = 0.0017;
    if (idx >= 4) hairSway.add(strand);
    else hairGroup.add(strand);
  });

  // Navy school neck ribbon bow
  const ribbonMat = createAnimeToonMaterial({ color: 0x263868, rimColor: 0x8db2f0, rimIntensity: 0.25 });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.016 * s, 8, 8), ribbonMat);
  knot.position.set(0, 0.31 * s, 0.088 * s);
  chest.add(knot);
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.022 * s, 0.068 * s, 0.008 * s), ribbonMat);
    tail.position.set(side * 0.018 * s, 0.275 * s, 0.092 * s);
    tail.rotation.z = side * 0.24;
    tail.userData.skipOutline = true;
    chest.add(tail);
  }

  return rig.finalizeOutlines();
}
