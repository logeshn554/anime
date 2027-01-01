import * as THREE from 'three';
import { getTextureLibrary } from '../engine/textures.js';
import {
  applyOutlinesToCharacter,
  BIO_CYAN_HEX,
  BLOOM_LAYER,
  createAnimeToonMaterial,
  syncSceneToonUniforms,
} from '../engine/shaders.js';
import {
  blendPoses,
  clamp,
  computeImpactCameraShake,
  easeInOutCubic,
  easeOutBack,
  easeOutQuint,
  easeSnappyAnime,
  lerp,
  quantizeOnTwos,
  smoothstep,
} from '../engine/anim.js';
import { createRng, randRange } from '../engine/prng.js';
import { createAlexRig } from '../assets/characters/alex.js';
import { createRyanRig } from '../assets/characters/ryan.js';
import { createBullyCrew, createStudentCrowd } from '../assets/characters/crowd.js';
import { createGymEnvironment } from '../assets/environments/gym.js';
import {
  evalShot04HitStop,
  evalShot09SlowMo,
  evalShot14HitStop,
  getAlexScene01Viseme,
  getRyanScene01Viseme,
  getScene01ShotAtTime,
  SCENE_01_META,
} from './scene_01_logic.js';

export { SCENE_01_META, getScene01ShotAtTime };

/**
 * SCENE 01: ACT 1 — THE MASSIVE OPENING HOOK (00:00.0 – 00:40.0, 960 frames @ 24fps)
 * All 20 cinematic beats built 100% programmatically on the verified Studio Engine.
 */

const SHADOW_INDIGO_S01 = 0x202b52;

// Expressive anime pose library tailored to Scene 01 combat choreography
const POSES = {
  neutral: {
    leftShoulder: [0.05, 0, 0.08],
    rightShoulder: [0.05, 0, -0.08],
    leftElbow: [-0.14, 0, 0],
    rightElbow: [-0.14, 0, 0],
  },
  alexFloorLying: {
    pelvis: [0.05, 0.12, 0.08],
    spine: [0.12, -0.08, 0.06],
    head: [-0.32, 0.22, -0.14],
    leftShoulder: [-1.15, 0.18, 0.45],
    leftElbow: [-0.85, 0, 0],
    rightShoulder: [-1.35, -0.2, -0.52],
    rightElbow: [-0.65, 0, 0],
    leftHip: [-0.28, 0, 0.12],
    leftKnee: [0.55, 0, 0],
    rightHip: [-0.12, 0, -0.08],
    rightKnee: [0.35, 0, 0],
  },
  alexCollarHeld: {
    pelvis: [0.04, 0, 0],
    pelvisDrop: 0.04,
    spine: [-0.12, 0, 0],
    head: [0.16, 0, 0.04],
    leftShoulder: [-0.72, -0.35, 0.24],
    leftElbow: [-1.25, -0.2, 0],
    rightShoulder: [-0.68, 0.35, -0.24],
    rightElbow: [-1.22, 0.2, 0],
    leftHip: [-0.14, 0, 0.06],
    leftKnee: [0.24, 0, 0],
    rightHip: [0.12, 0, -0.06],
    rightKnee: [0.2, 0, 0],
  },
  alexHitRecoil: {
    pelvis: [-0.14, -0.28, -0.08],
    pelvisDrop: 0.06,
    spine: [-0.34, -0.22, -0.18],
    head: [-0.38, -0.52, -0.26],
    leftShoulder: [-0.65, 0.42, 0.82],
    leftElbow: [-0.55, 0, 0],
    rightShoulder: [-0.48, -0.35, -0.78],
    rightElbow: [-0.62, 0, 0],
    leftHip: [-0.32, 0, 0.12],
    leftKnee: [0.38, 0, 0],
    rightHip: [0.18, 0, -0.1],
    rightKnee: [0.28, 0, 0],
  },
  alexKneelRise: {
    pelvis: [0.18, 0, 0],
    pelvisDrop: 0.36,
    spine: [0.28, 0, 0],
    head: [-0.34, 0, 0],
    leftShoulder: [-0.65, 0.12, 0.22],
    leftElbow: [-0.45, 0, 0],
    rightShoulder: [-0.88, -0.1, -0.18],
    rightElbow: [-0.25, 0, 0],
    leftHip: [-1.15, 0, 0.08],
    leftKnee: [1.48, 0, 0],
    rightHip: [-0.42, 0, -0.08],
    rightKnee: [1.22, 0, 0],
  },
  alexPlantedCalm: {
    pelvis: [0, 0.12, 0],
    pelvisDrop: 0.03,
    spine: [0.05, -0.08, 0],
    head: [-0.04, -0.04, 0],
    leftShoulder: [0.08, 0, 0.14],
    leftElbow: [-0.28, 0, 0],
    rightShoulder: [0.08, 0, -0.14],
    rightElbow: [-0.32, 0, 0],
    leftHip: [-0.14, 0, 0.08],
    leftKnee: [0.16, 0, 0],
    rightHip: [0.14, 0, -0.08],
    rightKnee: [0.14, 0, 0],
  },
  alexFistCatch: {
    pelvis: [0, -0.22, 0],
    pelvisDrop: 0.05,
    spine: [0.06, 0.22, 0],
    head: [-0.02, 0.04, 0],
    rightShoulder: [-1.52, -0.18, -0.06],
    rightElbow: [-0.08, 0, 0],
    rightWrist: [-0.25, 0, 0],
    leftShoulder: [0.18, 0.12, 0.24],
    leftElbow: [-0.62, 0, 0],
    leftHip: [-0.22, 0, 0.1],
    leftKnee: [0.24, 0, 0],
    rightHip: [0.2, 0, -0.08],
    rightKnee: [0.18, 0, 0],
  },
  alexDuckBlock: {
    pelvis: [0.16, 0.24, 0],
    pelvisDrop: 0.22,
    spine: [0.24, -0.18, 0.08],
    head: [-0.22, -0.1, -0.06],
    leftShoulder: [-1.42, 0.35, 0.25],
    leftElbow: [-1.18, 0, 0.25],
    rightShoulder: [-1.62, -0.25, -0.28],
    rightElbow: [-1.25, 0, -0.2],
    leftHip: [-0.68, 0, 0.12],
    leftKnee: [0.85, 0, 0],
    rightHip: [-0.24, 0, -0.12],
    rightKnee: [0.58, 0, 0],
  },
  alexShoveFollow: {
    pelvis: [0.08, -0.24, 0],
    pelvisDrop: 0.09,
    spine: [0.16, 0.26, 0],
    head: [-0.1, -0.02, 0],
    leftShoulder: [-1.46, 0.16, 0.12],
    leftElbow: [-0.14, 0, 0],
    rightShoulder: [-1.52, -0.14, -0.12],
    rightElbow: [-0.1, 0, 0],
    leftHip: [-0.36, 0, 0.1],
    leftKnee: [0.42, 0, 0],
    rightHip: [0.32, 0, -0.1],
    rightKnee: [0.18, 0, 0],
  },
  alexPivotToss: {
    pelvis: [0.12, 0.55, 0],
    pelvisDrop: 0.12,
    spine: [0.24, 0.42, -0.12],
    head: [-0.12, -0.35, 0],
    leftShoulder: [-1.25, 0.48, 0.42],
    leftElbow: [-0.72, 0, 0],
    rightShoulder: [-1.48, -0.35, -0.45],
    rightElbow: [-0.52, 0, 0],
    leftHip: [-0.32, 0, 0.12],
    leftKnee: [0.42, 0, 0],
    rightHip: [0.22, 0, -0.12],
    rightKnee: [0.26, 0, 0],
  },
  alexLookAtHands: {
    pelvis: [0, 0.06, 0],
    spine: [0.1, -0.04, 0],
    head: [0.28, -0.04, 0.04],
    leftShoulder: [-0.95, 0.24, 0.16],
    leftElbow: [-1.18, 0.15, 0],
    rightShoulder: [-1.02, -0.22, -0.14],
    rightElbow: [-1.22, -0.15, 0],
  },
  alexHeroDialogue: {
    pelvis: [0, 0.10, 0],
    spine: [0.03, -0.08, 0],
    head: [-0.04, -0.02, 0.02],
    rightShoulder: [-1.28, 0.30, -0.14],
    rightElbow: [-1.22, 0.16, 0.14],
    rightWrist: [0.16, 0.18, 0],
    leftShoulder: [0.08, 0, 0.12],
    leftElbow: [-0.28, 0, 0],
  },
  ryanSmirkLoose: {
    pelvis: [0, -0.14, 0],
    spine: [-0.04, 0.1, 0],
    head: [0.05, 0.04, -0.05],
    leftShoulder: [0.06, 0, 0.18],
    leftElbow: [-0.22, 0, 0],
    rightShoulder: [0.08, 0, -0.2],
    rightElbow: [-0.26, 0, 0],
    leftHip: [-0.06, 0, 0.08],
    rightHip: [0.06, 0, -0.08],
  },
  ryanCollarGrab: {
    pelvis: [0.08, 0, 0],
    pelvisDrop: 0.04,
    spine: [0.18, 0, 0],
    head: [0.04, 0, 0],
    leftShoulder: [-1.22, -0.22, 0.12],
    leftElbow: [-0.52, -0.18, 0],
    rightShoulder: [-1.24, 0.22, -0.12],
    rightElbow: [-0.52, 0.18, 0],
    leftHip: [-0.22, 0, 0.08],
    leftKnee: [0.25, 0, 0],
    rightHip: [0.18, 0, -0.08],
    rightKnee: [0.15, 0, 0],
  },
  ryanWindup: {
    pelvis: [0, -0.52, 0],
    pelvisDrop: 0.08,
    spine: [-0.08, -0.45, -0.08],
    head: [0.04, 0.72, 0],
    leftShoulder: [-0.95, 0.35, 0.22],
    leftElbow: [-0.75, 0, 0],
    rightShoulder: [-0.78, -0.95, -0.68],
    rightElbow: [-1.32, 0, 0],
    leftHip: [-0.26, 0, 0.1],
    leftKnee: [0.32, 0, 0],
    rightHip: [0.24, 0, -0.1],
    rightKnee: [0.24, 0, 0],
  },
  ryanPunchImpact: {
    pelvis: [0.06, 0.44, 0],
    pelvisDrop: 0.08,
    spine: [0.12, 0.48, 0.06],
    head: [-0.04, -0.58, 0],
    leftShoulder: [0.35, 0.2, 0.38],
    leftElbow: [-1.28, 0, 0],
    rightShoulder: [-1.66, 0.18, -0.08],
    rightElbow: [-0.06, 0, 0],
    leftHip: [-0.36, 0, 0.1],
    leftKnee: [0.42, 0, 0],
    rightHip: [0.34, 0, -0.1],
    rightKnee: [0.2, 0, 0],
  },
  ryanStrainPull: {
    pelvis: [-0.14, 0.18, 0],
    pelvisDrop: 0.14,
    spine: [-0.22, 0.2, 0.08],
    head: [0.08, -0.22, 0.06],
    rightShoulder: [-1.42, 0.16, -0.14],
    rightElbow: [-0.32, 0, 0],
    leftShoulder: [-1.15, -0.45, 0.28],
    leftElbow: [-0.95, -0.28, 0],
    leftHip: [-0.42, 0, 0.12],
    leftKnee: [0.55, 0, 0],
    rightHip: [0.24, 0, -0.1],
    rightKnee: [0.38, 0, 0],
  },
  ryanStumbleBack: {
    pelvis: [-0.18, 0.12, 0.06],
    pelvisDrop: 0.12,
    spine: [-0.22, -0.1, -0.05],
    head: [0.06, 0.04, 0.06],
    leftShoulder: [-0.92, 0.28, 0.42],
    leftElbow: [-0.88, 0, 0],
    rightShoulder: [-0.78, -0.24, -0.46],
    rightElbow: [-0.76, 0, 0],
    leftHip: [-0.35, 0, 0.1],
    leftKnee: [0.48, 0, 0],
    rightHip: [0.22, 0, -0.1],
    rightKnee: [0.25, 0, 0],
  },
  attackerSwing: {
    pelvis: [0.08, 0.35, 0],
    pelvisDrop: 0.08,
    spine: [0.22, 0.42, 0.08],
    head: [-0.08, -0.32, 0],
    rightShoulder: [-1.48, 0.45, -0.32],
    rightElbow: [-0.32, 0, 0],
    leftShoulder: [0.28, 0.15, 0.32],
    leftElbow: [-0.98, 0, 0],
    leftHip: [-0.38, 0, 0.08],
    leftKnee: [0.45, 0, 0],
    rightHip: [0.28, 0, -0.08],
    rightKnee: [0.2, 0, 0],
  },
  attackerFlyBack: {
    pelvis: [-0.35, 0, 0],
    spine: [-0.42, 0.12, 0.14],
    head: [-0.45, 0.18, 0.12],
    leftShoulder: [-1.35, 0.45, 0.85],
    leftElbow: [-0.42, 0, 0],
    rightShoulder: [-1.18, -0.42, -0.82],
    rightElbow: [-0.52, 0, 0],
    leftHip: [-0.48, 0, 0.16],
    leftKnee: [0.68, 0, 0],
    rightHip: [-0.22, 0, -0.18],
    rightKnee: [0.52, 0, 0],
  },
};

