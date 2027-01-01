import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';

/**
 * Environment 04: School Science Lab (assets/environments/science_lab.js)
 * - Lab benches & stools, chalkboard ("HUMAN BODY")
 * - Glass Erlenmeyer flasks & colored reagents on lab desks
 * - Glowing wall anatomy monitor (2D Canvas texture)
 */

export function createScienceLabEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_ScienceLab';

  const W = 13;
  const D = 12;
  const H = 4.2;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    createAnimeToonMaterial({
      color: 0xcbd3df,
      map: textures.linoleum,
      uvRepeat: [4, 4],
      shadowTint: SHADOW_TINT_HEX,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = createAnimeToonMaterial({
    color: 0xe4e2d8,
    map: textures.stuccoWarm,
    uvRepeat: [3, 2],
    shadowTint: SHADOW_TINT_HEX,
  });

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  backWall.position.set(0, H / 2, -D / 2);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-W / 2, H / 2, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(W / 2, H / 2, 0);
  group.add(rightWall);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    createAnimeToonMaterial({ color: 0xd0d6e2, shadowTint: SHADOW_TINT_HEX })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Chalkboard ("HUMAN BODY") centered on front teaching wall (-Z)
  const frameMat = createAnimeToonMaterial({ color: 0x73523a, map: textures.brushedWood });
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.25, 0.12), frameMat);
  boardFrame.position.set(-1.1, 2.25, -D / 2 + 0.08);
  group.add(boardFrame);

  const chalkboard = new THREE.Mesh(
    new THREE.PlaneGeometry(4.95, 2.0),
    new THREE.MeshBasicMaterial({ map: textures.chalkboard })
  );
  chalkboard.position.set(-1.1, 2.25, -D / 2 + 0.15);
  group.add(chalkboard);

  // Glowing Wall Anatomy Monitor (2D Canvas texture) on right side of front wall
  const bezelMat = createAnimeToonMaterial({ color: 0x1c2232, specStrength: 0.3 });
  const monitorBezel = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.55, 0.12), bezelMat);
  monitorBezel.position.set(3.4, 2.3, -D / 2 + 0.09);
  group.add(monitorBezel);

  const monitorScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 1.38),
    new THREE.MeshBasicMaterial({ map: textures.anatomyMonitor })
  );
  monitorScreen.position.set(3.4, 2.3, -D / 2 + 0.16);
  monitorScreen.layers.enable(BLOOM_LAYER);
  monitorScreen.userData.skipOutline = true;
  group.add(monitorScreen);

  // Teacher's Demo Bench + Student Lab Benches with Glass Flasks
  const benchTopMat = createAnimeToonMaterial({ color: 0x262c3a, specStrength: 0.28 });
  const benchWoodMat = createAnimeToonMaterial({ color: 0x9c724c, map: textures.brushedWood });
  const glassFlaskMat = new THREE.MeshStandardMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.48,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  const buildFlask = (colorHex) => {
    const f = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.18, 12), glassFlaskMat);
    cone.position.y = 0.09;
    f.add(cone);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.09, 10), glassFlaskMat);
    neck.position.y = 0.22;
    f.add(neck);
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.082, 0.075, 12),
      createAnimeToonMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35 })
    );
    liquid.position.y = 0.042;
    f.add(liquid);
    return f;
  };

  const buildLabBench = (x, z, w, d) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.84, d - 0.12), benchWoodMat);
    base.position.y = 0.42;
    base.castShadow = true;
    b.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), benchTopMat);
    top.position.y = 0.87;
    top.castShadow = true;
    b.add(top);

    const f1 = buildFlask(0x00d9ff);
    f1.position.set(-w * 0.26, 0.90, 0);
    b.add(f1);
    const f2 = buildFlask(0x66e896);
    f2.position.set(-w * 0.12, 0.90, 0.08);
    b.add(f2);
    group.add(b);
  };

  buildLabBench(0, -3.4, 3.8, 0.95);
  for (const rowZ of [-0.6, 2.2]) {
    for (const colX of [-2.8, 2.8]) {
      buildLabBench(colX, rowZ, 3.2, 0.95);
    }
  }

  // Left wall sunlit windows (Selective Bloom)
  const winGlow = new THREE.MeshBasicMaterial({ color: 0xfff5de });
  for (const wz of [-3.2, 0.2, 3.6]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.9), winGlow);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-W / 2 + 0.04, 2.4, wz);
    pane.layers.enable(BLOOM_LAYER);
    pane.userData.skipOutline = true;
    group.add(pane);
  }

  const keyLight = new THREE.DirectionalLight(0xfff4df, 2.0);
  keyLight.position.set(-6, 7, 3);
  group.add(keyLight);
  group.add(new THREE.HemisphereLight(0xc2dcff, 0x4b4e64, 0.95));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(-0.65, 0.70, 0.30).normalize(),
    keyLightColor: 0xfff3dd,
    hemiSkyColor: 0xbad6fa,
    hemiGroundColor: 0x4e5268,
    shadowTint: SHADOW_TINT_HEX,
    fogColor: 0x2a334a,
    fogNear: 16,
    fogFar: 42,
    useFog: false,
    background: 0x222a3d,
  };

  return {
    name: 'science_lab',
    label: 'Science Lab',
    group,
    lightConfig,
    defaultCamera: { pos: [0.5, 2.1, 5.2], target: [0.4, 1.5, -4.5], fov: 44 },
    update() {},
  };
}
