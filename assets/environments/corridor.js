import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';
import { createMaskedPlanarReflector } from '../../engine/vfx.js';

/**
 * Environment 03: School Locker Corridor (assets/environments/corridor.js)
 * - Scuffed steel locker rows along walls
 * - Openable hero locker door (setLockerOpen(radians))
 * - Reflective waxed linoleum floor (planar Reflector)
 * - Overhead fluorescent light panels & hallway bulletin boards
 */

export function createCorridorEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_Corridor';

  const W = 4.6;
  const L = 24;
  const H = 3.6;

  // Reflective Linoleum Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, L),
    createAnimeToonMaterial({
      color: 0xd6dce6,
      map: textures.linoleum,
      uvRepeat: [2, 10],
      shadowTint: SHADOW_TINT_HEX,
      specStrength: 0.2,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const reflector = createMaskedPlanarReflector({
    width: W - 0.3,
    height: L - 0.4,
    textureWidth: 512,
    textureHeight: 512,
    color: 0xc2cde0,
    opacity: 0.26,
    y: 0.005,
  });
  group.add(reflector);

  // Corridor Walls & Ceiling
  const wallMat = createAnimeToonMaterial({
    color: 0xe2dfd7,
    map: textures.stuccoCool,
    uvRepeat: [8, 2],
    shadowTint: SHADOW_TINT_HEX,
  });
  const ceilMat = createAnimeToonMaterial({ color: 0xc8d0de, shadowTint: SHADOW_TINT_HEX });

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-W / 2, H / 2, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(W / 2, H / 2, 0);
  group.add(rightWall);

  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  endWall.position.set(0, H / 2, -L / 2);
  group.add(endWall);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, L), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Scuffed Steel Locker Rows on Left & Right Walls
  const lockerMat = createAnimeToonMaterial({
    color: 0xdce4f0,
    map: textures.locker,
    shadowTint: SHADOW_TINT_HEX,
    specStrength: 0.26,
  });
  const lockerInteriorMat = createAnimeToonMaterial({ color: 0x262f42 });
  const lockerW = 0.56;
  const lockerH = 2.05;
  const lockerD = 0.48;

  let heroLockerDoorPivot = null;

  for (const side of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const z = -9.5 + i * (lockerW + 0.02);
      const isHero = side === -1 && i === 13;

      if (isHero) {
        // Openable hero locker with hollow interior + hinged door
        const shell = new THREE.Group();
        shell.position.set(-W / 2 + lockerD / 2, 0, z);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, lockerH, lockerW), lockerInteriorMat);
        back.position.set(-lockerD / 2 + 0.02, lockerH / 2, 0);
        shell.add(back);

        const top = new THREE.Mesh(new THREE.BoxGeometry(lockerD, 0.05, lockerW), lockerMat);
        top.position.set(0, lockerH, 0);
        shell.add(top);

        // Shelf & textbooks inside hero locker
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(lockerD - 0.06, 0.03, lockerW - 0.04), lockerInteriorMat);
        shelf.position.set(0, 1.45, 0);
        shell.add(shelf);

        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.05, 0.18),
          createAnimeToonMaterial({ color: 0x9c323e })
        );
        book.position.set(0, 1.49, 0.04);
        shell.add(book);

        heroLockerDoorPivot = new THREE.Group();
        heroLockerDoorPivot.name = 'HeroLockerDoorPivot';
        heroLockerDoorPivot.position.set(lockerD / 2, 0, -lockerW / 2);

        const door = new THREE.Mesh(new THREE.BoxGeometry(0.035, lockerH, lockerW), lockerMat);
        door.position.set(0, lockerH / 2, lockerW / 2);
        heroLockerDoorPivot.add(door);
        heroLockerDoorPivot.rotation.y = 0.68; // slightly ajar by default
        shell.add(heroLockerDoorPivot);
        group.add(shell);
      } else {
        const locker = new THREE.Mesh(new THREE.BoxGeometry(lockerD, lockerH, lockerW), lockerMat);
        locker.position.set(side * (W / 2 - lockerD / 2), lockerH / 2, z);
        locker.castShadow = true;
        group.add(locker);
      }
    }
  }

  // Ceiling Recessed Fluorescent Troffers (Selective Bloom)
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  for (let z = -9; z <= 9; z += 3.6) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), lightPanelMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0, H - 0.02, z);
    panel.layers.enable(BLOOM_LAYER);
    panel.userData.skipOutline = true;
    group.add(panel);
  }

  const keyLight = new THREE.DirectionalLight(0xeef5ff, 1.8);
  keyLight.position.set(1.5, 4.5, 4);
  group.add(keyLight);
  group.add(new THREE.HemisphereLight(0xd2e4ff, 0x454e68, 0.95));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(0.25, 0.88, 0.35).normalize(),
    keyLightColor: 0xf0f6ff,
    hemiSkyColor: 0xb6d2f8,
    hemiGroundColor: 0x4b5570,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0x2a354d,
    fogNear: 12,
    fogFar: 32,
    useFog: true,
    background: 0x222b40,
  };

  return {
    name: 'corridor',
    label: 'Locker Corridor',
    group,
    lightConfig,
    defaultCamera: { pos: [0.3, 1.55, 5.2], target: [-0.35, 1.3, -4.5], fov: 44 },
    setLockerOpen(angleRad = 0.75) {
      if (heroLockerDoorPivot) heroLockerDoorPivot.rotation.y = angleRad;
    },
    update() {},
  };
}