function makeWalkPose(phase, amp = 1.0) {
  const s = Math.sin(phase) * amp;
  const c = Math.cos(phase) * amp;
  return {
    pelvis: [0.03, s * 0.08, 0],
    pelvisDrop: Math.abs(c) * 0.035,
    spine: [0.05, -s * 0.06, 0],
    head: [-0.03, 0, 0],
    leftHip: [-s * 0.46, 0, 0.04],
    leftKnee: [Math.max(0.05, c * 0.55 + 0.15), 0, 0],
    rightHip: [s * 0.46, 0, -0.04],
    rightKnee: [Math.max(0.05, -c * 0.55 + 0.15), 0, 0],
    leftShoulder: [s * 0.38, 0, 0.12],
    leftElbow: [-0.35 - Math.max(0, -s * 0.35), 0, 0],
    rightShoulder: [-s * 0.38, 0, -0.12],
    rightElbow: [-0.35 - Math.max(0, s * 0.35), 0, 0],
  };
}

/**
 * Procedural 5-finger articulated Hero Hand for Shot 05 ultra-low floor clench close-up.
 */
function createHeroFloorHand(veinMat, veinBloomMat) {
  const group = new THREE.Group();
  group.name = 'HeroFloorHand';
  group.visible = false;

  // Forearm wrist stub resting on floor
  const wristStub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 12), veinMat);
  wristStub.rotation.x = Math.PI / 2;
  wristStub.position.set(0, 0.036, -0.14);
  wristStub.userData.veinMesh = true;
  wristStub.userData.bloomMaterial = veinBloomMat;
  group.add(wristStub);

  // Palm
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.028, 0.102), veinMat);
  palm.position.set(0, 0.019, 0.02);
  palm.userData.veinMesh = true;
  palm.userData.bloomMaterial = veinBloomMat;
  group.add(palm);

  // 4 articulated fingers (index..pinky) + thumb
  const fingerSpecs = [
    { x: -0.034, len: 0.072, r: 0.0095, z: 0.072 },
    { x: -0.011, len: 0.082, r: 0.010, z: 0.074 },
    { x: 0.012, len: 0.076, r: 0.0095, z: 0.072 },
    { x: 0.034, len: 0.062, r: 0.0085, z: 0.068 },
  ];

  const fingers = fingerSpecs.map((f) => {
    const base = new THREE.Group();
    base.position.set(f.x, 0.022, f.z);
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.len * 0.48, 5, 8), veinMat);
    seg1.rotation.x = Math.PI / 2;
    seg1.position.z = f.len * 0.28;
    seg1.userData.veinMesh = true;
    seg1.userData.bloomMaterial = veinBloomMat;
    base.add(seg1);

    const mid = new THREE.Group();
    mid.position.set(0, 0, f.len * 0.56);
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.88, f.len * 0.42, 5, 8), veinMat);
    seg2.rotation.x = Math.PI / 2;
    seg2.position.z = f.len * 0.24;
    seg2.userData.veinMesh = true;
    seg2.userData.bloomMaterial = veinBloomMat;
    mid.add(seg2);
    base.add(mid);
    group.add(base);
    return { base, mid };
  });

  const thumbBase = new THREE.Group();
  thumbBase.position.set(-0.048, 0.02, 0.028);
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.046, 5, 8), veinMat);
  thumbMesh.rotation.set(Math.PI / 2, 0, 0.45);
  thumbMesh.position.set(-0.016, 0, 0.024);
  thumbMesh.userData.veinMesh = true;
  thumbMesh.userData.bloomMaterial = veinBloomMat;
  thumbBase.add(thumbMesh);
  group.add(thumbBase);

  applyOutlinesToCharacter(group, 0.0014);

  return {
    group,
    setClench(amount, trembleT = 0) {
      const c = clamp(amount, 0, 1);
      // Lift palm knuckles slightly as fingers curl underneath into a fist
      palm.position.y = lerp(0.019, 0.044, c);
      palm.rotation.x = lerp(0, 0.14, c);
      wristStub.position.y = lerp(0.036, 0.052, c);
      for (let i = 0; i < fingers.length; i++) {
        const delay = i * 0.06;
        const fc = clamp((c - delay) / (1 - delay), 0, 1);
        fingers[i].base.position.y = lerp(0.022, 0.046, fc);
        fingers[i].base.rotation.x = fc * 1.48;
        fingers[i].mid.rotation.x = fc * 1.38;
      }
      thumbBase.position.y = lerp(0.02, 0.036, c);
      thumbBase.rotation.y = -c * 0.72;
      thumbBase.rotation.x = c * 0.55;

      // Subtle trembling muscle shake once clenched
      if (c > 0.75) {
        const amp = (c - 0.75) * 0.0065;
        group.position.x = Math.sin(trembleT * 58) * amp;
        group.position.z = Math.cos(trembleT * 47) * amp;
      } else {
        group.position.x = 0;
        group.position.z = 0;
      }
    },
  };
}

/**
 * Procedural 2D Title Card ("THREE DAYS EARLIER...") rendered cleanly onto an offscreen canvas
 * for the Shot 20 Smash Cut to Pure Black at t = 39.2s.
 */
function createSmashCutTitleCard() {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 1920, 1080);

  // Subtle architectural cyan hairline above & below title
  ctx.fillStyle = 'rgba(0, 217, 255, 0.78)';
  ctx.fillRect(960 - 110, 472, 220, 2);
  ctx.fillRect(960 - 70, 616, 140, 2);

  // Main sleek anime title typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5f8ff';
  ctx.font = '600 66px "Outfit", "Plus Jakarta Sans", sans-serif';
  const text = 'THREE DAYS EARLIER...';
  const spaced = text.split('').join(' ');
  ctx.fillText(spaced, 960, 544);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.renderOrder = 9999;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.skipOutline = true;
  mesh.userData.isVfx = true;
  return mesh;
}

/**
 * Procedural combat VFX pack (shockwave rings, radial impact rim flash, dust puffs, cyan spark burst)
 */
