import * as THREE from 'three';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';

/**
 * Mr. Anderson (45, 1.80m)
 * Tweed blazer, tie, grey-streaked hair, textbook & chalk props.
 */

export function createTeacherRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'MrAnderson',
      height: 1.80,
      shoulderWidth: 0.42,
      chestDepth: 0.22,
      waistWidth: 0.31,
      hipWidth: 0.32,
      limbScale: 1.03,
      skinColor: 0xeac3a8,
      shirtColor: 0xf0f2f6,
      jacketColor: 0x6b5c4d,       // warm tweed brown-olive blazer
      jacketSleeveColor: 0x6b5c4d,
      pantsColor: 0x353947,
      shoeColor: 0x2c221d,
      shoeTrimColor: 0x1e1816,
      hairColor: 0x4b4e5a,         // grey-streaked charcoal hair
      shortSleeves: false,
      faceProfile: {
        eyeColor: '#3f4954',
        eyeHighlight: '#7a8a9c',
        browColor: '#484b57',
        eyeShape: 'narrow',
        isOlder: true,
      },
      outlineThickness: 0.0021,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const greyStreakMat = createAnimeToonMaterial({ color: 0xa4aab8, rimIntensity: 0.35 });
  const { hairGroup, chest, leftWrist, rightWrist } = rig.joints;

  // Neat side-parted hair with grey temple streaks
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.06, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  cap.position.set(0, 0.016 * s, -0.006 * s);
  hairGroup.add(cap);

  for (const side of [-1, 1]) {
    const streak = new THREE.Mesh(createHairStrandGeometry(0.095 * s, 0.020 * s), greyStreakMat);
    streak.position.set(side * 0.096 * s, 0.055 * s, 0.025 * s);
    streak.rotation.z = side * 0.14;
    streak.userData.outlineThickness = 0.0014;
    hairGroup.add(streak);
  }

  // Blazer lapels & burgundy tie
  const shirtV = new THREE.Mesh(
    new THREE.BoxGeometry(0.08 * s, 0.16 * s, 0.012 * s),
    rig.materials.shirtMat
  );
  shirtV.position.set(0, 0.25 * s, 0.102 * s);
  shirtV.userData.skipOutline = true;
  chest.add(shirtV);

  const tieMat = createAnimeToonMaterial({ color: 0x7d2934, rimIntensity: 0.2 });
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.032 * s, 0.23 * s, 0.014 * s), tieMat);
  tie.position.set(0, 0.21 * s, 0.108 * s);
  tie.userData.skipOutline = true;
  chest.add(tie);

  // Textbook prop in left hand + chalk stick in right hand
  const book = new THREE.Mesh(
    new THREE.BoxGeometry(0.18 * s, 0.24 * s, 0.038 * s),
    createAnimeToonMaterial({ color: 0x2c4868, rimIntensity: 0.22 })
  );
  book.position.set(0.04 * s, -0.08 * s, 0.06 * s);
  book.rotation.set(0.4, 0.3, 0.15);
  leftWrist.add(book);

  const chalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.075 * s, 8),
    createAnimeToonMaterial({ color: 0xf4f6f8 })
  );
  chalk.position.set(0, -0.055 * s, 0.045 * s);
  chalk.rotation.x = Math.PI * 0.42;
  chalk.userData.skipOutline = true;
  rightWrist.add(chalk);

  rig.book = book;
  rig.chalk = chalk;
  return rig.finalizeOutlines();
}
