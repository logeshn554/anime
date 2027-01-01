import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';

/**
 * Environment 05: Outdoor Basketball Court (assets/environments/basketball_court.js)
 * - Painted asphalt court with markings & weathering
 * - Team bench, chain-link perimeter fence, outdoor basketball hoops
 * - Surrounding park grass, trees, and bright midday lighting
 */

export function createBasketballCourtEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_BasketballCourt';

  // Extended park terrain around outdoor court (never floating in a void)
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    createAnimeToonMaterial({ color: 0x5c8c58, shadowTint: 0x263f5b, rimIntensity: 0.1 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.025;
  group.add(terrain);

  // Painted Asphalt Court Surface
  const courtW = 15;
  const courtL = 24;
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(courtW, courtL),
    createAnimeToonMaterial({
      color: 0xd4dbe4,
      map: textures.asphaltCourt,
      shadowTint: SHADOW_TINT_HEX,
      specStrength: 0.08,
    })
  );
  court.rotation.x = -Math.PI / 2;
  court.position.y = 0;
  court.receiveShadow = true;
  group.add(court);

  // Chain-link Perimeter Fence (galvanized posts + translucent diamond mesh wireframe)
  const steelMat = createAnimeToonMaterial({ color: 0x5e6a7c, specStrength: 0.35 });
  const fenceMeshMat = new THREE.MeshBasicMaterial({
    color: 0xb0bed2,
    wireframe: true,
    transparent: true,
    opacity: 0.38,
  });

  const buildFenceSegment = (x1, z1, x2, z2) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    seg.rotation.y = Math.atan2(dx, dz);

    const meshPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 3.2, Math.max(4, Math.floor(len * 2)), 8),
      fenceMeshMat
    );
    meshPlane.rotation.y = Math.PI / 2;
    meshPlane.position.y = 1.6;
    meshPlane.userData.skipOutline = true;
    seg.add(meshPlane);

    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 8), steelMat);
    topRail.rotation.x = Math.PI / 2;
    topRail.position.y = 3.2;
    seg.add(topRail);

    const posts = Math.max(2, Math.floor(len / 3.5) + 1);
    for (let i = 0; i < posts; i++) {
      const z = -len / 2 + (i / (posts - 1)) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.25, 8), steelMat);
      post.position.set(0, 1.625, z);
      seg.add(post);
    }
    group.add(seg);
  };

  buildFenceSegment(-9.2, -13.5, 9.2, -13.5);
  buildFenceSegment(-9.2, -13.5, -9.2, 13.5);
  buildFenceSegment(9.2, -13.5, 9.2, 13.5);

  // Outdoor Gooseneck Basketball Hoops at Both Ends
  const hoopOrangeMat = createAnimeToonMaterial({ color: 0xe35529, specStrength: 0.35 });
  const boardMat = createAnimeToonMaterial({ color: 0xeef4fa, specStrength: 0.3 });

  for (const dir of [-1, 1]) {
    const hGroup = new THREE.Group();
    hGroup.position.set(0, 0, dir * 11.4);
    if (dir > 0) hGroup.rotation.y = Math.PI;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 3.7, 10), steelMat);
    pole.position.set(0, 1.85, -0.8);
    pole.castShadow = true;
    hGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.25), steelMat);
    arm.position.set(0, 3.5, -0.2);
    hGroup.add(arm);

    const board = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 0.07), boardMat);
    board.position.set(0, 3.5, 0.42);
    hGroup.add(board);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 20), hoopOrangeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 3.05, 0.72);
    hGroup.add(rim);

    group.add(hGroup);
  }

  // Wooden Sideline Team Bench on Left
  const benchWood = createAnimeToonMaterial({ color: 0xab784b, map: textures.brushedWood });
  const bench = new THREE.Group();
  bench.position.set(-8.1, 0, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 4.2), benchWood);
  seat.position.y = 0.46;
  seat.castShadow = true;
  bench.add(seat);
  for (const bz of [-1.7, 0, 1.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.45, 0.08), steelMat);
    leg.position.set(0, 0.225, bz);
    bench.add(leg);
  }
  group.add(bench);

  // Midday Sun + Perimeter Park Trees
  const leafMat = createAnimeToonMaterial({ color: 0x4b8e57, shadowTint: 0x253e5c, rimColor: 0xd8ffba });
  const trunkMat = createAnimeToonMaterial({ color: 0x5c4234 });
  for (const [tx, tz] of [[-12, -16], [12, -15], [-13, 3], [13, -4], [0, -19]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.0, 8), trunkMat);
    trunk.position.set(tx, 1.5, tz);
    group.add(trunk);
    const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 1), leafMat);
    canopy.position.set(tx, 3.8, tz);
    canopy.scale.set(1.2, 0.9, 1.1);
    group.add(canopy);
  }

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff8de })
  );
  sun.position.set(-22, 34, -36);
  sun.layers.enable(BLOOM_LAYER);
  sun.userData.skipOutline = true;
  group.add(sun);

  const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.5);
  keyLight.position.set(-10, 24, 8);
  keyLight.castShadow = true;
  group.add(keyLight);
  group.add(new THREE.HemisphereLight(0xb2dcff, 0x56645a, 1.0));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(-0.38, 0.88, 0.28).normalize(),
    keyLightColor: 0xfff7e8,
    hemiSkyColor: 0xa4d4ff,
    hemiGroundColor: 0x586258,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0xadd4f8,
    fogNear: 32,
    fogFar: 98,
    useFog: true,
    background: 0x86c2f5,
  };

  return {
    name: 'basketball_court',
    label: 'Basketball Court',
    group,
    lightConfig,
    defaultCamera: { pos: [7.8, 2.5, 9.5], target: [0, 1.6, -4.0], fov: 44 },
    update() {},
  };
}
