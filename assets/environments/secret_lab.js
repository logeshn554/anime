import * as THREE from 'three';
import { BIO_CYAN_HEX, BLOOM_LAYER, createAnimeToonMaterial } from '../../engine/shaders.js';
import { createChamberBubbles, createMaskedPlanarReflector } from '../../engine/vfx.js';

/**
 * Environment 07: Dark Brutalist Underground Secret Lab (assets/environments/secret_lab.js)
 * - Wet brutalist concrete floor with real-time planar puddle Reflector
 * - 4 Glowing Cyan Cylindrical Human-Experiment Containment Chambers
 *   (rising bubble particles + suspended human silhouettes inside)
 * - Surveillance Monitor Wall displaying "LEVEL 6 ACTIVATION INITIATED"
 */

export function createSecretLabEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_SecretLab';

  const W = 20;
  const D = 18;
  const H = 7.4;

  // 1. Dark Wet Brutalist Concrete Floor + Masked Puddle Planar Reflector
  const concreteMat = createAnimeToonMaterial({
    color: 0x3b4459,
    map: textures.wetLabConcrete,
    uvRepeat: [4, 4],
    shadowTint: 0x141c36,
    shadowStrength: 0.82,
    rimColor: 0x4de6ff,
    rimIntensity: 0.35,
    specStrength: 0.28,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), concreteMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wetReflector = createMaskedPlanarReflector({
    width: W - 0.6,
    height: D - 0.6,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x86c8e8,
    opacity: 0.44,
    roughnessMap: textures.wetLabRoughness,
    puddleMode: true,
    y: 0.005,
  });
  group.add(wetReflector);

  // Brutalist Concrete Walls, Ribbed Pilasters & Ceiling Conduit Beams
  const wallMat = createAnimeToonMaterial({
    color: 0x2f384c,
    map: textures.wetLabConcrete,
    uvRepeat: [3, 2],
    shadowTint: 0x121930,
    rimColor: 0x38d8ff,
    rimIntensity: 0.26,
  });
  const metalMat = createAnimeToonMaterial({
    color: 0x222938,
    rimColor: 0x56e4ff,
    rimIntensity: 0.42,
    specStrength: 0.38,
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
    createAnimeToonMaterial({ color: 0x171d2c, shadowTint: 0x0f1526 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Brutalist concrete ribs & ceiling pipe gantry
  for (let x = -7.5; x <= 7.5; x += 3.75) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, H, 0.72), wallMat);
    rib.position.set(x, H / 2, -D / 2 + 0.32);
    group.add(rib);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, D), metalMat);
    beam.position.set(x, H - 0.35, 0);
    group.add(beam);
  }

  // 2. Four Glowing Cyan Cylindrical Human-Experiment Containment Chambers
  const chamberPositions = [
    [-6.6, -4.4],
    [-3.35, -5.1],
    [3.35, -5.1],
    [6.6, -4.4],
  ];
  const bubbleSystems = [];
  const fluidCoreMaterials = [];

  const glassCylMat = new THREE.MeshStandardMaterial({
    color: 0x8ef5ff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.2,
    depthWrite: false,
  });

  const silhouetteMat = createAnimeToonMaterial({
    color: 0x0d2138,
    shadowTint: 0x071324,
    rimColor: 0x4df4ff,
    rimPower: 1.9,
    rimIntensity: 0.95,
  });

  chamberPositions.forEach(([cx, cz], idx) => {
    const pod = new THREE.Group();
    pod.name = `ContainmentChamber_0${idx + 1}`;
    pod.position.set(cx, 0, cz);

    // Industrial circular plinth base (grounded flush at y = 0)
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.52, 20), metalMat);
    basePlinth.position.y = 0.26;
    pod.add(basePlinth);

    // Glowing cyan bottom light ring (Selective Bloom)
    const glowRingMat = new THREE.MeshBasicMaterial({ color: BIO_CYAN_HEX });
    const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 10, 28), glowRingMat);
    botRing.rotation.x = Math.PI / 2;
    botRing.position.y = 0.54;
    botRing.layers.enable(BLOOM_LAYER);
    botRing.userData.skipOutline = true;
    pod.add(botRing);

    // Glowing inner fluid core column (Selective Bloom)
    const fluidMat = new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fluidCore = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 3.1, 20, 1, true), fluidMat);
    fluidCore.position.y = 2.08;
    fluidCore.layers.enable(BLOOM_LAYER);
    fluidCore.userData.skipOutline = true;
    fluidCore.userData.isVfx = true;
    pod.add(fluidCore);
    fluidCoreMaterials.push(fluidMat);

    // Outer glass containment cylinder
    const outerGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.15, 24, 1, true), glassCylMat);
    outerGlass.position.y = 2.08;
    outerGlass.userData.skipOutline = true;
    pod.add(outerGlass);

    // Top industrial cap & vertical conduit hoses to ceiling
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 0.55, 20), metalMat);
    topCap.position.y = 3.88;
    pod.add(topCap);

    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 10, 28), glowRingMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 3.60;
    topRing.layers.enable(BLOOM_LAYER);
    topRing.userData.skipOutline = true;
    pod.add(topRing);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, H - 4.1, 10), metalMat);
    pipe.position.y = 4.1 + (H - 4.1) / 2;
    pod.add(pipe);

    // Suspended Human Experiment Silhouette inside each chamber
    const subj = new THREE.Group();
    subj.position.y = 2.05;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), silhouetteMat);
    head.position.y = 0.68;
    subj.add(head);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.58, 12).scale(1, 1, 0.65), silhouetteMat);
    torso.position.y = 0.26;
    subj.add(torso);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.56, 8), silhouetteMat);
      arm.position.set(side * 0.25, 0.22, 0.05);
      arm.rotation.z = side * 0.26;
      subj.add(arm);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.78, 8), silhouetteMat);
      leg.position.set(side * 0.10, -0.38, 0);
      leg.rotation.x = 0.12;
      subj.add(leg);
    }
    pod.add(subj);
    pod.userData.subject = subj;

    // Rising Cyan Bubble Particles inside chamber
    const bubbles = createChamberBubbles({
      count: 42,
      radius: 0.58,
      height: 2.9,
      seed: `lab_chamber_bubbles_${idx}`,
      particleTexture: textures.softParticle,
    });
    bubbles.position.y = 0.6;
    pod.add(bubbles);
    bubbleSystems.push({ bubbles, subject: subj, idx });

    group.add(pod);
  });

  // 3. Surveillance Monitor Wall ("LEVEL 6 ACTIVATION INITIATED")
  const monitorWall = new THREE.Group();
  monitorWall.position.set(0, 4.95, -D / 2 + 0.65);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 0.35), metalMat);
  monitorWall.add(housing);

  const mainScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(6.35, 2.35),
    new THREE.MeshBasicMaterial({ map: textures.surveillanceMonitor })
  );
  mainScreen.position.z = 0.19;
  mainScreen.layers.enable(BLOOM_LAYER);
  mainScreen.userData.skipOutline = true;
  monitorWall.add(mainScreen);
  group.add(monitorWall);

  // Foreground Control Console Desk (grounded at y = 0)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-2.4, 0, -1.3);
  consoleGroup.rotation.y = 0.22;
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.92, 0.78), metalMat);
  consoleBase.position.y = 0.46;
  consoleGroup.add(consoleBase);
  const consolePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.55),
    new THREE.MeshBasicMaterial({ map: textures.anatomyMonitor })
  );
  consolePanel.position.set(0, 0.95, 0.04);
  consolePanel.rotation.x = -Math.PI * 0.36;
  consolePanel.layers.enable(BLOOM_LAYER);
  consolePanel.userData.skipOutline = true;
  consoleGroup.add(consolePanel);
  group.add(consoleGroup);

  // Dramatic Cool Cyan Containment Lights
  const keyLight = new THREE.DirectionalLight(0x88e6ff, 1.8);
  keyLight.position.set(0, 6.5, -5);
  group.add(keyLight);

  const cyanPoint = new THREE.PointLight(BIO_CYAN_HEX, 3.8, 16);
  cyanPoint.position.set(0, 2.6, -4.5);
  group.add(cyanPoint);

  group.add(new THREE.HemisphereLight(0x3a7ca8, 0x10182b, 0.85));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(0.12, 0.65, -0.75).normalize(),
    keyLightColor: 0x7ce6ff,
    hemiSkyColor: 0x2c6894,
    hemiGroundColor: 0x12192e,
    shadowTint: 0x121a38,
    accentPos: new THREE.Vector3(0, 2.4, -4.8),
    accentColor: BIO_CYAN_HEX,
    accentRange: 15.0,
    accentIntensity: 1.15,
    fogColor: 0x0a1324,
    fogNear: 12,
    fogFar: 36,
    useFog: true,
    background: 0x070d1a,
  };

  return {
    name: 'secret_lab',
    label: 'Underground Secret Lab',
    group,
    lightConfig,
    defaultCamera: { pos: [0.4, 2.25, 4.8], target: [0, 2.3, -5.2], fov: 46 },
    update(t) {
      for (const b of bubbleSystems) {
        b.bubbles.userData.update(t);
        b.subject.position.y = 2.05 + Math.sin(t * 1.4 + b.idx * 1.7) * 0.09;
      }
      fluidCoreMaterials.forEach((fm, idx) => {
        fm.opacity = 0.28 + 0.08 * Math.sin(t * 2.6 + idx * 1.1);
      });
    },
  };
}
