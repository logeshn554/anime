import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';
import { createDustMotes, createGodRayShaft, createMaskedPlanarReflector } from '../../engine/vfx.js';

/**
 * Environment 01: School Gymnasium (assets/environments/gym.js)
 * - Reflective polished maple floor (planar Reflector + painted court markings)
 * - High clerestory windows with volumetric dust god-rays & drifting dust motes
 * - Tiered wooden bleachers, blue padded landing mats, basketball hoops
 * - Framed wall mirror, dumbbell & metal training bar rack
 * - Flicker-capable ceiling light cages
 */

export function createGymEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_SchoolGym';

  const W = 24;
  const D = 20;
  const H = 9.2;

  // 1. Polished Maple Floor + Masked Planar Reflector
  const floorMat = createAnimeToonMaterial({
    color: 0xe6bc88,
    map: textures.mapleFloor,
    uvRepeat: [3, 3],
    shadowTint: 0x313b66,
    shadowStrength: 0.65,
    rimIntensity: 0.14,
    specStrength: 0.18,
    specThreshold: 0.92,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);

  const reflector = createMaskedPlanarReflector({
    width: W - 0.6,
    height: D - 0.6,
    textureWidth: 512,
    textureHeight: 512,
    color: 0xd9c2a2,
    opacity: 0.30,
    roughnessMap: textures.mapleRoughness,
    puddleMode: false,
    y: 0.005,
  });
  group.add(reflector);

  // Painted gym court lines (offset cleanly at y = 0.012 to prevent Z-fighting)
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0x2a457a,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.88, 48), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.012;
  centerCircle.userData.skipOutline = true;
  group.add(centerCircle);

  const halfLine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, D - 4), lineMat);
  halfLine.rotation.x = -Math.PI / 2;
  halfLine.position.y = 0.012;
  halfLine.userData.skipOutline = true;
  group.add(halfLine);

  // 2. Gym Walls (Lower Wainscoting + Upper Painterly Brick & Stucco + Structural Pilasters)
  const brickMat = createAnimeToonMaterial({
    color: 0xdccdc0,
    map: textures.brick,
    uvRepeat: [4, 2],
    shadowTint: SHADOW_TINT_HEX,
    rimIntensity: 0.16,
  });
  const stuccoMat = createAnimeToonMaterial({
    color: 0xded9cf,
    map: textures.stuccoWarm,
    uvRepeat: [4, 2],
    shadowTint: SHADOW_TINT_HEX,
    rimIntensity: 0.14,
  });
  const wainscotMat = createAnimeToonMaterial({
    color: 0x4e6c9e,
    map: textures.fabric,
    uvRepeat: [8, 1],
    shadowTint: SHADOW_TINT_HEX,
    rimColor: 0x9ec4f8,
    rimIntensity: 0.24,
    ambientBoost: 0.14,
  });
  const steelMat = createAnimeToonMaterial({
    color: 0x3b4458,
    rimColor: 0xaac4ea,
    rimIntensity: 0.25,
    specStrength: 0.22,
  });

  // Back wall (-Z), Front wall (+Z), Left (-X), Right (+X)
  const buildWall = (w, h, pos, rotY, mat) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    wall.position.set(pos[0], pos[1], pos[2]);
    wall.rotation.y = rotY;
    wall.receiveShadow = true;
    group.add(wall);
  };
  buildWall(W, H, [0, H / 2, -D / 2], 0, brickMat);
  buildWall(W, H, [0, H / 2, D / 2], Math.PI, stuccoMat);
  buildWall(D, H, [-W / 2, H / 2, 0], Math.PI / 2, stuccoMat);
  buildWall(D, H, [W / 2, H / 2, 0], -Math.PI / 2, stuccoMat);

  // Lower padded wainscot band along back wall
  const wainscotBack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 2.2, 0.16), wainscotMat);
  wainscotBack.position.set(0, 1.1, -D / 2 + 0.08);
  group.add(wainscotBack);

  // Structural steel roof trusses & vertical wall columns
  for (let x = -9; x <= 9; x += 4.5) {
    const colBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, H, 0.36), steelMat);
    colBack.position.set(x, H / 2, -D / 2 + 0.18);
    group.add(colBack);

    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.45, D), steelMat);
    truss.position.set(x, H - 0.35, 0);
    group.add(truss);
  }

  // Ceiling roof deck
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    createAnimeToonMaterial({ color: 0x2e364c, rimIntensity: 0.08 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // 3. High Clerestory Windows on Back & Left Wall + Volumetric Dust God-Rays
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const shafts = [];
  for (let i = -2; i <= 2; i++) {
    const wx = i * 4.2;
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.9, 0.22), steelMat);
    winFrame.position.set(wx, 7.1, -D / 2 + 0.12);
    group.add(winFrame);

    const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 1.65), windowGlowMat);
    winPane.position.set(wx, 7.1, -D / 2 + 0.24);
    winPane.layers.enable(BLOOM_LAYER);
    winPane.userData.skipOutline = true;
    group.add(winPane);

    // Volumetric Sun God-Ray Shaft streaming diagonally into the gym floor
    if (i >= -1 && i <= 1) {
      const shaft = createGodRayShaft({
        topRadius: 0.9,
        bottomRadius: 2.8,
        length: 11.2,
        color: 0xffecc4,
        opacity: 0.13,
      });
      shaft.position.set(wx + 0.6, 3.85, -D / 2 + 4.4);
      shaft.rotation.set(0.62, 0, -0.14);
      group.add(shaft);
      shafts.push(shaft);
    }
  }

  // Drifting golden dust motes in shafts
  const dustMotes = createDustMotes({
    count: 150,
    bounds: [16, 6.5, 12],
    offset: [0, 3.4, -2.5],
    color: 0xffe9bf,
    size: 0.09,
    seed: 'gym_sun_dust',
    particleTexture: textures.softParticle,
  });
  group.add(dustMotes);

  // 4. Tiered Wooden Bleachers along Left Wall (-X)
  const bleacherGroup = new THREE.Group();
  bleacherGroup.name = 'Gym_Bleachers';
  const bleacherWoodMat = createAnimeToonMaterial({
    color: 0xc28a56,
    map: textures.brushedWood,
    uvRepeat: [3, 1],
    shadowTint: SHADOW_TINT_HEX,
  });
  for (let tier = 0; tier < 5; tier++) {
    const stepH = 0.42;
    const stepD = 0.62;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(stepD, 0.08, 12.0), bleacherWoodMat);
    plank.position.set(-W / 2 + 0.45 + (4 - tier) * stepD, (tier + 1) * stepH, -0.5);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bleacherGroup.add(plank);

    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.06, (tier + 1) * stepH, 12.0), steelMat);
    riser.position.set(-W / 2 + 0.72 + (4 - tier) * stepD, ((tier + 1) * stepH) * 0.5, -0.5);
    bleacherGroup.add(riser);
  }
  group.add(bleacherGroup);

  // 5. Blue Padded Landing Mats stacked & laid flat near back-right corner
  const matBlue = createAnimeToonMaterial({
    color: 0x2d5da8,
    map: textures.fabric,
    uvRepeat: [2, 2],
    rimColor: 0x99ccff,
    rimIntensity: 0.3,
  });
  const flatMat1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.0), matBlue);
  flatMat1.position.set(5.4, 0.07, -6.2);
  flatMat1.receiveShadow = true;
  group.add(flatMat1);

  const leaningMat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 0.14), matBlue);
  leaningMat.position.set(8.8, 0.9, -8.8);
  leaningMat.rotation.x = -0.14;
  group.add(leaningMat);

  // 6. Basketball Hoops (Left & Right ends)
  const buildHoop = (xPos, facingDir) => {
    const hoopGroup = new THREE.Group();
    hoopGroup.position.set(xPos, 0, -D / 2 + 0.4);
    if (facingDir < 0) hoopGroup.rotation.y = Math.PI;

    const supportArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.4), steelMat);
    supportArm.position.set(0, 3.65, 0.65);
    hoopGroup.add(supportArm);

    const backboard = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.15, 0.06),
      createAnimeToonMaterial({ color: 0xe6eff8, rimColor: 0xffffff, rimIntensity: 0.45, specStrength: 0.35 })
    );
    backboard.position.set(0, 3.55, 1.35);
    hoopGroup.add(backboard);

    const targetBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.46, 0.07),
      createAnimeToonMaterial({ color: 0xc93b3b })
    );
    targetBox.position.set(0, 3.38, 1.36);
    hoopGroup.add(targetBox);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.022, 10, 24),
      createAnimeToonMaterial({ color: 0xe35529, specStrength: 0.35 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 3.05, 1.65);
    hoopGroup.add(rim);

    // Stylized net cylinder
    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.14, 0.42, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf4f6fa, wireframe: true })
    );
    net.position.set(0, 2.84, 1.65);
    net.userData.skipOutline = true;
    hoopGroup.add(net);

    group.add(hoopGroup);
  };
  buildHoop(0, 1);

  // 7. Framed Wall Mirror on Right Wall (+X)
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 4.4), steelMat);
  mirrorFrame.position.set(W / 2 - 0.08, 1.6, -2.0);
  group.add(mirrorFrame);
  const mirrorSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 2.35),
    new THREE.MeshStandardMaterial({ color: 0xbfd4ec, metalness: 0.92, roughness: 0.08 })
  );
  mirrorSurface.rotation.y = -Math.PI / 2;
  mirrorSurface.position.set(W / 2 - 0.16, 1.6, -2.0);
  group.add(mirrorSurface);

  // 8. Dumbbell & Metal Training Bar Rack (Right-back zone)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(8.6, 0, -3.5);
  const rackStand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 2.4), steelMat);
  rackStand.position.y = 0.475;
  rackGroup.add(rackStand);

  const ironMat = createAnimeToonMaterial({ color: 0x262c3a, specStrength: 0.45, rimColor: 0x99b8e6 });
  for (let i = 0; i < 4; i++) {
    const dz = -0.85 + i * 0.56;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), steelMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.02, dz);
    rackGroup.add(handle);
    for (const end of [-0.14, 0.14]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12), ironMat);
      plate.rotation.z = Math.PI / 2;
      plate.position.set(end, 1.02, dz);
      rackGroup.add(plate);
    }
  }
  // Vertical metal training bar (hero prop for combat scenes!)
  const barStand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.85, 10), ironMat);
  barStand.position.set(0.15, 0.925, 1.55);
  rackGroup.add(barStand);
  group.add(rackGroup);

  // 9. Flicker-Capable Ceiling Light Cages
  const bulbMaterials = [];
  for (const lx of [-6, 0, 6]) {
    for (const lz of [-4.5, 2.5]) {
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.34, 10, 1, true), steelMat);
      cage.position.set(lx, H - 0.85, lz);
      group.add(cage);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff4d8 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
      bulb.position.set(lx, H - 0.95, lz);
      bulb.layers.enable(BLOOM_LAYER);
      bulb.userData.skipOutline = true;
      group.add(bulb);
      bulbMaterials.push(bulbMat);
    }
  }

  // Three.js Scene Lights (for Standard/Reflector materials)
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
  keyLight.position.set(5, 11, -7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemi = new THREE.HemisphereLight(0x9fc2f2, 0x4b425c, 0.95);
  group.add(hemi);

  const lightConfig = {
    keyLightDir: new THREE.Vector3(0.42, 0.80, 0.42).normalize(),
    keyLightColor: 0xfff2da,
    hemiSkyColor: 0xa4c8f8,
    hemiGroundColor: 0x5c4f68,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0x2e3954,
    fogNear: 22,
    fogFar: 58,
    useFog: true,
    background: 0x212a40,
  };

  return {
    name: 'gym',
    label: 'School Gymnasium',
    group,
    lightConfig,
    defaultCamera: { pos: [0.6, 2.35, 8.2], target: [0, 1.3, -1.5], fov: 42 },
    setLightFlicker(intensity = 1.0) {
      for (const bm of bulbMaterials) {
        bm.color.setRGB(1.0 * intensity, 0.95 * intensity, 0.84 * intensity);
      }
    },
    update(t) {
      dustMotes.userData.update(t);
      for (const s of shafts) {
        s.material.uniforms.uTime.value = t;
      }
    },
  };
}