function createCombatVfxPack(textures) {
  const group = new THREE.Group();
  group.name = 'Scene01_CombatVFX';

  // 1. Expanding Shockwave Ring (crisp thin anime air-ripple, non-blinding)
  const shockRingGeo = new THREE.RingGeometry(0.24, 0.285, 56);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0x6ceeff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRing.userData.skipOutline = true;
  shockRing.userData.isVfx = true;
  shockRing.visible = false;
  group.add(shockRing);

  const outerAirRingMat = new THREE.MeshBasicMaterial({
    color: 0xcff8ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerAirRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.385, 56), outerAirRingMat);
  outerAirRing.userData.skipOutline = true;
  outerAirRing.userData.isVfx = true;
  outerAirRing.visible = false;
  group.add(outerAirRing);

  // 2. Radial Anime Impact Star / Rim Flash (Shot 04 hit-stop & Shot 14 block)
  const starCanvas = document.createElement('canvas');
  starCanvas.width = 256;
  starCanvas.height = 256;
  const sCtx = starCanvas.getContext('2d');
  sCtx.translate(128, 128);
  const grad = sCtx.createRadialGradient(0, 0, 4, 0, 0, 118);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,244,200,0.9)');
  grad.addColorStop(0.65, 'rgba(0,217,255,0.35)');
  grad.addColorStop(1, 'rgba(0,217,255,0)');
  sCtx.fillStyle = grad;
  sCtx.beginPath();
  sCtx.arc(0, 0, 118, 0, Math.PI * 2);
  sCtx.fill();
  // Crisp anime 12-point impact spikes
  sCtx.fillStyle = 'rgba(255,255,255,0.95)';
  for (let i = 0; i < 12; i++) {
    sCtx.save();
    sCtx.rotate((i / 12) * Math.PI * 2);
    const len = i % 2 === 0 ? 116 : 74;
    sCtx.beginPath();
    sCtx.moveTo(-7, 0);
    sCtx.lineTo(0, -len);
    sCtx.lineTo(7, 0);
    sCtx.closePath();
    sCtx.fill();
    sCtx.restore();
  }
  const starTex = new THREE.CanvasTexture(starCanvas);
  starTex.colorSpace = THREE.SRGBColorSpace;
  const impactFlashMat = new THREE.SpriteMaterial({
    map: starTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const impactFlash = new THREE.Sprite(impactFlashMat);
  impactFlash.layers.enable(BLOOM_LAYER);
  impactFlash.userData.skipOutline = true;
  impactFlash.userData.isVfx = true;
  impactFlash.visible = false;
  group.add(impactFlash);

  // 3. Seeded Dust Puff Cloud (Shot 04 floor crash & Shot 15 mat slam)
  const dustCount = 34;
  const rng = createRng('scene01_dust_puffs');
  const dustDirs = [];
  const dustSprites = [];
  for (let i = 0; i < dustCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: textures.softParticle,
      color: 0xe6dcc8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.userData.skipOutline = true;
    sp.userData.isVfx = true;
    group.add(sp);
    dustSprites.push(sp);
    const a = randRange(rng, 0, Math.PI * 2);
    dustDirs.push({
      dx: Math.cos(a) * randRange(rng, 0.45, 1.55),
      dy: randRange(rng, 0.18, 0.95),
      dz: Math.sin(a) * randRange(rng, 0.45, 1.55),
      baseScale: randRange(rng, 0.32, 0.78),
    });
  }

  // 4. Electric Cyan Spark Burst (Shot 14 hard forearm block)
  const sparkCount = 26;
  const sparkRng = createRng('scene01_sparks');
  const sparkPositions = new Float32Array(sparkCount * 6);
  const sparkDirs = [];
  for (let i = 0; i < sparkCount; i++) {
    const theta = randRange(sparkRng, 0, Math.PI * 2);
    const phi = randRange(sparkRng, -0.7, 0.9);
    sparkDirs.push({
      vx: Math.cos(theta) * Math.cos(phi) * randRange(sparkRng, 1.2, 3.2),
      vy: Math.sin(phi) * randRange(sparkRng, 0.8, 2.4),
      vz: Math.sin(theta) * Math.cos(phi) * randRange(sparkRng, 1.2, 3.2),
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.LineBasicMaterial({
    color: BIO_CYAN_HEX,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkLines = new THREE.LineSegments(sparkGeo, sparkMat);
  sparkLines.layers.enable(BLOOM_LAYER);
  sparkLines.userData.skipOutline = true;
  sparkLines.userData.isVfx = true;
  sparkLines.visible = false;
  sparkLines.frustumCulled = false;
  group.add(sparkLines);

  return {
    group,
    reset() {
      shockRing.visible = false;
      outerAirRing.visible = false;
      impactFlash.visible = false;
      sparkLines.visible = false;
      for (const sp of dustSprites) sp.visible = false;
    },
    showShockwave(pos, rotEuler, progress, color = 0x7ef2ff, maxScale = 5.4) {
      const p = clamp(progress, 0, 1);
      if (p <= 0.001 || p >= 0.999) {
        shockRing.visible = false;
        outerAirRing.visible = false;
        return;
      }
      const ease = easeOutQuint(p);
      shockRing.visible = true;
      shockRing.position.copy(pos);
      shockRing.rotation.copy(rotEuler);
      shockRing.scale.setScalar(0.45 + ease * maxScale);
      shockRingMat.color.setHex(color);
      shockRingMat.opacity = (1 - p) * 0.95;

      outerAirRing.visible = true;
      outerAirRing.position.copy(pos);
      outerAirRing.rotation.copy(rotEuler);
      outerAirRing.scale.setScalar(0.75 + ease * (maxScale * 1.38));
      outerAirRingMat.opacity = (1 - p) * 0.62;
    },
    showImpactFlash(pos, scale, opacity, tint = 0xfff4d6) {
      if (opacity <= 0.01) {
        impactFlash.visible = false;
        return;
      }
      impactFlash.visible = true;
      impactFlash.position.copy(pos);
      impactFlash.scale.set(scale, scale, 1);
      impactFlashMat.color.setHex(tint);
      impactFlashMat.opacity = clamp(opacity, 0, 1);
    },
    showDustBurst(origin, progress, spread = 1.0, opacityScale = 0.72) {
      const p = clamp(progress, 0, 1);
      if (p <= 0.005 || p >= 0.995) {
        for (const sp of dustSprites) sp.visible = false;
        return;
      }
      const e = easeOutQuint(p);
      const alpha = Math.sin(p * Math.PI) * opacityScale;
      for (let i = 0; i < dustSprites.length; i++) {
        const sp = dustSprites[i];
        const d = dustDirs[i];
        sp.visible = true;
        sp.position.set(
          origin.x + d.dx * e * spread,
          Math.max(0.08, origin.y + d.dy * e * spread * 0.75),
          origin.z + d.dz * e * spread
        );
        const sc = d.baseScale * (0.45 + e * 1.45) * spread;
        sp.scale.set(sc, sc, 1);
        sp.material.opacity = alpha * (0.7 + 0.3 * (i % 3) / 2);
      }
    },
    showCyanSparks(origin, progress) {
      const p = clamp(progress, 0, 1);
      if (p <= 0.005 || p >= 0.99) {
        sparkLines.visible = false;
        return;
      }
      sparkLines.visible = true;
      sparkMat.opacity = (1 - p) * 0.98;
      const arr = sparkGeo.attributes.position.array;
      const head = easeOutQuint(p) * 0.52;
      const tail = Math.max(0, head - 0.16);
      for (let i = 0; i < sparkCount; i++) {
        const d = sparkDirs[i];
        const idx = i * 6;
        arr[idx] = origin.x + d.vx * tail;
        arr[idx + 1] = origin.y + d.vy * tail;
        arr[idx + 2] = origin.z + d.vz * tail;
        arr[idx + 3] = origin.x + d.vx * head;
        arr[idx + 4] = origin.y + d.vy * head;
        arr[idx + 5] = origin.z + d.vz * head;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    },
  };
}

export function createScene01(studioRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, studioRenderer.width / studioRenderer.height, 0.05, 120);
  studioRenderer.attachScene(scene, camera);

  const maxAniso = studioRenderer.renderer.capabilities.getMaxAnisotropy();
  const textures = getTextureLibrary(maxAniso);

  // 1. School Gymnasium (Late Afternoon High-Contrast Preset)
  const gym = createGymEnvironment(textures);
  scene.add(gym.group);

  // Enhance planar reflection intensity slightly for Scene 01 dramatic varnished maple floor
  gym.group.traverse((obj) => {
    if (obj.userData.isReflector && obj.material?.uniforms?.uReflectOpacity) {
      obj.material.uniforms.uReflectOpacity.value = 0.36;
    }
  });

  // Hero Padded Blue Gym Mat in combat lane for Shot 15 (compressible!)
  const heroMatBlue = createAnimeToonMaterial({
    color: 0x2659aa,
    map: textures.fabric,
    uvRepeat: [2, 2],
    shadowTint: SHADOW_INDIGO_S01,
    rimColor: 0x99ccff,
    rimIntensity: 0.35,
  });
  const heroMatGroup = new THREE.Group();
  heroMatGroup.position.set(3.25, 0, -0.45);
  heroMatGroup.rotation.y = -0.12;
  const heroMatMesh = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 2.25), heroMatBlue);
  heroMatMesh.position.y = 0.11;
  heroMatMesh.castShadow = true;
  heroMatMesh.receiveShadow = true;
  heroMatGroup.add(heroMatMesh);

  // White seam stripes on padded gym mat for clear compression read
  const matSeamMat = createAnimeToonMaterial({ color: 0xdbe6f6, shadowTint: SHADOW_INDIGO_S01 });
  for (const sx of [-0.72, 0.72]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.224, 2.255), matSeamMat);
    seam.position.set(sx, 0.11, 0);
    seam.userData.skipOutline = true;
    heroMatGroup.add(seam);
  }
  applyOutlinesToCharacter(heroMatGroup, 0.0022);
  scene.add(heroMatGroup);

  // Dramatic overhead halogen spot shaft centered on court for Shot 17 & Shot 19
  const spotShaftGeo = new THREE.CylinderGeometry(0.85, 2.35, 9.2, 24, 1, true);
  const spotShaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xfff1cc) },
      uOpacity: { value: 0.18 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float fres = pow(abs(dot(vN, vV)), 1.7);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
        float a = fres * fade * uOpacity * (0.9 + 0.1 * sin(vUv.x * 16.0 + uTime));
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const heroHalogenShaft = new THREE.Mesh(spotShaftGeo, spotShaftMat);
  heroHalogenShaft.position.set(0, 4.6, -0.35);
  heroHalogenShaft.userData.skipOutline = true;
  heroHalogenShaft.userData.isVfx = true;
  scene.add(heroHalogenShaft);

  // 2. Characters: Alex (no backpack, injured eyebrow cut), Ryan, 4 Bully Crew, 10 Instanced Students in tight ring
  const alex = createAlexRig(textures);
  alex.setBackpackVisible(false);
  // Subtle rumpled collar tilt for post-beating gym look
  scene.add(alex.root);

  const ryan = createRyanRig(textures);
  scene.add(ryan.root);

  const bullyCrew = createBullyCrew(textures);
  bullyCrew.forEach((b) => scene.add(b.root));

  // Tight ring of 10 instanced students framing the arena cleanly WITHOUT blocking front (+Z) camera lanes
  const ringAngles = [
    -3.02, -2.72, -2.40, -2.08, -1.76,
    -1.42, -1.08, -0.76, -0.44, -0.14,
  ];
  const ringPositions = ringAngles.map((ang, i) => {
    const r = 3.85 + (i % 2) * 0.45;
    const x = Math.cos(ang) * r;
    const z = -0.35 + Math.sin(ang) * r;
    return {
      x,
      y: 0,
      z,
      rotY: Math.atan2(-x, -0.35 - z),
    };
  });
  const studentRing = createStudentCrowd({
    count: 10,
    positions: ringPositions,
    seed: 'scene01_student_ring',
  });
  scene.add(studentRing.mesh);

  // Default ring stances for the 4 articulated bully crew members
  const crewRingPositions = [
    { x: -1.85, z: -2.45, rotY: 0.62 }, // Attacker 1 (back-left)
    { x: 1.95, z: -2.35, rotY: -0.68 }, // Attacker 2 (back-right)
    { x: -2.65, z: -0.85, rotY: 1.25 }, // Attacker 3 (flank-left)
    { x: 2.55, z: 1.25, rotY: -2.25 },  // Crew 4 (flank-right)
  ];

  // 3. Dedicated Shot 05 Hero Floor Hand + Combat VFX + Shot 20 Smash-Cut Title Card
  const heroFloorHand = createHeroFloorHand(alex.materials.veinSkinMat, alex.materials.veinBloomMat);
  scene.add(heroFloorHand.group);

  const vfx = createCombatVfxPack(textures);
  scene.add(vfx.group);

  const titleCard = createSmashCutTitleCard();
  camera.add(titleCard);
  scene.add(camera);

  const _headPos = new THREE.Vector3();
  const _headQuat = new THREE.Quaternion();
  const _headFwd = new THREE.Vector3();
  const _headUp = new THREE.Vector3();
  const _wristPos = new THREE.Vector3();
  const _ryanHead = new THREE.Vector3();

  // Scene 01 High-Contrast Late-Afternoon Gym Lighting Preset
  const scene01LightBase = {
    keyLightDir: new THREE.Vector3(0.32, 0.88, 0.34).normalize(),
    keyLightColor: 0xffeacc,
    hemiSkyColor: 0x7e9fd6,
    hemiGroundColor: 0x3b3556,
    shadowTint: SHADOW_INDIGO_S01,
    fogColor: 0x1e2744,
    fogNear: 16,
    fogFar: 46,
    useFog: true,
  };

  function placeCrewInRing(poseT, smoothT, { expression = 'smirk', comic = 'none', cheer = 0.08 } = {}) {
    for (let i = 0; i < bullyCrew.length; i++) {
      const b = bullyCrew[i];
      const base = crewRingPositions[i];
      b.root.visible = true;
      b.root.position.set(base.x, 0, base.z);
      b.root.rotation.set(0, base.rotY, 0);
      b.applyPose(POSES.ryanSmirkLoose, { smoothTime: smoothT + i * 0.4 });
      b.setFace({ expression, viseme: expression === 'shocked' ? 'O' : 'rest', comicOverlay: comic });
    }
    studentRing.mesh.visible = true;
    studentRing.update(smoothT, cheer);
  }

  function resetDynamicProps() {
    vfx.reset();
    heroFloorHand.group.visible = false;
    titleCard.visible = false;
    heroMatGroup.visible = true;
    heroMatGroup.scale.set(1, 1, 1);
    heroMatGroup.position.set(3.25, 0, -0.45);
    alex.root.visible = true;
    ryan.root.visible = true;
    alex.setBackpackVisible(false);
    alex.setEnergyLevel(0, 0);
    spotShaftMat.uniforms.uOpacity.value = 0.16;
    gym.group.visible = true;
  }

  /**
   * Pure deterministic timeline evaluator for Scene 01 (0.0s .. 40.0s)
   */
  function renderAtTime(rawT, { onTwos = true } = {}) {
    const t = clamp(rawT, 0, SCENE_01_META.duration);
    const info = getScene01ShotAtTime(t);
    const shot = info.shot;
    const u = info.localT;
    const poseT = quantizeOnTwos(t, onTwos, SCENE_01_META.fps);
    const poseU = clamp((poseT - info.start) / Math.max(info.end - info.start, 1e-6), 0, 1);

    resetDynamicProps();

    // Update gym dust motes & volumetric sun shafts smoothly at 24fps
    gym.setLightFlicker(1.0);
    gym.update(t);
    spotShaftMat.uniforms.uTime.value = t;
    scene.background = new THREE.Color(0x141b30);

    let accentPos = new THREE.Vector3(0, 1.35, 0);
    let accentIntensity = 0.0;
    let bloomIntensity = 1.25;
    let sobelStrength = 0.56;
    let dof = { enabled: false, focus: 2.0, focusRange: 0.7, maxblur: 6.5 };

    // =========================================================================
    // SHOT 01 (00:00–00:02) | Audit F024 @ 1.00s
    // ECU on Alex lying angled near reflective maple floor, red eyebrow trickle,
    // eyelids snap open, slow push-in FOV 32°, razor-shallow Bokeh DOF 0.55m
    // =========================================================================
    if (shot === 1) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.05 });

      // Alex lying propped low on his side/shoulder right above glossy maple floor so
      // his face sits upright-tilted near floor level with reflection + blurred ring behind him!
      alex.root.position.set(-0.22, 0.14, 0.15);
      alex.root.rotation.set(-0.36, 0.14, 1.18);
      alex.applyPose(
        {
          ...POSES.alexFloorLying,
          spine: [0.18, 0.08, -0.18],
          head: [0.22, -0.06, -0.78],
        },
        { smoothTime: t, autoBlink: false, idleBreath: true }
      );

      // Eyelids snap slowly open across 0.18..0.88s -> fully open by Frame 24 (t = 1.00s)
      const blink = 1.0 - smoothstep(0.18, 0.88, t);
      alex.setFace({
        expression: 'injured_eyebrow_cut',
        injuredCut: true,
        viseme: 'rest',
        blink,
        eyeCyanRing: 0,
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(0, t);

      // Ryan looming in blurred background behind Alex
      ryan.root.position.set(0.65, 0, -2.65);
      ryan.root.rotation.set(0, -0.22, 0);
      ryan.applyPose(POSES.ryanSmirkLoose, { smoothTime: t });
      ryan.setFace({ expression: 'smirk', viseme: 'rest', comicOverlay: 'none' });

      // Floor-level slow push-in camera looking horizontally across Alex's injured face
      alex.root.updateMatrixWorld(true);
      alex.joints.head.getWorldPosition(_headPos);

      const dist = lerp(0.62, 0.50, smoothstep(0, 1, u)); // ~0.56m at Frame 24 (u = 0.5)
      camera.fov = 32;
      camera.position.set(_headPos.x + 0.06, Math.max(0.18, _headPos.y - 0.02), _headPos.z + dist);
      camera.up.set(0, 1, 0);
      camera.lookAt(_headPos.x, _headPos.y - 0.01, _headPos.z);
      camera.updateProjectionMatrix();

      const focusDist = camera.position.distanceTo(_headPos);
      dof = { enabled: true, focus: focusDist, focusRange: 0.24, maxblur: 7.5 };
      sobelStrength = 0.42;
      bloomIntensity = 1.05;
    }

    // =========================================================================
    // SHOT 02 (00:02–00:04)
    // Wide orbiting shot (FOV 42°) sweeping 45° around ring of 10 students;
    // Ryan dead-center arms loose arrogant smirk; crisp silhouettes on waxed floor
    // =========================================================================
    else if (shot === 2) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.14 });

      alex.root.position.set(-0.65, 0.22, 0.15);
      alex.root.rotation.set(-1.35, 0.45, -0.35);
      alex.applyPose(POSES.alexFloorLying, { smoothTime: t });
      alex.setFace({ expression: 'injured_eyebrow_cut', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });

      ryan.root.position.set(0.55, 0, -0.35);
      ryan.root.rotation.set(0, -1.15, 0);
      ryan.applyPose(POSES.ryanSmirkLoose, { smoothTime: t });
      ryan.setFace({ expression: 'smirk', viseme: 'rest', comicOverlay: 'none' });

      const angle = lerp(-0.35, 0.44, easeInOutCubic(u)); // 45° sweep
      const rad = 6.25;
      camera.fov = 42;
      camera.position.set(Math.sin(angle) * rad, 2.05, -0.2 + Math.cos(angle) * rad);
      camera.lookAt(0.0, 1.08, -0.35);
      camera.updateProjectionMatrix();
      sobelStrength = 0.62;
    }

    // =========================================================================
    // SHOT 03 (00:04–00:06)
    // Medium two-shot (DOF 1.8m). Ryan snaps forward, grabs Alex's collar with
    // both hands yanking him upright; Alex exhausted; background blurred
    // =========================================================================
    else if (shot === 3) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.18 });

      const yank = easeSnappyAnime(clamp(poseU * 1.45, 0, 1));
      alex.root.position.set(-0.42, 0, -0.2);
      alex.root.rotation.set(lerp(-0.45, 0.0, yank), Math.PI * 0.48, 0);
      alex.applyPose(blendPoses(POSES.alexKneelRise, POSES.alexCollarHeld, yank), { smoothTime: t });
      alex.setFace({ expression: 'worried', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });

      ryan.root.position.set(lerp(0.68, 0.24, yank), 0, -0.2);
      ryan.root.rotation.set(0, -Math.PI * 0.48, 0);
      ryan.applyPose(blendPoses(POSES.ryanSmirkLoose, POSES.ryanCollarGrab, yank), { smoothTime: t });
      ryan.setFace({ expression: 'angry', viseme: 'rest', comicOverlay: 'none' });

      camera.fov = 36;
      camera.position.set(-0.08, 1.38, 1.72);
      camera.lookAt(-0.05, 1.32, -0.2);
      camera.updateProjectionMatrix();
      dof = { enabled: true, focus: 1.88, focusRange: 0.62, maxblur: 6.5 };
      sobelStrength = 0.48;
    }

    // =========================================================================
    // SHOT 04 (00:06–00:08) | Audit F168 @ 7.00s
    // Dynamic impact angle: Ryan 3-frame windup -> right cross -> 2-frame
    // HIT-STOP FREEZE at 6.96..7.043s (radial rim flash + camera shake) -> floor crash
    // =========================================================================
    else if (shot === 4) {
      placeCrewInRing(poseT, t, { expression: t > 7.0 ? 'shocked' : 'smirk', cheer: 0.28 });

      const hit = evalShot04HitStop(t);
      const actT = hit.time;
      const windup = smoothstep(6.08, 6.74, actT);
      const strike = easeOutQuint(clamp((actT - 6.78) / 0.18, 0, 1));
      const crash = smoothstep(6.98, 7.62, actT);

      // Ryan punches from right (+X) toward Alex (-X)
      const ryanPose =
        actT < 6.78
          ? blendPoses(POSES.ryanCollarGrab, POSES.ryanWindup, windup)
          : blendPoses(POSES.ryanWindup, POSES.ryanPunchImpact, strike);

      ryan.root.position.set(lerp(0.68, 0.34, strike), 0, -0.25);
      ryan.root.rotation.set(0, -Math.PI * 0.5, 0);
      ryan.applyPose(ryanPose, { smoothTime: actT });
      ryan.setFace({ expression: 'angry', viseme: strike > 0.5 ? 'A' : 'rest', comicOverlay: 'none' });

      // Alex takes direct impact at 6.96s (frozen on Frame 168!), then crashes to maple floor
      const impactSnap = smoothstep(6.90, 6.96, actT);
      alex.root.position.set(
        lerp(-0.34, -1.65, crash),
        lerp(0, 0.20, smoothstep(7.28, 7.62, actT)),
        -0.25
      );
      alex.root.rotation.set(
        lerp(0, -1.38, smoothstep(7.16, 7.62, actT)),
        Math.PI * 0.5,
        lerp(0, 0.22, impactSnap) * (1 - crash)
      );
      alex.applyPose(
        crash > 0.25
          ? blendPoses(POSES.alexHitRecoil, POSES.alexFloorLying, smoothstep(7.18, 7.65, actT))
          : blendPoses(POSES.alexCollarHeld, POSES.alexHitRecoil, impactSnap),
        { smoothTime: actT }
      );
      alex.setFace({
        expression: 'shocked',
        injuredCut: true,
        viseme: 'A',
        comicOverlay: hit.frozen ? '!' : 'none',
      });

      // Radial rim flash + punchy shock ring right at fist-to-jaw contact during hit-stop!
      const contactPos = new THREE.Vector3(-0.26, 1.50, -0.22);
      if (hit.frozen || (t >= 6.94 && t <= 7.22)) {
        const flashP = clamp((t - 6.94) / 0.28, 0, 1);
        vfx.showImpactFlash(contactPos, lerp(0.88, 0.42, flashP), hit.frozen ? 0.92 : (1 - flashP) * 0.72, 0xffe4ae);
        vfx.showShockwave(contactPos, new THREE.Euler(0.12, Math.PI * 0.36, 0), flashP, 0xffdca8, 1.65);
      }

      // Dust puff when Alex hits the glossy floor (7.40..7.95s)
      if (t >= 7.38) {
        vfx.showDustBurst(new THREE.Vector3(-1.55, 0.12, -0.25), (t - 7.38) / 0.62, 1.15, 0.68);
      }

      // Flicker halogen slightly on hit-stop impact + decaying camera shake
      gym.setLightFlicker(hit.frozen ? 1.28 : 1.0);
      const shake = computeImpactCameraShake(t, 6.96, 0.11, 6.5, 404);
      camera.fov = 38;
      camera.position.set(-0.06 + shake.x, 1.02 + shake.y, 3.15);
      camera.lookAt(lerp(-0.02, -0.65, crash * 0.5), 1.14, -0.25);
      camera.rotation.z += shake.roll + (hit.frozen ? -0.04 : 0);
      camera.updateProjectionMatrix();

      accentPos.copy(contactPos);
      accentIntensity = hit.frozen ? 0.85 : 0.12;
      bloomIntensity = hit.frozen ? 1.55 : 1.15;
      sobelStrength = 0.58;
    }

    // =========================================================================
    // SHOT 05 (00:08–00:10)
    // Ultra-low floor-level close-up (DOF 0.6m). Alex's hand flat on glossy
    // maple floor with reflection underneath; fingers clench "on 2s" into trembling fist
    // =========================================================================
    else if (shot === 5) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.06 });

      // Position Alex crouched off-left and showcase our articulated 5-finger hero hand on the maple floor
      alex.root.visible = false;
      heroFloorHand.group.visible = true;
      heroFloorHand.group.position.set(0, 0.01, 0);
      heroFloorHand.group.rotation.set(0, 0.25, 0);

      const clenchOn2s = easeSnappyAnime(clamp((poseU - 0.15) / 0.55, 0, 1));
      heroFloorHand.setClench(clenchOn2s, t);

      ryan.root.position.set(0.85, 0, -2.6);
      ryan.root.rotation.set(0, -0.3, 0);
      ryan.applyPose(POSES.ryanSmirkLoose, { smoothTime: t });

      camera.fov = 30;
      camera.position.set(0.18, 0.14, 0.58);
      camera.lookAt(0.0, 0.04, 0.02);
      camera.updateProjectionMatrix();

      dof = { enabled: true, focus: 0.58, focusRange: 0.24, maxblur: 7.2 };
      sobelStrength = 0.44;
    }

    // =========================================================================
    // SHOT 06 (00:10–00:12)
    // Low hero angle pushing subtly upward as Alex rises steadily off the floor.
    // Face rig transitions cleanly from exhausted fear to sharp determination.
    // =========================================================================
    else if (shot === 6) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.06 });

      const rise = smoothstep(0.05, 0.92, poseU);
      alex.root.position.set(0, 0, -0.25);
      alex.root.rotation.set(0, 0.12, 0);
      alex.applyPose(blendPoses(POSES.alexKneelRise, POSES.alexPlantedCalm, rise), { smoothTime: t });
      alex.setFace({
        expression: u < 0.48 ? 'worried' : 'determined',
        injuredCut: true,
        viseme: 'rest',
        comicOverlay: 'none',
      });

      ryan.root.position.set(1.65, 0, -1.85);
      ryan.root.rotation.set(0, -0.65, 0);
      ryan.applyPose(POSES.ryanSmirkLoose, { smoothTime: t });
      ryan.setFace({ expression: 'smirk', viseme: 'rest', comicOverlay: 'none' });

      camera.fov = 36;
      camera.position.set(0.28, lerp(0.55, 1.05, u), lerp(2.55, 2.25, u));
      camera.lookAt(0, lerp(0.85, 1.38, u), -0.25);
      camera.updateProjectionMatrix();
      sobelStrength = 0.54;
    }

    // =========================================================================
    // SHOT 07 (00:12–00:14)
    // EXTREME CLOSE-UP on Alex's brown eyes (DOF 0.4m). Faint electric-cyan ring
    // (#00d9ff) ignites inside his pupils with soft selective bloom.
    // =========================================================================
    else if (shot === 7) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.04 });

      alex.root.position.set(0, 0, -0.25);
      alex.root.rotation.set(0, 0.02, 0);
      alex.applyPose(POSES.alexPlantedCalm, { smoothTime: t, autoBlink: false });

      const ringIgnite = smoothstep(0.18, 0.92, u);
      alex.setFace({
        expression: 'determined',
        injuredCut: true,
        eyeCyanRing: ringIgnite,
        viseme: 'rest',
        blink: 0,
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(ringIgnite * 0.14, t);

      ryan.root.visible = false;

      alex.root.updateMatrixWorld(true);
      alex.getHeadWorldPosition(_headPos);

      camera.fov = 24;
      camera.position.set(_headPos.x, _headPos.y + 0.015, _headPos.z + lerp(0.56, 0.42, u));
      camera.lookAt(_headPos.x, _headPos.y + 0.01, _headPos.z);
      camera.updateProjectionMatrix();

      const focusDist = camera.position.distanceTo(_headPos);
      dof = { enabled: true, focus: focusDist, focusRange: 0.18, maxblur: 7.5 };
      accentPos.set(_headPos.x, _headPos.y, _headPos.z + 0.25);
      accentIntensity = ringIgnite * 0.45;
      bloomIntensity = 1.35 + ringIgnite * 0.45;
      sobelStrength = 0.36;
    }

    // =========================================================================
    // SHOT 08 (00:14–00:16)
    // Medium action shot: Ryan laughs (open-mouth laugh viseme), steps in,
    // launches full-force right punch at Alex; Alex stands planted, unflinching.
    // =========================================================================
    else if (shot === 8) {
      placeCrewInRing(poseT, t, { expression: 'smirk', cheer: 0.2 });

      alex.root.position.set(-0.78, 0, -0.2);
      alex.root.rotation.set(0, Math.PI * 0.5, 0);
      alex.applyPose(POSES.alexPlantedCalm, { smoothTime: t });
      alex.setFace({
        expression: 'determined',
        injuredCut: true,
        eyeCyanRing: 0.65,
        viseme: 'rest',
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(0.18, t);

      const stepIn = smoothstep(0.45, 0.96, poseU);
      const ryanPose =
        poseU < 0.52
          ? blendPoses(POSES.ryanSmirkLoose, POSES.ryanWindup, smoothstep(0.32, 0.58, poseU))
          : blendPoses(POSES.ryanWindup, POSES.ryanPunchImpact, smoothstep(0.58, 0.98, poseU));

      ryan.root.position.set(lerp(1.42, 0.48, stepIn), 0, -0.2);
      ryan.root.rotation.set(0, -Math.PI * 0.5, 0);
      ryan.applyPose(ryanPose, { smoothTime: t });
      ryan.setFace({
        expression: poseU < 0.55 ? 'smirk' : 'angry',
        viseme: getRyanScene01Viseme(t),
        comicOverlay: 'none',
      });

      camera.fov = 38;
      camera.position.set(0.1, 1.38, 3.15);
      camera.lookAt(0.05, 1.28, -0.2);
      camera.updateProjectionMatrix();
      sobelStrength = 0.54;
    }

    // =========================================================================
    // SHOT 09 (00:16–00:18) | Audit F408 @ 17.00s
    // SLOW-MOTION HERO SHOT (0.25x time dilation), tight profile (DOF 1.1m).
    // Alex's open palm snaps up and catches Ryan's fist dead-center — shockwave
    // ring ripples outward through floating gym dust! Crowd shifts to shocked.
    // =========================================================================
    else if (shot === 9) {
      const slowT = evalShot09SlowMo(t);
      const catchProg = smoothstep(16.02, 16.42, slowT);
      const shockProg = clamp((t - 16.46) / 1.45, 0, 1);

      placeCrewInRing(poseT, slowT, {
        expression: t > 16.52 ? 'shocked' : 'smirk',
        comic: t > 16.65 ? '!' : 'none',
        cheer: 0.02,
      });

      // Tight heroic profile showdown centered cleanly at x = 0 (aligned palm-to-fist contact)
      alex.root.position.set(-0.56, 0, -0.2);
      alex.root.rotation.set(0, Math.PI * 0.5, 0);
      alex.applyPose(
        blendPoses(
          POSES.alexPlantedCalm,
          {
            ...POSES.alexFistCatch,
            rightShoulder: [-1.58, -0.06, -0.05],
          },
          easeOutBack(catchProg, 1.05)
        ),
        { smoothTime: slowT }
      );
      alex.setFace({
        expression: 'determined',
        injuredCut: true,
        eyeCyanRing: 0.95,
        viseme: 'rest',
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(lerp(0.22, 0.42, shockProg), t);

      ryan.root.position.set(lerp(0.72, 0.56, catchProg), 0, -0.2);
      ryan.root.rotation.set(0, -Math.PI * 0.5, 0);
      ryan.applyPose(
        {
          ...POSES.ryanPunchImpact,
          rightShoulder: [-1.52, 0.10, -0.08],
        },
        { smoothTime: slowT }
      );
      ryan.setFace({
        expression: t > 16.55 ? 'shocked' : 'angry',
        viseme: t > 16.55 ? 'O' : 'A',
        comicOverlay: t > 16.72 ? '!' : 'none',
      });

      // Crisp shockwave ring rippling outward perpendicular to punch without overblowing Alex's face!
      const catchPoint = new THREE.Vector3(-0.02, 1.38, -0.2);
      vfx.showShockwave(catchPoint, new THREE.Euler(0, Math.PI * 0.32, 0), shockProg, BIO_CYAN_HEX, 3.6);
      vfx.showImpactFlash(
        catchPoint,
        lerp(0.46, 0.20, shockProg),
        Math.max(0, (1 - shockProg * 1.55) * 0.65),
        0x8ef2ff
      );
      vfx.showCyanSparks(catchPoint, shockProg * 0.92);

      // Tight profile camera locked cleanly to caught fist (DOF ~1.35m)
      const camDrift = (t - 16.0) * 0.06;
      camera.fov = 38;
      camera.position.set(0.0 + camDrift, 1.40, 1.42 - camDrift * 0.2);
      camera.lookAt(0.0, 1.36, -0.2);
      camera.updateProjectionMatrix();

      const focusDist = camera.position.distanceTo(catchPoint);
      dof = { enabled: true, focus: focusDist, focusRange: 0.62, maxblur: 6.5 };
      accentPos.copy(catchPoint);
      accentIntensity = 0.55;
      bloomIntensity = 1.12;
      sobelStrength = 0.48;
    }

    // =========================================================================
    // SHOT 10 (00:18–00:20)
    // EXTREME CLOSE-UP on Ryan's face (DOF 0.5m). Smirk vanishes instantly into
    // wide-eyed shock + 2D anime sweat drop sliding down temple.
    // =========================================================================
    else if (shot === 10) {
      placeCrewInRing(poseT, t, { expression: 'shocked', cheer: 0.0 });

      ryan.root.position.set(0.58, 0, -0.2);
      ryan.root.rotation.set(0, -Math.PI * 0.42, 0);
      ryan.applyPose(POSES.ryanPunchImpact, { smoothTime: t, autoBlink: false });
      ryan.setFace({
        expression: u < 0.14 ? 'smirk' : 'shocked',
        viseme: u < 0.14 ? 'rest' : 'O',
        sweatSlide: smoothstep(0.22, 0.95, u),
        comicOverlay: u > 0.25 ? 'sweat' : 'none',
      });

      alex.root.visible = false;

      ryan.root.updateMatrixWorld(true);
      ryan.getHeadWorldPosition(_ryanHead);
      ryan.joints.head.getWorldQuaternion(_headQuat);
      _headFwd.set(0, 0, 1).applyQuaternion(_headQuat).normalize();

      const dist = lerp(0.58, 0.48, u);
      camera.fov = 30;
      camera.position.set(
        _ryanHead.x + _headFwd.x * dist,
        _ryanHead.y + 0.02,
        _ryanHead.z + _headFwd.z * dist
      );
      camera.lookAt(_ryanHead.x, _ryanHead.y, _ryanHead.z);
      camera.updateProjectionMatrix();

      dof = { enabled: true, focus: dist, focusRange: 0.22, maxblur: 7.2 };
      sobelStrength = 0.40;
    }

    // =========================================================================
    // SHOT 11 (00:20–00:22)
    // Medium tight on locked hands. Ryan strains backward with trembling muscle
    // shake while Alex's arm stays statue-still like steel.
    // =========================================================================
    else if (shot === 11) {
      placeCrewInRing(poseT, t, { expression: 'shocked', cheer: 0.0 });

      alex.root.position.set(-0.62, 0, -0.2);
      alex.root.rotation.set(0, Math.PI * 0.5, 0);
      alex.applyPose(POSES.alexFistCatch, { smoothTime: t, idleBreath: false });
      alex.setFace({ expression: 'determined', injuredCut: true, eyeCyanRing: 0.95, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.42, t);

      // Ryan strains backward with high-frequency deterministic muscle tremble
      const pull = smoothstep(0.1, 0.9, u);
      const tremble = Math.sin(t * 46) * 0.014 * pull;
      ryan.root.position.set(0.58 + pull * 0.06 + tremble, 0, -0.2 + Math.cos(t * 39) * 0.008 * pull);
      ryan.root.rotation.set(0, -Math.PI * 0.5, 0);
      ryan.applyPose(blendPoses(POSES.ryanPunchImpact, POSES.ryanStrainPull, pull), { smoothTime: t });
      ryan.setFace({ expression: 'angry', viseme: 'rest', sweatSlide: 0.8, comicOverlay: 'sweat' });

      camera.fov = 34;
      camera.position.set(0.02, 1.36, 1.55);
      camera.lookAt(0.02, 1.35, -0.2);
      camera.updateProjectionMatrix();

      dof = { enabled: true, focus: 1.75, focusRange: 0.52, maxblur: 6.2 };
      accentPos.set(-0.08, 1.38, -0.2);
      accentIntensity = 0.55;
      sobelStrength = 0.48;
    }

    // =========================================================================
    // SHOT 12 (00:22–00:24)
    // Fast 120° camera orbit around Alex's clenched wrist and forearm;
    // luminous cyan-blue vein shader pulses visibly (uEnergyLevel: 0.2 -> 0.75)
    // =========================================================================
    else if (shot === 12) {
      placeCrewInRing(poseT, t, { expression: 'shocked', cheer: 0.0 });

      const energy = lerp(0.2, 0.75, smoothstep(0.05, 0.95, u));
      alex.root.position.set(-0.62, 0, -0.2);
      alex.root.rotation.set(0, Math.PI * 0.5, 0);
      alex.applyPose(POSES.alexFistCatch, { smoothTime: t, idleBreath: false });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(energy, t);

      ryan.root.position.set(0.62, 0, -0.2);
      ryan.root.rotation.set(0, -Math.PI * 0.5, 0);
      ryan.applyPose(POSES.ryanStrainPull, { smoothTime: t });
      ryan.setFace({ expression: 'terrified', viseme: 'O', comicOverlay: 'none' });

      alex.root.updateMatrixWorld(true);
      alex.joints.rightWrist.getWorldPosition(_wristPos);

      // 120° fast orbit (-60° -> +60°) around Alex's glowing cyan wrist & forearm
      const orbitA = lerp(-Math.PI / 3, Math.PI / 3, easeInOutCubic(u));
      const rad = 0.78;
      camera.fov = 34;
      camera.position.set(
        _wristPos.x + Math.sin(orbitA) * rad,
        _wristPos.y + 0.08,
        _wristPos.z + Math.cos(orbitA) * rad
      );
      camera.lookAt(_wristPos.x - 0.1, _wristPos.y, _wristPos.z);
      camera.updateProjectionMatrix();

      dof = { enabled: true, focus: rad, focusRange: 0.35, maxblur: 6.5 };
      accentPos.copy(_wristPos);
      accentIntensity = energy * 1.15;
      bloomIntensity = 1.45;
      sobelStrength = 0.44;
    }

    // =========================================================================
    // SHOT 13 (00:24–00:26)
    // Fast tracking wide shot (FOV 48°). 3 of Ryan's bully crew break from the
    // circle and sprint toward Alex simultaneously.
    // =========================================================================
    else if (shot === 13) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.25);

      // Ryan pulled back slightly clutching his wrist in shock
      ryan.root.position.set(1.45, 0, 0.65);
      ryan.root.rotation.set(0, -1.95, 0);
      ryan.applyPose(POSES.ryanStumbleBack, { smoothTime: t });
      ryan.setFace({ expression: 'shocked', viseme: 'O', comicOverlay: 'none' });

      // Alex planted center-court glowing cyan
      alex.root.position.set(-0.25, 0, -0.2);
      alex.root.rotation.set(0, 0.18, 0);
      alex.applyPose(POSES.alexPlantedCalm, { smoothTime: t });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.75, t);

      // 3 Bully Crew members sprint in from ring toward Alex simultaneously!
      const sprint = easeInOutCubic(u);
      const starts = [
        [-2.2, -3.4],
        [1.9, -3.2],
        [-3.4, -0.6],
      ];
      const targets = [
        [-0.95, -1.1],
        [0.75, -1.0],
        [-1.35, -0.35],
      ];
      for (let i = 0; i < 3; i++) {
        const b = bullyCrew[i];
        b.root.visible = true;
        const bx = lerp(starts[i][0], targets[i][0], sprint);
        const bz = lerp(starts[i][1], targets[i][1], sprint);
        b.root.position.set(bx, 0, bz);
        b.root.rotation.set(0, Math.atan2(-0.25 - bx, -0.2 - bz), 0);
        b.applyPose(makeWalkPose(t * 11.5 + i * 2.1, 1.35), { smoothTime: t });
        b.setFace({ expression: 'angry', viseme: 'A', comicOverlay: 'none' });
      }
      // 4th crew stays on ring edge
      bullyCrew[3].root.visible = true;
      bullyCrew[3].root.position.set(2.85, 0, 1.4);
      bullyCrew[3].root.rotation.set(0, -2.1, 0);
      bullyCrew[3].applyPose(POSES.ryanSmirkLoose, { smoothTime: t });

      camera.fov = 48;
      camera.position.set(lerp(-1.2, 0.45, u), 1.75, lerp(4.8, 3.65, u));
      camera.lookAt(-0.15, 1.15, -0.75);
      camera.updateProjectionMatrix();

      accentPos.set(-0.25, 1.3, -0.2);
      accentIntensity = 0.72;
      sobelStrength = 0.60;
    }

    // =========================================================================
    // SHOT 14 (00:26–00:28)
    // Snappy anime combat ("on 2s" snaps, smooth 24fps whip-pan camera).
    // Alex ducks Attacker 1's wild swing and snaps forearm up to hard-block
    // Attacker 2's strike (blue spark burst + 2-frame hit-stop at 27.08s).
    // =========================================================================
    else if (shot === 14) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.3);

      const hit = evalShot14HitStop(t);
      const actT = hit.time;
      const actPoseT = quantizeOnTwos(actT, onTwos, SCENE_01_META.fps);
      const duckP = smoothstep(26.05, 26.55, actPoseT);
      const blockP = smoothstep(26.72, 27.08, actPoseT);

      alex.root.position.set(-0.2, 0, -0.25);
      alex.root.rotation.set(0, lerp(-0.55, 0.75, blockP), 0);
      alex.applyPose(blendPoses(POSES.alexPlantedCalm, POSES.alexDuckBlock, Math.max(duckP, blockP)), {
        smoothTime: actT,
      });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.82, actT);

      // Attacker 1 swings wide over Alex's ducking head
      bullyCrew[0].root.visible = true;
      bullyCrew[0].root.position.set(-0.98, 0, -0.45);
      bullyCrew[0].root.rotation.set(0, 1.35, 0);
      bullyCrew[0].applyPose(blendPoses(POSES.ryanWindup, POSES.attackerSwing, smoothstep(26.1, 26.62, actPoseT)), {
        smoothTime: actT,
      });
      bullyCrew[0].setFace({ expression: 'angry', viseme: 'A', comicOverlay: 'none' });

      // Attacker 2 strikes from right into Alex's hard cyan forearm block!
      bullyCrew[1].root.visible = true;
      bullyCrew[1].root.position.set(0.68, 0, -0.35);
      bullyCrew[1].root.rotation.set(0, -1.45, 0);
      bullyCrew[1].applyPose(blendPoses(POSES.ryanWindup, POSES.ryanPunchImpact, blockP), { smoothTime: actT });
      bullyCrew[1].setFace({ expression: t > 27.08 ? 'shocked' : 'angry', viseme: 'A', comicOverlay: hit.frozen ? '!' : 'none' });

      // Attacker 3 circling behind
      bullyCrew[2].root.visible = true;
      bullyCrew[2].root.position.set(-1.35, 0, -1.65);
      bullyCrew[2].root.rotation.set(0, 0.55, 0);
      bullyCrew[2].applyPose(makeWalkPose(actT * 10, 1.1), { smoothTime: actT });

      bullyCrew[3].root.visible = false;
      ryan.root.position.set(2.4, 0, 1.4);
      ryan.root.rotation.set(0, -2.1, 0);
      ryan.applyPose(POSES.ryanStumbleBack, { smoothTime: actT });

      // Blue spark burst + impact star on block hit-stop (27.08s)
      const blockPoint = new THREE.Vector3(0.18, 1.18, -0.28);
      if (t >= 27.06) {
        const sp = clamp((t - 27.06) / 0.55, 0, 1);
        vfx.showCyanSparks(blockPoint, sp);
        vfx.showImpactFlash(blockPoint, lerp(0.95, 0.3, sp), hit.frozen ? 0.98 : (1 - sp) * 0.72, BIO_CYAN_HEX);
      }

      // Smooth 24fps whip-pan camera tracking from Attacker 1 -> Attacker 2 block
      const whip = easeInOutCubic(smoothstep(26.45, 27.05, t));
      const shake = computeImpactCameraShake(t, 27.08, 0.085, 7.5, 1414);
      camera.fov = 40;
      camera.position.set(lerp(-0.95, 0.65, whip) + shake.x, 1.25 + shake.y, 2.55);
      camera.lookAt(lerp(-0.45, 0.15, whip), 1.15, -0.35);
      camera.rotation.z += shake.roll;
      camera.updateProjectionMatrix();

      accentPos.copy(blockPoint);
      accentIntensity = hit.frozen ? 1.1 : 0.75;
      bloomIntensity = hit.frozen ? 1.65 : 1.35;
      sobelStrength = 0.56;
    }

    // =========================================================================
    // SHOT 15 (00:28–00:30) | Audit F680 @ 28.333s
    // Low impact angle: Alex plants stance and shoves Attacker 1 straight backward —
    // attacker flies across glossy wood and slams into the blue padded gym mats
    // (mat compression + dust cloud + heavy thud)!
    // =========================================================================
    else if (shot === 15) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.15);

      const shoveP = easeOutQuint(clamp((t - 28.0) / 0.16, 0, 1));
      const flyP = clamp((t - 28.06) / 0.25, 0, 1); // arrives at blue mat right at t = 28.31s (Frame 680 = 28.333s!)
      const slamP = clamp((t - 28.30) / 0.58, 0, 1);

      // Alex planted solidly on left-foreground in powerful palm-shove follow-through
      alex.root.position.set(-0.55, 0, -0.38);
      alex.root.rotation.set(0, Math.PI * 0.48, 0);
      alex.applyPose(blendPoses(POSES.alexPlantedCalm, POSES.alexShoveFollow, shoveP), { smoothTime: t });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.84, t);

      // Attacker 1 rockets across glossy wood and slams into hero blue padded gym mat at (3.05, 0.24, -0.45)!
      const a1x = lerp(0.18, 2.95, easeOutQuint(flyP)) + slamP * 0.35;
      const arcY = Math.sin(flyP * Math.PI) * 0.92;
      const landedY = 0.24;
      const a1y = flyP < 1 ? lerp(0.05, landedY, flyP) + arcY : landedY - Math.sin(Math.min(1, slamP * 2.5) * Math.PI) * 0.08;
      bullyCrew[0].root.visible = true;
      bullyCrew[0].root.position.set(a1x, a1y, -0.45);
      bullyCrew[0].root.rotation.set(0, -Math.PI * 0.5, lerp(0, -1.32, easeOutQuint(flyP)));
      bullyCrew[0].applyPose(POSES.attackerFlyBack, { smoothTime: t });
      bullyCrew[0].setFace({ expression: 'terrified', viseme: 'A', comicOverlay: '!' });

      // Compress blue padded gym mat visibly on impact (peak squash right around Frame 680 = 28.333s!)
      const squash = Math.sin(clamp((t - 28.29) / 0.38, 0, 1) * Math.PI);
      heroMatGroup.scale.set(1 + squash * 0.07, 1 - squash * 0.42, 1 + squash * 0.06);

      // Burst dust cloud + subtle rim pop around the compressed blue gym mat!
      const matImpactOrigin = new THREE.Vector3(3.05, 0.24, -0.45);
      if (t >= 28.28) {
        vfx.showDustBurst(matImpactOrigin, (t - 28.28) / 1.15, 1.95, 0.78);
        vfx.showShockwave(
          new THREE.Vector3(3.05, 0.22, -0.45),
          new THREE.Euler(-Math.PI / 2, 0, 0),
          clamp((t - 28.28) / 0.42, 0, 1),
          0xf2e4c8,
          2.6
        );
      }

      // Attacker 2 reeling off back-center; Attacker 3 preparing behind Alex; Ryan stunned back-right
      bullyCrew[1].root.visible = true;
      bullyCrew[1].root.position.set(0.85, 0, -2.15);
      bullyCrew[1].root.rotation.set(0, -0.25, 0);
      bullyCrew[1].applyPose(POSES.ryanStumbleBack, { smoothTime: t });
      bullyCrew[1].setFace({ expression: 'shocked', viseme: 'O', comicOverlay: 'none' });

      bullyCrew[2].root.visible = true;
      bullyCrew[2].root.position.set(-2.25, 0, -1.65);
      bullyCrew[2].root.rotation.set(0, 1.05, 0);
      bullyCrew[2].applyPose(POSES.ryanWindup, { smoothTime: t });

      bullyCrew[3].root.visible = false;
      ryan.root.visible = false;

      // Low dynamic impact angle framing Alex on left + polished wood reflection + Attacker 1 slamming blue mat on right
      const shake = computeImpactCameraShake(t, 28.30, 0.12, 6.2, 1515);
      camera.fov = 42;
      camera.position.set(1.15 + shake.x, 0.64 + shake.y, 4.18);
      camera.lookAt(1.38, 0.86, -0.45);
      camera.rotation.z += shake.roll;
      camera.updateProjectionMatrix();

      accentPos.set(-0.25, 1.25, -0.35);
      accentIntensity = 0.78;
      bloomIntensity = 1.38;
      sobelStrength = 0.58;
    }

    // =========================================================================
    // SHOT 16 (00:30–00:32)
    // Dynamic over-the-shoulder spin: Attacker 3 lunges to bear-hug Alex from
    // behind; Alex pivots cleanly on his heel and effortlessly tosses him tumbling
    // clear across the court.
    // =========================================================================
    else if (shot === 16) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.1);

      const lunge = smoothstep(0.0, 0.34, u);
      const toss = easeOutQuint(clamp((u - 0.36) / 0.52, 0, 1));

      alex.root.position.set(-0.35, 0, -0.35);
      alex.root.rotation.set(0, lerp(Math.PI * 0.45, Math.PI * 1.35, smoothstep(0.28, 0.62, u)), 0);
      alex.applyPose(blendPoses(POSES.alexPlantedCalm, POSES.alexPivotToss, smoothstep(0.26, 0.58, u)), {
        smoothTime: t,
      });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.84, t);

      // Attacker 3 lunges from behind (-X) then gets tossed arcing across +X court
      const a3x = toss <= 0.01 ? lerp(-1.85, -0.82, lunge) : lerp(-0.82, 2.65, toss);
      const a3y = toss <= 0.01 ? 0 : Math.sin(toss * Math.PI) * 1.28 + 0.16 * toss;
      bullyCrew[2].root.visible = true;
      bullyCrew[2].root.position.set(a3x, a3y, -0.35 + toss * 0.35);
      bullyCrew[2].root.rotation.set(toss * Math.PI * 1.6, Math.PI * 0.5, toss * 1.4);
      bullyCrew[2].applyPose(toss > 0.1 ? POSES.attackerFlyBack : POSES.ryanCollarGrab, { smoothTime: t });
      bullyCrew[2].setFace({ expression: toss > 0.1 ? 'terrified' : 'angry', viseme: 'A', comicOverlay: toss > 0.15 ? '!' : 'none' });

      // Attacker 1 remains sprawled on blue mat in background
      bullyCrew[0].root.visible = true;
      bullyCrew[0].root.position.set(3.25, 0.24, -0.45);
      bullyCrew[0].root.rotation.set(0, -Math.PI * 0.5, -1.42);
      bullyCrew[0].applyPose(POSES.attackerFlyBack, { smoothTime: t });

      bullyCrew[1].root.visible = false;
      bullyCrew[3].root.visible = false;
      ryan.root.visible = false;

      // Dynamic over-the-shoulder spin camera
      const camAng = lerp(-0.55, 0.45, easeInOutCubic(u));
      camera.fov = 44;
      camera.position.set(-0.35 + Math.sin(camAng) * 2.45, 1.48, -0.35 + Math.cos(camAng) * 2.45);
      camera.lookAt(lerp(-0.45, 1.25, toss), 1.22, -0.3);
      camera.updateProjectionMatrix();

      accentPos.set(-0.35, 1.35, -0.35);
      accentIntensity = 0.78;
      sobelStrength = 0.56;
    }

    // =========================================================================
    // SHOT 17 (00:32–00:34)
    // Tracking backward from Ryan's POV (DOF 2.2m). Ryan stumbles backward in
    // terror as Alex walks steadily forward into bright overhead light shaft,
    // long dark shadow stretching behind him.
    // =========================================================================
    else if (shot === 17) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.04);
      bullyCrew.forEach((b) => { b.root.visible = false; });

      // Alex walks steadily forward (+Z) right into the glowing overhead halogen light shaft
      const walkZ = lerp(-2.35, -0.35, u);
      alex.root.position.set(0, 0, walkZ);
      alex.root.rotation.set(0, 0, 0);
      alex.applyPose(makeWalkPose(t * 4.4, 0.85), { smoothTime: t });
      alex.setFace({ expression: 'glowing_eyes', injuredCut: true, viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.82, t);
      spotShaftMat.uniforms.uOpacity.value = 0.28;

      // Ryan visible slightly off-foreground/edge stumbling back, camera tracking backward from Ryan's POV
      ryan.root.visible = false;
      const stumbleBob = Math.abs(Math.sin(t * 5.2)) * 0.07;
      const stumbleRoll = Math.sin(t * 5.2) * 0.032;
      const camZ = lerp(0.25, 1.85, u);
      camera.fov = 38;
      camera.position.set(Math.sin(t * 2.6) * 0.08, 1.24 + stumbleBob, camZ);
      camera.lookAt(0, 1.36, walkZ);
      camera.rotation.z += stumbleRoll;
      camera.updateProjectionMatrix();

      const focusDist = Math.abs(camZ - walkZ);
      dof = { enabled: true, focus: focusDist, focusRange: 0.72, maxblur: 6.0 };
      accentPos.set(0, 1.4, walkZ + 0.35);
      accentIntensity = 0.82;
      bloomIntensity = 1.42;
      sobelStrength = 0.50;
    }

    // =========================================================================
    // SHOT 18 (00:34–00:36)
    // Medium close-up on Alex pausing and glancing down at his own hands —
    // glowing cyan veins pulse across knuckles (uEnergyLevel: 0.8).
    // =========================================================================
    else if (shot === 18) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.02);
      bullyCrew.forEach((b) => { b.root.visible = false; });
      ryan.root.visible = false;

      alex.root.position.set(0, 0, -0.35);
      alex.root.rotation.set(0, 0.16, 0);
      alex.applyPose(POSES.alexLookAtHands, { smoothTime: t });
      alex.setFace({
        expression: 'glowing_eyes',
        injuredCut: true,
        viseme: 'rest',
        gazeY: 0.55,
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(0.80, t);

      camera.fov = 32;
      camera.position.set(0.32, 1.34, 1.05 - u * 0.1);
      camera.lookAt(0.02, 1.26, -0.25);
      camera.updateProjectionMatrix();

      dof = { enabled: true, focus: 1.32, focusRange: 0.45, maxblur: 6.5 };
      accentPos.set(0.0, 1.22, -0.05);
      accentIntensity = 0.92;
      bloomIntensity = 1.45;
      sobelStrength = 0.44;
    }

    // =========================================================================
    // SHOT 19 (00:36–00:38) | Audit F900 @ 37.50s
    // Tight hero close-up (DOF 0.8m). Alex lifts gaze straight into Ryan (just
    // off-lens) and delivers synced lip-sync dialogue:
    //   "Every time you hit me... you make me stronger."
    // Glowing cyan eyes + pulsing neck/forearm veins + eyebrow cut continuity!
    // =========================================================================
    else if (shot === 19) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.02);
      bullyCrew.forEach((b) => { b.root.visible = false; });
      ryan.root.visible = false;

      const lift = smoothstep(0.0, 0.25, u);
      alex.root.position.set(0, 0, -0.35);
      alex.root.rotation.set(0, 0.12, 0);
      alex.applyPose(blendPoses(POSES.alexLookAtHands, POSES.alexHeroDialogue, lift), {
        smoothTime: t,
        autoBlink: false,
      });

      const viseme = getAlexScene01Viseme(t);
      alex.setFace({
        expression: 'glowing_eyes',
        injuredCut: true,
        viseme,
        blink: 0,
        gazeX: 0,
        gazeY: 0,
        comicOverlay: 'none',
      });
      const energy = lerp(0.84, 0.96, u);
      alex.setEnergyLevel(energy, t);
      spotShaftMat.uniforms.uOpacity.value = 0.24;

      alex.root.updateMatrixWorld(true);
      alex.getHeadWorldPosition(_headPos);

      const dist = lerp(1.06, 0.92, u); // ~0.95m at Frame 900 (shows face, eyebrow cut, neck & raised glowing forearm!)
      camera.fov = 31;
      camera.position.set(_headPos.x + 0.08, _headPos.y - 0.05, _headPos.z + dist);
      camera.lookAt(_headPos.x - 0.03, _headPos.y - 0.08, _headPos.z);
      camera.updateProjectionMatrix();

      const focusDist = camera.position.distanceTo(_headPos);
      dof = { enabled: true, focus: focusDist, focusRange: 0.42, maxblur: 7.2 };
      accentPos.set(_headPos.x - 0.18, _headPos.y - 0.12, _headPos.z + 0.35);
      accentIntensity = 0.88;
      bloomIntensity = 1.24;
      sobelStrength = 0.42;
    }

    // =========================================================================
    // SHOT 20 (00:38–00:40)
    // EXTREME CLOSE-UP zooming fast into Alex's blazing cyan-blue eyes
    // (uEnergyLevel: 1.0, selective bloom flare) -> SMASH CUT TO PURE BLACK at 39.2s
    // with sleek procedural 2D title card ("THREE DAYS EARLIER...")
    // =========================================================================
    else {
      if (info.isSmashCutBlack) {
        // SMASH CUT TO PURE BLACK (39.2s .. 40.0s) + "THREE DAYS EARLIER..."
        gym.group.visible = false;
        heroMatGroup.visible = false;
        heroHalogenShaft.visible = false;
        alex.root.visible = false;
        ryan.root.visible = false;
        studentRing.mesh.visible = false;
        bullyCrew.forEach((b) => { b.root.visible = false; });

        scene.background = new THREE.Color(0x000000);
        camera.fov = 40;
        camera.position.set(0, 1.5, 2.0);
        camera.lookAt(0, 1.5, 0);
        camera.updateProjectionMatrix();

        // Lock full-bleed 16:9 title card cleanly in front of camera
        titleCard.visible = true;
        const dist = 1.0;
        const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const w = h * camera.aspect;
        titleCard.position.set(0, 0, -dist);
        titleCard.scale.set(w / 2, h / 2, 1);

        dof = { enabled: false };
        bloomIntensity = 0.0;
        sobelStrength = 0.0;
      } else {
        heroHalogenShaft.visible = true;
        studentRing.mesh.visible = false;
        bullyCrew.forEach((b) => { b.root.visible = false; });
        ryan.root.visible = false;

        const zoomP = smoothstep(38.0, 39.18, t);
        alex.root.position.set(0, 0, -0.35);
        alex.root.rotation.set(0, 0.02, 0);
        alex.applyPose(POSES.alexHeroDialogue, { smoothTime: t, autoBlink: false, idleBreath: false });
        alex.setFace({
          expression: 'glowing_eyes',
          injuredCut: true,
          viseme: 'rest',
          blink: 0,
          comicOverlay: 'none',
        });
        alex.setEnergyLevel(1.0, t);

        alex.root.updateMatrixWorld(true);
        alex.getHeadWorldPosition(_headPos);

        const dist = lerp(0.76, 0.34, zoomP * zoomP);
        camera.fov = lerp(30, 19, zoomP);
        camera.position.set(_headPos.x, _headPos.y + 0.015, _headPos.z + dist);
        camera.lookAt(_headPos.x, _headPos.y + 0.012, _headPos.z);
        camera.updateProjectionMatrix();

        const focusDist = camera.position.distanceTo(_headPos);
        dof = { enabled: true, focus: focusDist, focusRange: 0.2, maxblur: 7.5 };
        accentPos.set(_headPos.x, _headPos.y, _headPos.z + 0.22);
        accentIntensity = 1.35;
        bloomIntensity = lerp(1.55, 2.25, zoomP);
        sobelStrength = 0.34;
      }
    }

    if (shot !== 20 || !info.isSmashCutBlack) {
      heroHalogenShaft.visible = true;
      syncSceneToonUniforms(scene, {
        ...scene01LightBase,
        accentPos,
        accentIntensity,
        time: t,
      });
    }

    studioRenderer.setDOF(dof);
    studioRenderer.setBloomIntensity(bloomIntensity);
    studioRenderer.setSobelStrength(sobelStrength);
    studioRenderer.render();
    return info;
  }

  return {
    scene,
    camera,
    meta: SCENE_01_META,
    renderAtTime,
  };
}
