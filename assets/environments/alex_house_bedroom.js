import * as THREE from 'three';
import { BLOOM_LAYER, createAnimeToonMaterial, SHADOW_TINT_HEX } from '../../engine/shaders.js';
import { createMaskedPlanarReflector, createRainStreaks } from '../../engine/vfx.js';

/**
 * Environment 06: Alex's House (Rainy Night Exterior) & Teen Bedroom Interior
 * - Exterior: Rain-wet puddle street planar reflector, rain streaks, cozy suburban house with warm glowing bedroom window
 * - Interior: Teen bedroom with bed, study desk, warm glowing desk lamp, flickering ceiling light, 2D close-up phone prop
 */

export function createAlexHouseBedroomEnvironment(textures) {
  const group = new THREE.Group();
  group.name = 'Env_AlexHouseBedroom';

  // --- ZONE A: RAINY NIGHT EXTERIOR ---
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'AlexHouse_Exterior';

  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    createAnimeToonMaterial({
      color: 0x252c3e,
      map: textures.wetLabConcrete,
      uvRepeat: [12, 12],
      shadowTint: 0x161d36,
      specStrength: 0.28,
    })
  );
  street.rotation.x = -Math.PI / 2;
  exteriorGroup.add(street);

  // Wet puddle street planar reflector
  const puddleReflector = createMaskedPlanarReflector({
    width: 24,
    height: 20,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x9eb8dc,
    opacity: 0.45,
    roughnessMap: textures.wetLabRoughness,
    puddleMode: true,
    y: 0.006,
  });
  exteriorGroup.add(puddleReflector);

  // Two-story Suburban House Silhouette
  const sidingMat = createAnimeToonMaterial({ color: 0x3b4866, map: textures.stuccoCool, shadowTint: 0x18203a });
  const roofMat = createAnimeToonMaterial({ color: 0x20273b, shadowTint: 0x141a30 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });

  const houseBody = new THREE.Mesh(new THREE.BoxGeometry(9.2, 6.4, 7.2), sidingMat);
  houseBody.position.set(0, 3.2, -6.5);
  exteriorGroup.add(houseBody);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 7.8, -6.5);
  exteriorGroup.add(roof);

  // Warm Glowing Upstairs Bedroom Window (Selective Bloom)
  const bedroomWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.35), warmWinMat);
  bedroomWindow.position.set(-1.8, 4.65, -2.86);
  bedroomWindow.layers.enable(BLOOM_LAYER);
  bedroomWindow.userData.skipOutline = true;
  exteriorGroup.add(bedroomWindow);

  // Streetlamp casting warm amber reflection onto wet puddles
  const lampPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8),
    createAnimeToonMaterial({ color: 0x252c3e })
  );
  lampPost.position.set(5.4, 2.6, -1.2);
  exteriorGroup.add(lampPost);

  const lampGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd996 })
  );
  lampGlow.position.set(5.1, 5.2, -1.2);
  lampGlow.layers.enable(BLOOM_LAYER);
  lampGlow.userData.skipOutline = true;
  exteriorGroup.add(lampGlow);

  const rain = createRainStreaks({ count: 260, width: 20, height: 10, depth: 16, seed: 'alex_house_rain' });
  exteriorGroup.add(rain);

  // --- ZONE B: TEEN BEDROOM INTERIOR ---
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'AlexHouse_BedroomInterior';

  const RW = 5.4;
  const RD = 5.8;
  const RH = 3.0;

  const woodFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(RW, RD),
    createAnimeToonMaterial({
      color: 0xa67a56,
      map: textures.brushedWood,
      uvRepeat: [3, 3],
      shadowTint: SHADOW_TINT_HEX,
    })
  );
  woodFloor.rotation.x = -Math.PI / 2;
  interiorGroup.add(woodFloor);

  const roomWallMat = createAnimeToonMaterial({
    color: 0x5c6782,
    map: textures.stuccoCool,
    uvRepeat: [2, 2],
    shadowTint: 0x1e2645,
  });
  const backW = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), roomWallMat);
  backW.position.set(0, RH / 2, -RD / 2);
  interiorGroup.add(backW);

  const leftW = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH), roomWallMat);
  leftW.rotation.y = Math.PI / 2;
  leftW.position.set(-RW / 2, RH / 2, 0);
  interiorGroup.add(leftW);

  const rightW = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH), roomWallMat);
  rightW.rotation.y = -Math.PI / 2;
  rightW.position.set(RW / 2, RH / 2, 0);
  interiorGroup.add(rightW);

  const roomCeil = new THREE.Mesh(
    new THREE.PlaneGeometry(RW, RD),
    createAnimeToonMaterial({ color: 0x3b445e })
  );
  roomCeil.rotation.x = Math.PI / 2;
  roomCeil.position.y = RH;
  interiorGroup.add(roomCeil);

  // Night Window with Cool Moonlight Blinds
  const nightPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.3),
    new THREE.MeshBasicMaterial({ color: 0x3b6399 })
  );
  nightPane.position.set(-0.2, 1.85, -RD / 2 + 0.04);
  nightPane.layers.enable(BLOOM_LAYER);
  nightPane.userData.skipOutline = true;
  interiorGroup.add(nightPane);

  // Teen Bed (frame + mattress + navy duvet + pillow)
  const darkWoodMat = createAnimeToonMaterial({ color: 0x5c402e, map: textures.darkWood });
  const duvetMat = createAnimeToonMaterial({ color: 0x2d4370, map: textures.fabric, rimColor: 0x99c0f5 });
  const pillowMat = createAnimeToonMaterial({ color: 0xe6ebf4 });

  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.34, 2.15), darkWoodMat);
  bedFrame.position.set(-1.75, 0.17, -1.4);
  interiorGroup.add(bedFrame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.95, 0.1), darkWoodMat);
  headboard.position.set(-1.75, 0.48, -2.45);
  interiorGroup.add(headboard);

  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 1.75), duvetMat);
  duvet.position.set(-1.75, 0.44, -1.25);
  interiorGroup.add(duvet);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.42), pillowMat);
  pillow.position.set(-1.75, 0.48, -2.12);
  interiorGroup.add(pillow);

  // Study Desk + Warm Desk Lamp + Close-Up Phone Prop
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.72), darkWoodMat);
  deskTop.position.set(1.45, 0.76, -2.3);
  interiorGroup.add(deskTop);
  for (const lx of [0.76, 2.14]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.64), darkWoodMat);
    leg.position.set(lx, 0.375, -2.3);
    interiorGroup.add(leg);
  }

  // Warm Desk Lamp (Selective Bloom shade)
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 12), createAnimeToonMaterial({ color: 0x262c3a }));
  lampBase.position.set(1.98, 0.82, -2.42);
  interiorGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), createAnimeToonMaterial({ color: 0x3b4458 }));
  lampStem.position.set(1.98, 1.0, -2.42);
  interiorGroup.add(lampStem);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.20, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd796, side: THREE.DoubleSide })
  );
  lampShade.position.set(1.98, 1.22, -2.42);
  lampShade.layers.enable(BLOOM_LAYER);
  lampShade.userData.skipOutline = true;
  interiorGroup.add(lampShade);

  // 2D Close-Up Smartphone Prop on Desk
  const deskPhone = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.014, 0.17),
    createAnimeToonMaterial({ color: 0x1a1e2c })
  );
  deskPhone.position.set(1.25, 0.805, -2.18);
  deskPhone.rotation.y = 0.28;
  interiorGroup.add(deskPhone);
  const deskPhoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.155),
    new THREE.MeshBasicMaterial({ map: textures.smartphoneUI })
  );
  deskPhoneScreen.rotation.x = -Math.PI / 2;
  deskPhoneScreen.rotation.z = -0.28;
  deskPhoneScreen.position.set(1.25, 0.814, -2.18);
  deskPhoneScreen.layers.enable(BLOOM_LAYER);
  deskPhoneScreen.userData.skipOutline = true;
  interiorGroup.add(deskPhoneScreen);

  // Flickering Ceiling Light Dome
  const ceilLightMat = new THREE.MeshBasicMaterial({ color: 0xffeacc });
  const ceilLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), ceilLightMat);
  ceilLight.position.set(0, RH - 0.08, -0.4);
  ceilLight.scale.set(1.2, 0.45, 1.2);
  ceilLight.layers.enable(BLOOM_LAYER);
  ceilLight.userData.skipOutline = true;
  interiorGroup.add(ceilLight);

  // Default to interior bedroom visible, exterior toggleable
  exteriorGroup.visible = false;
  group.add(exteriorGroup);
  group.add(interiorGroup);

  const keyLight = new THREE.DirectionalLight(0xffd299, 1.6);
  keyLight.position.set(2.5, 3.0, 1.5);
  group.add(keyLight);
  group.add(new THREE.HemisphereLight(0x5b7db8, 0x262438, 0.75));

  const lightConfig = {
    keyLightDir: new THREE.Vector3(0.55, 0.65, 0.52).normalize(),
    keyLightColor: 0xffd7a4,
    hemiSkyColor: 0x5678b8,
    hemiGroundColor: 0x26243a,
    shadowTint: 0x1a2244,
    accentPos: new THREE.Vector3(1.98, 1.2, -2.4),
    accentColor: 0xffc978,
    accentRange: 6.5,
    accentIntensity: 0.75,
    fogColor: 0x12182b,
    fogNear: 12,
    fogFar: 40,
    useFog: true,
    background: 0x0e1424,
  };

  return {
    name: 'alex_house_bedroom',
    label: 'Alex House & Bedroom',
    group,
    lightConfig,
    defaultCamera: { pos: [0.35, 1.55, 2.35], target: [0.1, 1.0, -2.0], fov: 46 },
    setMode(mode = 'interior') {
      const isExt = mode === 'exterior';
      exteriorGroup.visible = isExt;
      interiorGroup.visible = !isExt;
    },
    setCeilingFlicker(intensity = 1.0) {
      ceilLightMat.color.setRGB(1.0 * intensity, 0.92 * intensity, 0.80 * intensity);
    },
    update(t) {
      if (exteriorGroup.visible) rain.userData.update(t);
    },
  };
}
