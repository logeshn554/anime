import * as THREE from 'three';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';
import { createBioEnergySparks } from '../../engine/vfx.js';

/**
 * Alex Carter (17, 1.73m)
 * Slim athletic build, messy multi-cone black hair, brown eyes (shifts to blooming cyan #00d9ff),
 * white short-sleeve school shirt, black trousers, black sneakers, removable black backpack,
 * dynamic glowing cyan skin-vein overlay shader on arms, hands, and neck.
 */

export function createAlexRig(textures) {
  const rig = buildHumanoidRig(
    {
      name: 'Alex',
      height: 1.73,
      shoulderWidth: 0.37,
      chestDepth: 0.19,
      waistWidth: 0.255,
      hipWidth: 0.285,
      limbScale: 0.94,
      skinColor: 0xf3d0b8,
      shirtColor: 0xf4f6fa,
      pantsColor: 0x1d2130,
      shoeColor: 0x1c1e2a,
      shoeTrimColor: 0xe4e9f2,
      hairColor: 0x171926,
      shortSleeves: true,
      hasVeins: true,
      faceProfile: {
        eyeColor: '#4c3326',
        eyeHighlight: '#8b6245',
        browColor: '#171926',
        eyeShape: 'sharp',
        lashStyle: 'standard',
      },
      outlineThickness: 0.0021,
    },
    textures
  );

  const s = rig.scale;
  const r = rig.headRadius;
  const hairMat = rig.materials.hairMat;
  const { hairGroup, hairSway, chest } = rig.joints;

  // Base hair cap hugging cranium cleanly (tilted back so eyes & brows stay unobstructed)
  const capGeo = new THREE.SphereGeometry(r * 1.07, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
  capGeo.scale(0.96, 1.02, 1.05);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.022 * s, -0.012 * s);
  cap.rotation.x = -0.22;
  hairGroup.add(cap);

  // Messy multi-cone anime black hair spikes & sweeping downward-pointed forehead bangs
  const createPointedBang = (len, rad) => {
    const geo = new THREE.ConeGeometry(rad, len, 6, 3);
    geo.rotateX(Math.PI); // apex points cleanly downward!
    geo.translate(0, -len * 0.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.abs(pos.getY(i)) / len;
      pos.setZ(i, pos.getZ(i) + t * t * 0.018);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const spikeDefs = [
    // Front swept forehead bangs (pointed tips framing brows cleanly without occluding eyes)
    { pos: [-0.072, 0.112, 0.088], rot: [-0.14, 0.18, -0.22], len: 0.072, rad: 0.024, down: true },
    { pos: [-0.026, 0.118, 0.098], rot: [-0.10, 0.06, -0.10], len: 0.062, rad: 0.023, down: true },
    { pos: [0.024, 0.118, 0.098], rot: [-0.10, -0.06, 0.12], len: 0.064, rad: 0.023, down: true },
    { pos: [0.070, 0.110, 0.088], rot: [-0.14, -0.18, 0.22], len: 0.072, rad: 0.024, down: true },
    // Side framing locks (pointed downward)
    { pos: [-0.104, 0.055, 0.032], rot: [0.06, 0.25, -0.12], len: 0.145, rad: 0.026, down: true },
    { pos: [0.104, 0.055, 0.032], rot: [0.06, -0.25, 0.12], len: 0.145, rad: 0.026, down: true },
    // Messy crown spikes (iconic shonen silhouette!)
    { pos: [-0.05, 0.118, -0.015], rot: [-0.95, 0.2, -0.55], len: 0.14, rad: 0.034, down: false },
    { pos: [0.04, 0.122, -0.01], rot: [-1.05, -0.15, 0.62], len: 0.148, rad: 0.034, down: false },
    { pos: [0.0, 0.125, -0.055], rot: [-1.35, 0, 0.08], len: 0.155, rad: 0.038, down: false },
    // Back layered spikes (pointed downward)
    { pos: [-0.075, 0.055, -0.092], rot: [0.32, 0, -0.20], len: 0.165, rad: 0.034, down: true },
    { pos: [0.0, 0.052, -0.105], rot: [0.38, 0, 0], len: 0.17, rad: 0.038, down: true },
    { pos: [0.075, 0.055, -0.092], rot: [0.32, 0, 0.20], len: 0.165, rad: 0.034, down: true },
  ];

  spikeDefs.forEach((d, idx) => {
    const geo = d.down
      ? createPointedBang(d.len * s, d.rad * s)
      : createHairStrandGeometry(d.len * s, d.rad * s);
    const spike = new THREE.Mesh(geo, hairMat);
    spike.position.set(d.pos[0] * s, d.pos[1] * s, d.pos[2] * s);
    spike.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
    spike.userData.outlineThickness = 0.0017;
    if (idx < 6 || idx >= 9) {
      hairSway.add(spike);
    } else {
      hairGroup.add(spike);
    }
  });

  // Shirt button placket & chest pocket detail
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.022 * s, 0.30 * s, 0.01 * s),
    createAnimeToonMaterial({ color: 0xe3e8f2, rimIntensity: 0.15 })
  );
  placket.position.set(0, 0.17 * s, 0.092 * s);
  placket.userData.skipOutline = true;
  chest.add(placket);

  // Removable Black School Backpack
  const backpack = new THREE.Group();
  backpack.name = 'Alex_backpack';
  const packMat = createAnimeToonMaterial({
    color: 0x202434,
    map: textures?.fabric || null,
    rimColor: 0x8aa8dc,
    rimIntensity: 0.28,
  });
  const packTrimMat = createAnimeToonMaterial({ color: 0x3b445e, rimIntensity: 0.2 });

  const mainPack = new THREE.Mesh(new THREE.BoxGeometry(0.27 * s, 0.34 * s, 0.13 * s), packMat);
  mainPack.position.set(0, 0.17 * s, -0.155 * s);
  mainPack.castShadow = true;
  backpack.add(mainPack);

  const frontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.15 * s, 0.055 * s), packTrimMat);
  frontPocket.position.set(0, 0.11 * s, -0.23 * s);
  backpack.add(frontPocket);

  // Shoulder straps hugging chest
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042 * s, 0.32 * s, 0.022 * s), packMat);
    strap.position.set(side * 0.115 * s, 0.18 * s, 0.088 * s);
    strap.userData.outlineThickness = 0.0014;
    backpack.add(strap);
  }
  chest.add(backpack);
  rig.backpack = backpack;
  rig.setBackpackVisible = (visible) => {
    backpack.visible = Boolean(visible);
  };

  // Bio-Energy Cyan Aura Sparks orbiting Alex
  const sparks = createBioEnergySparks({
    count: 46,
    seed: 'alex_bio_sparks',
    particleTexture: textures?.softParticle || null,
  });
  rig.root.add(sparks);
  rig.sparks = sparks;

  const baseSetEnergy = rig.setEnergyLevel;
  rig.setEnergyLevel = (level, time = 0) => {
    baseSetEnergy(level, time);
    sparks.userData.update(time, level);
  };

  return rig.finalizeOutlines();
}
