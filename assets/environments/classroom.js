import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';
import { createDustMotes, createGodRayShaft } from '../../engine/vfx.js';

/**
 * Location 03: School Classroom (assets/environments/classroom.js)
 * - Warm sunlit American high school classroom matching corridor & science lab palette
 * - 3x4 grid of wooden student desks & steel chairs
 * - Front teacher desk, green chalkboard with math/physics sketches, cork bulletin board, wall clock
 * - Tall left-wall windows with volumetric afternoon sun god-rays & floating chalk dust
 */

export function createClassroomEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_SchoolClassroom';

  const W = 12;
  const D = 13;
  const H = 4.0;

  // Floor (linoleum classroom tile)
  const floorMat = createAnimeToonMaterial({
    color: 0xd8d3c4,
    map: textures.linoleum,
    uvRepeat: [4, 4],
    shadowTint: SHADOW_TINT_HEX,
    rimIntensity: 0.14,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = createAnimeToonMaterial({
    color: 0xe6e0d2,
    map: textures.stuccoWarm,
    uvRepeat: [3, 1.5],
    shadowTint: SHADOW_TINT_HEX,
    rimIntensity: 0.15,
  });
  const trimMat = createAnimeToonMaterial({ color: 0x3b4866, shadowTint: SHADOW_TINT_HEX });
  const woodMat = createAnimeToonMaterial({
    color: 0xc28f5c,
    map: textures.brushedWood,
    uvRepeat: [2, 1],
    shadowTint: SHADOW_TINT_HEX,
    rimColor: 0xffe4be,
    rimIntensity: 0.22,
  });
  const steelMat = createAnimeToonMaterial({
    color: 0x3c4658,
    rimColor: 0xaac4ea,
    rimIntensity: 0.22,
    specStrength: 0.22,
  });

  // Back wall (-Z front of classroom), Rear wall (+Z), Left (-X window wall), Right (+X door wall)
  const addWall = (w, h, pos, rotY, mat = wallMat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    group.add(m);
  };
  addWall(W, H, [0, H / 2, -D / 2], 0);
  addWall(W, H, [0, H / 2, D / 2], Math.PI);
  addWall(D, H, [-W / 2, H / 2, 0], Math.PI / 2);
  addWall(D, H, [W / 2, H / 2, 0], -Math.PI / 2);

  // Ceiling + recessed fluorescent light panels
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    createAnimeToonMaterial({ color: 0xd4d8e2, rimIntensity: 0.08 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
  for (const lx of [-2.8, 2.8]) {
    for (const lz of [-3.2, 1.4]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), lampMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(lx, H - 0.02, lz);
      panel.layers.enable(BLOOM_LAYER);
      panel.userData.skipOutline = true;
      group.add(panel);
    }
  }

  // Front Chalkboard (-Z)
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.75, 0.08), woodMat);
  boardFrame.position.set(0, 2.05, -D / 2 + 0.05);
  group.add(boardFrame);

  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.35, 1.52),
    createAnimeToonMaterial({
      color: 0xffffff,
      map: textures.chalkboard,
      shadowTint: SHADOW_TINT_HEX,
      rimIntensity: 0.1,
    })
  );
  boardFace.position.set(0, 2.05, -D / 2 + 0.10);
  group.add(boardFace);

  // Wall Clock above chalkboard
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18), trimMat);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, 3.35, -D / 2 + 0.04);
  group.add(clockRim);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 18),
    createAnimeToonMaterial({ color: 0xf7f8fc })
  );
  clockFace.position.set(0, 3.35, -D / 2 + 0.07);
  clockFace.userData.skipOutline = true;
  group.add(clockFace);

  // Cork bulletin board on right wall (+X)
  const corkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.3, 2.4),
    createAnimeToonMaterial({ color: 0xb98552, map: textures.stuccoWarm, shadowTint: SHADOW_TINT_HEX })
  );
  corkBoard.position.set(W / 2 - 0.04, 1.9, -1.5);
  group.add(corkBoard);

  // Tall sunlit windows along Left Wall (-X) + volumetric afternoon shafts
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff4d8 });
  const shafts = [];
  for (let i = 0; i < 3; i++) {
    const wz = -3.4 + i * 3.4;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 2.4), steelMat);
    frame.position.set(-W / 2 + 0.08, 2.15, wz);
    group.add(frame);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.88), winGlowMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-W / 2 + 0.17, 2.15, wz);
    pane.layers.enable(BLOOM_LAYER);
    pane.userData.skipOutline = true;
    group.add(pane);

    const shaft = createGodRayShaft({
      topRadius: 0.45,
      bottomRadius: 1.55,
      length: 5.8,
      color: 0xffefc8,
      opacity: 0.11,
    });
    shaft.position.set(-W / 2 + 2.4, 1.65, wz);
    shaft.rotation.set(0, 0, 1.05);
    group.add(shaft);
    shafts.push(shaft);
  }

  // Teacher's Front Desk
  const teacherDesk = new THREE.Group();
  teacherDesk.position.set(-1.85, 0, -4.35);
  const tdTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.78), woodMat);
  tdTop.position.y = 0.76;
  teacherDesk.add(tdTop);
  const tdBody = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 0.68), woodMat);
  tdBody.position.y = 0.36;
  teacherDesk.add(tdBody);
  group.add(teacherDesk);

  // Student Desks & Chairs (3 columns x 4 rows, leaving clean center aisle)
  const buildDesk = (dx, dz) => {
    const dg = new THREE.Group();
    dg.position.set(dx, 0, dz);

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.54), woodMat);
    top.position.y = 0.73;
    top.castShadow = true;
    top.receiveShadow = true;
    dg.add(top);

    const legGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.72, 6);
    for (const lx of [-0.32, 0.32]) {
      for (const lz of [-0.21, 0.21]) {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(lx, 0.36, lz);
        dg.add(leg);
      }
    }

    // Matching student chair slightly tucked behind desk
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), woodMat);
    seat.position.set(0, 0.44, 0.44);
    dg.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.035), woodMat);
    back.position.set(0, 0.70, 0.64);
    dg.add(back);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [0.26, 0.62]) {
        const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), steelMat);
        cLeg.position.set(lx, 0.22, lz);
        dg.add(cLeg);
      }
    }
    group.add(dg);
  };

  for (const colX of [-3.1, -0.95, 1.35, 3.35]) {
    for (let row = 0; row < 3; row++) {
      buildDesk(colX, -2.0 + row * 2.05);
    }
  }

  // Subtle floating classroom chalk dust
  const dust = createDustMotes({
    count: 70,
    bounds: [9.5, 3.2, 9.5],
    offset: [0, 1.8, -0.5],
    color: 0xfff0cc,
    size: 0.06,
    seed: 'classroom_chalk_dust',
    particleTexture: textures.softParticle,
  });
  group.add(dust);

  // Scene Lights
  const keyLight = new THREE.DirectionalLight(0xfff1d4, 2.0);
  keyLight.position.set(-7, 6, -2);
  keyLight.castShadow = true;
  group.add(keyLight);

  const hemi = new THREE.HemisphereLight(0xbcd6fa, 0x5c5368, 1.05);
  group.add(hemi);

  const lightConfig = {
    keyLightDir: new THREE.Vector3(-0.62, 0.68, 0.38).normalize(),
    keyLightColor: 0xfff2da,
    hemiSkyColor: 0xb6d2f8,
    hemiGroundColor: 0x5a5068,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0x35425e,
    fogNear: 16,
    fogFar: 45,
    useFog: true,
    background: 0x26314a,
  };

  return {
    name: 'classroom',
    label: 'School Classroom',
    group,
    lightConfig,
    defaultCamera: { pos: [2.6, 1.75, 4.4], target: [-0.4, 1.25, -2.8], fov: 40 },
    update(t) {
      dust.userData.update(t);
      for (const s of shafts) s.material.uniforms.uTime.value = t;
    },
  };
}
