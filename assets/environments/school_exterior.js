import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';
import { createRng, randRange } from '../../engine/prng.js';

/**
 * Environment 02: Modern High School Exterior (assets/environments/school_exterior.js)
 * - Painterly weathered brick & concrete academic facade
 * - Sunny courtyard plaza, stone steps, iron entrance gates & low masonry perimeter
 * - Multi-part stylized anime trees (never single primitives) + extended horizon ground
 */

function createStylizedTree(seed, textures) {
  const rng = createRng(seed);
  const tree = new THREE.Group();
  const trunkMat = createAnimeToonMaterial({
    color: 0x5c4234,
    map: textures.darkWood,
    shadowTint: SHADOW_TINT_HEX,
  });
  const leafColors = [0x4c8a56, 0x3e784b, 0x62a463];

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.8, 10), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  tree.add(trunk);

  // Branch forks
  for (const ang of [-0.55, 0.6]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1.3, 8), trunkMat);
    branch.position.set(Math.sin(ang) * 0.35, 2.55, Math.cos(ang) * 0.15);
    branch.rotation.z = -ang * 0.85;
    tree.add(branch);
  }

  // Layered painterly foliage clusters
  for (let i = 0; i < 6; i++) {
    const r = randRange(rng, 0.85, 1.35);
    const mat = createAnimeToonMaterial({
      color: leafColors[i % leafColors.length],
      rimColor: 0xd8ffbe,
      rimIntensity: 0.38,
      shadowTint: 0x223859,
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    puff.position.set(
      randRange(rng, -0.9, 0.9),
      randRange(rng, 2.8, 4.1),
      randRange(rng, -0.75, 0.75)
    );
    puff.scale.set(1.15, 0.88, 1.05);
    puff.castShadow = true;
    tree.add(puff);
  }
  return tree;
}

export function createSchoolExteriorEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_SchoolExterior';

  // Extended outdoor horizon ground + paved courtyard
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    createAnimeToonMaterial({ color: 0x5c8c58, shadowTint: 0x28405c, rimIntensity: 0.1 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  group.add(grass);

  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 20),
    createAnimeToonMaterial({
      color: 0xd8d5ce,
      map: textures.linoleum,
      uvRepeat: [6, 5],
      shadowTint: SHADOW_TINT_HEX,
    })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0, 2);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Main School Building Facade (brick + concrete cornice + glass curtain wall)
  const brickMat = createAnimeToonMaterial({
    color: 0xd9b8a8,
    map: textures.brick,
    uvRepeat: [6, 3],
    shadowTint: SHADOW_TINT_HEX,
  });
  const concreteMat = createAnimeToonMaterial({
    color: 0xe3e0d8,
    map: textures.stuccoWarm,
    uvRepeat: [4, 2],
    shadowTint: SHADOW_TINT_HEX,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7cb0db,
    metalness: 0.45,
    roughness: 0.12,
    emissive: 0x284a70,
    emissiveIntensity: 0.25,
  });
  const darkMetalMat = createAnimeToonMaterial({ color: 0x2b3346, specStrength: 0.35 });

  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(24, 10.5, 8), brickMat);
  mainWing.position.set(0, 5.25, -10.5);
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  group.add(mainWing);

  // Roof parapet & concrete trim bands
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.7, 8.5), concreteMat);
  parapet.position.set(0, 10.65, -10.5);
  group.add(parapet);

  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 3.2), concreteMat);
  entryCanopy.position.set(0, 3.6, -5.2);
  entryCanopy.castShadow = true;
  group.add(entryCanopy);

  for (const cx of [-3.1, 3.1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 12), concreteMat);
    pillar.position.set(cx, 1.8, -3.9);
    group.add(pillar);
  }

  // Entry stone steps
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 1.2 + i * 0.55), concreteMat);
    step.position.set(0, 0.08 + (2 - i) * 0.16, -5.6 + i * 0.25);
    group.add(step);
  }

  // Window rows across 3 stories
  for (let floor = 0; floor < 3; floor++) {
    for (let col = -4; col <= 4; col++) {
      if (floor === 0 && Math.abs(col) <= 1) continue; // entrance doors
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.65), glassMat);
      win.position.set(col * 2.4, 2.2 + floor * 3.1, -6.46);
      group.add(win);
    }
  }

  // Entrance Glass Double Doors
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.7), glassMat);
  doorGlass.position.set(0, 1.8, -6.45);
  group.add(doorGlass);

  // School Iron Courtyard Gates (front perimeter at z = +8.5)
  for (const side of [-1, 1]) {
    const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.6, 0.75), brickMat);
    gatePost.position.set(side * 3.4, 1.3, 8.5);
    gatePost.castShadow = true;
    group.add(gatePost);

    const postCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.88), concreteMat);
    postCap.position.set(side * 3.4, 2.68, 8.5);
    group.add(postCap);

    // Side fence wall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.4, 0.35), brickMat);
    wall.position.set(side * 8.5, 0.7, 8.5);
    group.add(wall);

    // Wrought-iron fence pickets
    for (let p = 0; p < 10; p++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), darkMetalMat);
      bar.position.set(side * (4.3 + p * 0.9), 1.95, 8.5);
      group.add(bar);
    }
  }

  // Stylized anime courtyard trees
  const treeCoords = [
    [-8.5, -2.5], [8.5, -2.2], [-11.5, 4.5], [11.2, 4.8], [-14.5, -7.5], [14.5, -7.5],
  ];
  treeCoords.forEach(([tx, tz], i) => {
    const t = createStylizedTree(`school_tree_${i}`, textures);
    t.position.set(tx, 0, tz);
    group.add(t);
  });

  // Bright Sun Disc in sky (selective bloom)
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8 })
  );
  sunDisc.position.set(24, 26, -38);
  sunDisc.layers.enable(BLOOM_LAYER);
  sunDisc.userData.skipOutline = true;
  group.add(sunDisc);

  const keyLight = new THREE.DirectionalLight(0xfff4dc, 2.4);
  keyLight.position.set(14, 20, 10);
  keyLight.castShadow = true;
  group.add(keyLight);
  group.add(new THREE.HemisphereLight(0xaad2ff, 0x5c6858, 1.0));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(0.58, 0.72, 0.38).normalize(),
    keyLightColor: 0xfff4df,
    hemiSkyColor: 0x9cc8ff,
    hemiGroundColor: 0x58625b,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0xaad0f5,
    fogNear: 28,
    fogFar: 95,
    useFog: true,
    background: 0x8cc2f2,
  };

  return {
    name: 'school_exterior',
    label: 'School Exterior',
    group,
    lightConfig,
    defaultCamera: { pos: [0, 2.6, 13.5], target: [0, 2.8, -5], fov: 44 },
    update() {},
  };
}
