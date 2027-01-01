import * as THREE from 'three';
import { getTextureLibrary } from '../engine/textures.js';
import {
  applyOutlinesToCharacter,
  BIO_CYAN_HEX,
  BLOOM_LAYER,
  createAnimeToonMaterial,
  SHADOW_TINT_HEX,
  syncSceneToonUniforms,
} from '../engine/shaders.js';
import {
  applyHitStop,
  applyTimeDilation,
  blendPoses,
  clamp,
  computeImpactCameraShake,
  easeInOutCubic,
  easeOutQuint,
  lerp,
  quantizeOnTwos,
  smoothstep,
} from '../engine/anim.js';
import { createRng, randRange } from '../engine/prng.js';

import { createAlexRig } from '../assets/characters/alex.js';
import { createRyanRig } from '../assets/characters/ryan.js';
import { createEmmaRig } from '../assets/characters/emma.js';
import { createNoahRig } from '../assets/characters/noah.js';
import { createTeacherRig } from '../assets/characters/teacher.js';
import { createScientistRig } from '../assets/characters/scientist.js';
import { createBullyCrew, createStudentCrowd } from '../assets/characters/crowd.js';

import { createSchoolExteriorEnvironment } from '../assets/environments/school_exterior.js';
import { createCorridorEnvironment } from '../assets/environments/corridor.js';
import { createClassroomEnvironment } from '../assets/environments/classroom.js';
import { createBasketballCourtEnvironment } from '../assets/environments/basketball_court.js';
import { createGymEnvironment } from '../assets/environments/gym.js';
import { createScienceLabEnvironment } from '../assets/environments/science_lab.js';
import { createAlexHouseBedroomEnvironment } from '../assets/environments/alex_house_bedroom.js';
import { createSecretLabEnvironment } from '../assets/environments/secret_lab.js';

import {
  CHARACTER_LOCKS,
  LOCATION_LOCKS,
  MASTER_CLIPS_150,
  MASTER_FILM_META,
  getMasterClipAtTime,
} from '../data/master_script_150.js';

export { MASTER_FILM_META, MASTER_CLIPS_150, CHARACTER_LOCKS, LOCATION_LOCKS, getMasterClipAtTime };

/**
 * MASTER 5-MINUTE FILM 3D DIRECTOR & REFERENCE STUDIO (scenes/master_film.js)
 * Renders all 150 exact 2-second clips (00:00–05:00) across all 8 locked locations
 * and all 6 locked character rigs, plus clean Character & Location Reference sheets.
 */

const POSES = {
  neutral: {
    leftShoulder: [0.05, 0, 0.08],
    rightShoulder: [0.05, 0, -0.08],
    leftElbow: [-0.14, 0, 0],
    rightElbow: [-0.14, 0, 0],
  },
  walkA: {
    pelvis: [0.04, 0.08, 0],
    spine: [0.04, -0.08, 0],
    leftShoulder: [0.35, 0, 0.08],
    rightShoulder: [-0.35, 0, -0.08],
    leftElbow: [-0.28, 0, 0],
    rightElbow: [-0.38, 0, 0],
    leftHip: [-0.36, 0, 0.04],
    leftKnee: [0.22, 0, 0],
    rightHip: [0.32, 0, -0.04],
    rightKnee: [0.42, 0, 0],
  },
  walkB: {
    pelvis: [0.04, -0.08, 0],
    spine: [0.04, 0.08, 0],
    leftShoulder: [-0.35, 0, 0.08],
    rightShoulder: [0.35, 0, -0.08],
    leftElbow: [-0.38, 0, 0],
    rightElbow: [-0.28, 0, 0],
    leftHip: [0.32, 0, 0.04],
    leftKnee: [0.42, 0, 0],
    rightHip: [-0.36, 0, -0.04],
    rightKnee: [0.22, 0, 0],
  },
  alexReady: {
    pelvis: [0, 0.2, 0],
    pelvisDrop: 0.04,
    spine: [0.08, -0.14, 0],
    head: [-0.04, -0.06, 0],
    leftShoulder: [-0.45, 0.14, 0.22],
    leftElbow: [-1.18, 0.1, 0],
    rightShoulder: [-0.62, -0.24, -0.24],
    rightElbow: [-1.32, -0.15, 0],
    leftHip: [-0.18, 0, 0.06],
    leftKnee: [0.24, 0, 0],
    rightHip: [0.16, 0, -0.06],
    rightKnee: [0.16, 0, 0],
  },
  alexFloorFall: {
    pelvis: [0.06, 0.1, 0.08],
    spine: [0.14, -0.08, 0.06],
    head: [-0.3, 0.2, -0.12],
    leftShoulder: [-1.1, 0.2, 0.45],
    leftElbow: [-0.85, 0, 0],
    rightShoulder: [-1.3, -0.2, -0.5],
    rightElbow: [-0.6, 0, 0],
    leftHip: [-0.26, 0, 0.1],
    leftKnee: [0.55, 0, 0],
    rightHip: [-0.14, 0, -0.08],
    rightKnee: [0.35, 0, 0],
  },
  alexKneelRise: {
    pelvis: [0.18, 0, 0],
    pelvisDrop: 0.34,
    spine: [0.26, 0, 0],
    head: [-0.32, 0, 0],
    leftShoulder: [-0.65, 0.12, 0.22],
    leftElbow: [-0.45, 0, 0],
    rightShoulder: [-0.88, -0.1, -0.18],
    rightElbow: [-0.25, 0, 0],
    leftHip: [-1.12, 0, 0.08],
    leftKnee: [1.44, 0, 0],
    rightHip: [-0.42, 0, -0.08],
    rightKnee: [1.18, 0, 0],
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
  alexLiftOverhead: {
    pelvis: [0, 0, 0],
    spine: [-0.06, 0, 0],
    head: [-0.14, 0, 0],
    leftShoulder: [-2.85, 0, 0.22],
    leftElbow: [-0.14, 0, 0],
    rightShoulder: [-2.85, 0, -0.22],
    rightElbow: [-0.14, 0, 0],
    leftHip: [-0.1, 0, 0.08],
    rightHip: [-0.1, 0, -0.08],
  },
  alexStareHands: {
    spine: [0.08, 0, 0],
    head: [0.22, 0, 0],
    leftShoulder: [-0.92, -0.22, 0.14],
    leftElbow: [-1.15, -0.1, 0],
    rightShoulder: [-0.92, 0.22, -0.14],
    rightElbow: [-1.15, 0.1, 0],
  },
  alexDodgeWeave: {
    pelvis: [0.08, 0.34, -0.14],
    pelvisDrop: 0.16,
    spine: [0.12, -0.24, -0.16],
    head: [-0.06, -0.08, 0.12],
    leftShoulder: [-0.75, 0.28, 0.32],
    leftElbow: [-1.2, 0, 0],
    rightShoulder: [-0.55, -0.2, -0.28],
    rightElbow: [-1.1, 0, 0],
    leftHip: [-0.34, 0, 0.12],
    leftKnee: [0.46, 0, 0],
    rightHip: [0.18, 0, -0.1],
    rightKnee: [0.24, 0, 0],
  },
  alexPalmPush: {
    pelvis: [0.06, -0.35, 0],
    pelvisDrop: 0.08,
    spine: [0.14, 0.38, 0],
    head: [-0.06, -0.18, 0],
    rightShoulder: [-1.45, 0.1, -0.08],
    rightElbow: [-0.08, 0, 0],
    leftShoulder: [0.28, 0.12, 0.24],
    leftElbow: [-0.78, 0, 0],
    leftHip: [-0.3, 0, 0.1],
    leftKnee: [0.34, 0, 0],
    rightHip: [0.24, 0, -0.08],
    rightKnee: [0.18, 0, 0],
  },
  alexPhoneLook: {
    spine: [0.08, 0, 0],
    head: [0.28, 0, 0],
    rightShoulder: [-0.95, 0.16, -0.1],
    rightElbow: [-1.15, 0.12, 0],
    leftShoulder: [-0.35, 0.1, 0.14],
    leftElbow: [-0.75, 0, 0],
  },
  ryanIntimidate: {
    pelvis: [0, -0.16, 0],
    spine: [0.06, 0.1, 0],
    head: [0.04, 0.06, 0],
    leftShoulder: [0.12, 0, 0.22],
    leftElbow: [-0.35, 0, -0.18],
    rightShoulder: [-0.38, -0.12, -0.26],
    rightElbow: [-0.72, 0, 0],
    leftHip: [-0.06, 0, 0.08],
    rightHip: [0.06, 0, -0.08],
  },
  ryanPunchStrike: {
    pelvis: [0.08, 0.42, 0],
    pelvisDrop: 0.08,
    spine: [0.14, 0.36, 0],
    head: [-0.08, -0.34, 0],
    rightShoulder: [-1.52, 0.22, -0.12],
    rightElbow: [-0.1, 0, 0],
    leftShoulder: [0.36, -0.18, 0.32],
    leftElbow: [-0.95, 0, 0],
    leftHip: [-0.36, 0, 0.1],
    leftKnee: [0.42, 0, 0],
    rightHip: [0.34, 0, -0.1],
    rightKnee: [0.22, 0, 0],
  },
  ryanRecoil: {
    pelvis: [-0.06, -0.24, 0],
    pelvisDrop: 0.06,
    spine: [-0.22, 0.16, 0.08],
    head: [-0.16, 0.12, -0.1],
    leftShoulder: [-0.88, 0.35, 0.56],
    leftElbow: [-0.62, 0, 0],
    rightShoulder: [-0.78, -0.28, -0.62],
    rightElbow: [-0.52, 0, 0],
    leftHip: [-0.22, 0, 0.08],
    leftKnee: [0.28, 0, 0],
    rightHip: [0.18, 0, -0.08],
    rightKnee: [0.18, 0, 0],
  },
  emmaWorried: {
    spine: [0.04, 0.08, 0],
    head: [0.03, -0.1, 0.05],
    leftShoulder: [-0.42, -0.22, 0.12],
    leftElbow: [-1.1, -0.2, 0],
    rightShoulder: [-0.38, 0.2, -0.12],
    rightElbow: [-1.05, 0.18, 0],
  },
  emmaWave: {
    spine: [0.02, -0.06, 0],
    head: [-0.02, 0.08, -0.05],
    rightShoulder: [-2.15, 0.1, -0.45],
    rightElbow: [-0.65, 0, 0],
    leftShoulder: [0.08, 0, 0.1],
    leftElbow: [-0.2, 0, 0],
  },
  noahFilming: {
    spine: [0.05, -0.1, 0],
    head: [0.02, 0.08, 0],
    rightShoulder: [-1.08, 0.18, -0.12],
    rightElbow: [-0.95, 0.15, 0],
    leftShoulder: [-0.32, 0.1, 0.14],
    leftElbow: [-0.88, 0, 0],
  },
  noahStrainLift: {
    pelvis: [0.22, 0, 0],
    pelvisDrop: 0.24,
    spine: [0.36, 0, 0],
    head: [-0.18, 0, 0],
    leftShoulder: [-0.72, 0.1, 0.18],
    leftElbow: [-0.24, 0, 0],
    rightShoulder: [-0.72, -0.1, -0.18],
    rightElbow: [-0.24, 0, 0],
    leftHip: [-0.68, 0, 0.1],
    leftKnee: [0.95, 0, 0],
    rightHip: [-0.68, 0, -0.1],
    rightKnee: [0.95, 0, 0],
  },
  scientistTalk: {
    spine: [0.05, 0, 0],
    head: [-0.04, 0.08, 0],
    leftShoulder: [-0.52, 0.22, 0.14],
    leftElbow: [-1.02, 0, 0],
    rightShoulder: [-0.38, -0.16, -0.18],
    rightElbow: [-0.86, 0, 0],
  },
  teacherLecturing: {
    spine: [0.04, -0.06, 0],
    head: [0.02, 0.06, 0],
    rightShoulder: [-0.82, 0.15, -0.22],
    rightElbow: [-0.72, 0, 0],
    leftShoulder: [-0.24, 0, 0.12],
    leftElbow: [-0.65, 0, 0],
  },
};

function createBarbellProp() {
  const g = new THREE.Group();
  g.name = 'Prop_HeavyBarbell';
  const chromeMat = createAnimeToonMaterial({ color: 0xc2ccd8, specStrength: 0.45, rimIntensity: 0.3 });
  const plateMat = createAnimeToonMaterial({ color: 0x262c3a, shadowTint: SHADOW_TINT_HEX, rimIntensity: 0.22 });
  const accentMat = new THREE.MeshBasicMaterial({ color: BIO_CYAN_HEX });

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.9, 12), chromeMat);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);

  for (const side of [-1, 1]) {
    for (const [offset, radius, thick] of [
      [0.64, 0.22, 0.055],
      [0.72, 0.19, 0.05],
      [0.79, 0.15, 0.045],
    ]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thick, 20), plateMat);
      plate.rotation.z = Math.PI / 2;
      plate.position.x = side * offset;
      g.add(plate);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 14), accentMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 0.56;
    collar.layers.enable(BLOOM_LAYER);
    collar.userData.skipOutline = true;
    g.add(collar);
  }
  applyOutlinesToCharacter(g, 0.0024);
  g.visible = false;
  return g;
}

function createBasketballProp() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cf5a20';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1b1d2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 18, 14),
    createAnimeToonMaterial({ color: 0xffffff, map: tex, shadowTint: SHADOW_TINT_HEX, rimIntensity: 0.2 })
  );
  mesh.name = 'Prop_Basketball';
  mesh.visible = false;
  return mesh;
}

function createTitleCardOverlay() {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({ map: tex, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.0), mat);
  mesh.renderOrder = 9999;
  mesh.frustumCulled = false;
  mesh.userData.skipOutline = true;
  mesh.visible = false;

  let lastKey = '';

  function setCard(title, subtitle = '', pulse = 0) {
    const key = `${title}|${subtitle}|${Math.round(pulse * 12)}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, 1920, 1080);

    // Subtle electric blue cinematic vignette
    const grad = ctx.createRadialGradient(960, 540, 80, 960, 540, 840);
    grad.addColorStop(0, `rgba(0, 217, 255, ${0.06 + pulse * 0.08})`);
    grad.addColorStop(1, 'rgba(5, 7, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1920, 1080);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f8ff';
    ctx.font = '700 84px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(title, 960, 500);

    // Hairline cyan pulse bar
    ctx.fillStyle = `rgba(0, 217, 255, ${0.65 + pulse * 0.35})`;
    ctx.fillRect(960 - 210, 565, 420, 3);

    if (subtitle) {
      ctx.fillStyle = '#8cecff';
      ctx.font = '500 30px "JetBrains Mono", monospace';
      ctx.fillText(subtitle, 960, 622);
    }
    tex.needsUpdate = true;
  }

  return { mesh, setCard };
}

function createPhoneScreenOverlay() {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.0), mat);
  mesh.renderOrder = 9998;
  mesh.frustumCulled = false;
  mesh.userData.skipOutline = true;
  mesh.visible = false;

  let lastKey = '';

  function setMessage(mode, text, t) {
    const step = Math.floor(t * 8);
    const key = `${mode}|${text}|${step}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, 1920, 1080);

    // Dark nocturnal vignette framing the phone
    const bg = ctx.createRadialGradient(960, 540, 220, 960, 540, 1000);
    bg.addColorStop(0, 'rgba(5, 11, 24, 0.35)');
    bg.addColorStop(1, 'rgba(4, 7, 15, 0.88)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1920, 1080);

    // Smartphone body centered
    const pw = 490;
    const ph = 860;
    const px = (1920 - pw) / 2;
    const py = (1080 - ph) / 2;

    ctx.save();
    ctx.fillStyle = '#0a0f1c';
    ctx.strokeStyle = '#314468';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 44);
    ctx.fill();
    ctx.stroke();

    // Inner glowing OLED glass
    const sx = px + 18;
    const sy = py + 24;
    const sw = pw - 36;
    const sh = ph - 48;
    const scrGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    scrGrad.addColorStop(0, '#071428');
    scrGrad.addColorStop(1, '#040914');
    ctx.fillStyle = scrGrad;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 30);
    ctx.fill();

    // Status bar
    ctx.fillStyle = '#8aa8d6';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('11:47 PM', sx + 28, sy + 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00d9ff';
    ctx.fillText('UNKNOWN SIGNAL', sx + sw - 28, sy + 46);

    // Notification badge / message
    ctx.textAlign = 'center';
    if (mode === 'video_call') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 9);
      ctx.strokeStyle = `rgba(0, 217, 255, ${0.4 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(960, sy + 290, 92 + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#112540';
      ctx.beginPath();
      ctx.arc(960, sy + 290, 78, 0, Math.PI * 2);
      ctx.fill();

      // Silhouette of elderly scientist
      ctx.fillStyle = '#c8def6';
      ctx.beginPath();
      ctx.arc(960, sy + 272, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(960, sy + 350, 48, Math.PI, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#00d9ff';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.fillText('ENCRYPTED VIDEO CALL', 960, sy + 455);

      ctx.fillStyle = '#f2f7ff';
      ctx.font = '700 32px "Space Grotesk", sans-serif';
      ctx.fillText('UNKNOWN CALLER', 960, sy + 505);

      // Green accept / Red decline buttons
      ctx.fillStyle = '#18c97a';
      ctx.beginPath();
      ctx.arc(870, sy + 680, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(1050, sy + 680, 42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0, 217, 255, 0.14)';
      ctx.strokeStyle = '#00d9ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(sx + 24, sy + 250, sw - 48, 220, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#79eeff';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText('UNKNOWN NUMBER · JUST NOW', 960, sy + 305);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 38px "Space Grotesk", sans-serif';
      if (text.length > 18) {
        const parts = text.split('REACHED ');
        ctx.fillText(`${parts[0]}REACHED`, 960, sy + 368);
        ctx.fillStyle = '#00e5ff';
        ctx.fillText(parts[1] || '', 960, sy + 422);
      } else {
        ctx.fillText(text, 960, sy + 388);
      }
    }
    ctx.restore();
    tex.needsUpdate = true;
  }

  return { mesh, setMessage };
}

function createLevel6MonitorOverlay() {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.0), mat);
  mesh.renderOrder = 9997;
  mesh.frustumCulled = false;
  mesh.userData.skipOutline = true;
  mesh.visible = false;

  let lastFrame = -1;

  function update(t) {
    const f = Math.floor(t * 10);
    if (f === lastFrame) return;
    lastFrame = f;

    ctx.fillStyle = '#040a16';
    ctx.fillRect(0, 0, 1920, 1080);

    // Subtle CRT/surveillance grid
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.12)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < 1920; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1080);
      ctx.stroke();
    }
    for (let y = 0; y < 1080; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1920, y);
      ctx.stroke();
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    ctx.strokeStyle = `rgba(255, 72, 92, ${0.55 + pulse * 0.45})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(140, 120, 1640, 840);

    ctx.fillStyle = '#ff4b64';
    ctx.font = '700 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SUBJECT: ALEX CARTER // BIO-ADAPTATION TELEMETRY OVERRIDE', 960, 210);

    // Big Level 6 display
    ctx.fillStyle = '#00e5ff';
    ctx.font = '700 84px "Space Grotesk", sans-serif';
    ctx.fillText('LEVEL 6 ACTIVATION INITIATED', 960, 480);

    ctx.fillStyle = '#b9f3ff';
    ctx.font = '600 34px "JetBrains Mono", monospace';
    ctx.fillText('CELLULAR THRESHOLD: 98.4%  ·  CONTAINMENT STATUS: CRITICAL', 960, 580);

    // Animated waveform
    ctx.strokeStyle = '#00d9ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 220; x <= 1700; x += 14) {
      const wave =
        Math.sin(x * 0.018 + t * 14) * 48 +
        Math.sin(x * 0.045 - t * 22) * 26 * (0.6 + pulse * 0.4);
      const y = 760 + wave;
      if (x === 220) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    tex.needsUpdate = true;
  }

  return { mesh, update };
}

function createShockwaveRing() {
  const geo = new THREE.RingGeometry(0.18, 0.34, 40);
  const mat = new THREE.MeshBasicMaterial({
    color: BIO_CYAN_HEX,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.layers.enable(BLOOM_LAYER);
  mesh.userData.skipOutline = true;
  mesh.visible = false;
  return mesh;
}

function createDustCluster(softTex) {
  const group = new THREE.Group();
  const rng = createRng('master_dust_cluster');
  const sprites = [];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.SpriteMaterial({
      map: softTex,
      color: 0xe6dbc4,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const angle = (i / 12) * Math.PI * 2 + randRange(rng, -0.2, 0.2);
    sp.userData = {
      dirX: Math.cos(angle) * randRange(rng, 0.4, 1.15),
      dirY: randRange(rng, 0.15, 0.55),
      dirZ: Math.sin(angle) * randRange(rng, 0.4, 1.15),
      baseScale: randRange(rng, 0.38, 0.78),
    };
    sp.userData.skipOutline = true;
    group.add(sp);
    sprites.push(sp);
  }
  group.visible = false;
  return {
    group,
    update(origin, progress) {
      if (progress <= 0 || progress >= 1) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const ease = easeOutQuint(progress);
      const fade = (1 - progress) * 0.48;
      for (const sp of sprites) {
        const d = sp.userData;
        sp.position.set(origin.x + d.dirX * ease, Math.max(0.08, origin.y + d.dirY * ease), origin.z + d.dirZ * ease);
        const s = d.baseScale * (0.45 + ease * 1.15);
        sp.scale.set(s, s * 0.75, 1);
        sp.material.opacity = fade;
      }
    },
  };
}

function getSpeechViseme(t, dialogue) {
  if (!dialogue || dialogue.startsWith('None') || dialogue.startsWith('MONITOR')) return 'rest';
  const seq = ['A', 'E', 'O', 'M', 'FV', 'A', 'U', 'E'];
  const idx = Math.floor(t * 9.5) % seq.length;
  return seq[idx];
}

export function createMasterFilmStudio(studioRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, studioRenderer.width / studioRenderer.height, 0.1, 140);
  scene.add(camera);
  studioRenderer.attachScene(scene, camera);

  const maxAniso = studioRenderer.renderer.capabilities.getMaxAnisotropy();
  const textures = getTextureLibrary(maxAniso);

  // Mount ALL 8 Locked Environments
  const environments = {
    school_exterior: createSchoolExteriorEnvironment(textures),
    corridor: createCorridorEnvironment(textures),
    classroom: createClassroomEnvironment(textures),
    basketball_court: createBasketballCourtEnvironment(textures),
    gym: createGymEnvironment(textures),
    science_lab: createScienceLabEnvironment(textures),
    alex_house_bedroom: createAlexHouseBedroomEnvironment(textures),
    secret_lab: createSecretLabEnvironment(textures),
  };

  Object.values(environments).forEach((env) => {
    env.group.visible = false;
    scene.add(env.group);
  });

  // Mount ALL 6 Locked Character Rigs
  const alex = createAlexRig(textures);
  const ryan = createRyanRig(textures);
  const emma = createEmmaRig(textures);
  const noah = createNoahRig(textures);
  const scientist = createScientistRig(textures);
  const teacher = createTeacherRig(textures);
  const bullyCrew = createBullyCrew(textures);

  const characters = { alex, ryan, emma, noah, scientist, teacher };
  Object.values(characters).forEach((c) => {
    c.root.visible = false;
    scene.add(c.root);
  });

  const bullyCrewGroup = new THREE.Group();
  bullyCrew.forEach((b) => {
    b.root.visible = false;
    bullyCrewGroup.add(b.root);
  });
  scene.add(bullyCrewGroup);

  // Ring of 10 students for Gym scenes (open +Z camera corridor so foreground stays crystal-clear)
  const ringPositions = [];
  const ringAngles = [-2.55, -2.05, -1.55, -1.05, -0.58, 0.58, 1.05, 1.55, 2.05, 2.55];
  for (let i = 0; i < 10; i++) {
    const a = ringAngles[i];
    const r = 3.9 + (i % 2) * 0.32;
    ringPositions.push({
      x: Math.sin(a) * r,
      y: 0,
      z: -0.45 - Math.cos(a) * r,
      rotY: Math.atan2(-Math.sin(a), Math.cos(a)),
    });
  }
  const studentRing = createStudentCrowd({ count: 10, positions: ringPositions, seed: 'master_gym_ring' });
  studentRing.mesh.visible = false;
  scene.add(studentRing.mesh);

  // Bleacher crowd (48 students)
  const bleacherPos = [];
  for (let i = 0; i < 48; i++) {
    const tier = i % 4;
    const rowIdx = Math.floor(i / 4);
    bleacherPos.push({
      x: -11.4 + (4 - tier) * 0.62,
      y: (tier + 1) * 0.42 + 0.04,
      z: -5.8 + rowIdx * 0.96,
      rotY: Math.PI / 2,
    });
  }
  const bleacherCrowd = createStudentCrowd({ count: 48, positions: bleacherPos, seed: 'master_bleachers' });
  bleacherCrowd.mesh.visible = false;
  scene.add(bleacherCrowd.mesh);

  // Props & VFX
  const barbell = createBarbellProp();
  scene.add(barbell);
  const basketball = createBasketballProp();
  scene.add(basketball);
  const shockwave = createShockwaveRing();
  scene.add(shockwave);
  const dust = createDustCluster(textures.softParticle);
  scene.add(dust.group);

  // Camera-locked overlays (Title Card, Smartphone Screen, Secret Lab Level 6 Monitor)
  const titleOverlay = createTitleCardOverlay();
  const phoneOverlay = createPhoneScreenOverlay();
  const monitorOverlay = createLevel6MonitorOverlay();
  camera.add(titleOverlay.mesh);
  camera.add(phoneOverlay.mesh);
  camera.add(monitorOverlay.mesh);

  function positionOverlayPlane(mesh, dist = 1.2) {
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
    const w = h * camera.aspect;
    mesh.position.set(0, 0, -dist);
    mesh.scale.set(w / 1.78, h / 1.0, 1);
  }

  function setOnlyEnvironment(envKey) {
    for (const [k, env] of Object.entries(environments)) {
      env.group.visible = k === envKey;
    }
    const active = environments[envKey] || environments.gym;
    scene.background = new THREE.Color(active.lightConfig.background || 0x161d2e);
    return active;
  }

  function hideAllActorsAndOverlays() {
    Object.values(characters).forEach((c) => {
      c.root.visible = false;
      c.root.rotation.set(0, 0, 0);
      c.root.position.set(0, 0, 0);
    });
    bullyCrew.forEach((b) => {
      b.root.visible = false;
      b.root.rotation.set(0, 0, 0);
    });
    studentRing.mesh.visible = false;
    bleacherCrowd.mesh.visible = false;
    barbell.visible = false;
    basketball.visible = false;
    shockwave.visible = false;
    dust.group.visible = false;
    titleOverlay.mesh.visible = false;
    phoneOverlay.mesh.visible = false;
    monitorOverlay.mesh.visible = false;
  }

  const _head = new THREE.Vector3();

  /**
   * Evaluates ANY timestamp t ∈ [0, 300.0] across all 150 clips (Acts 1–8).
   */
  function renderAtTime(rawT, { onTwos = true } = {}) {
    const t = clamp(rawT, 0, MASTER_FILM_META.duration);
    const { clip, localT } = getMasterClipAtTime(t);
    const poseT = quantizeOnTwos(t, onTwos, MASTER_FILM_META.fps);
    const localPoseT = clamp((poseT - clip.startSec) / 2.0, 0, 1);

    hideAllActorsAndOverlays();

    const env = setOnlyEnvironment(clip.location);
    if (clip.location === 'alex_house_bedroom') {
      const isExt = clip.staging.mode === 'act7_bedroom_night_ext';
      env.setMode(isExt ? 'exterior' : 'interior');
    }
    if (clip.location === 'corridor') {
      env.setLockerOpen(clip.act === 2 ? 0.68 : 0.12);
    }
    env.update(t);

    const st = clip.staging;
    const mode = st.mode;
    const energy = st.energy || 0;
    const speechVis = getSpeechViseme(t, clip.dialogue);
    const alexSpeaks = clip.dialogue.startsWith('Alex:') ? speechVis : 'rest';
    const ryanSpeaks = clip.dialogue.startsWith('Ryan:') ? speechVis : 'rest';
    const emmaSpeaks = clip.dialogue.startsWith('Emma:') ? speechVis : 'rest';
    const noahSpeaks = clip.dialogue.startsWith('Noah:') ? speechVis : 'rest';
    const sciSpeaks = clip.dialogue.startsWith('Scientist:') ? speechVis : 'rest';
    const teacherSpeaks = clip.dialogue.startsWith('Mr. Anderson:') ? speechVis : 'rest';

    // Default camera & lighting parameters (overridden cleanly per clip/act)
    let dof = { enabled: false, focus: 3.0, focusRange: 1.0, maxblur: 5.0 };
    let bloomIntensity = 1.08 + energy * 0.28;
    let sobelStrength = 0.56;
    let accentPos = new THREE.Vector3(0, 1.25, 0);
    let accentIntensity = energy * 0.78;

    // -------------------------------------------------------------------------
    // FULL-FRAME TITLE CARDS (Clip 10, Clip 149, Clip 150)
    // -------------------------------------------------------------------------
    if (st.titleCard) {
      scene.background = new THREE.Color(0x05070d);
      camera.fov = 40;
      camera.position.set(0, 1.5, 4.0);
      camera.lookAt(0, 1.5, 0);
      camera.updateProjectionMatrix();
      titleOverlay.mesh.visible = true;
      titleOverlay.setCard(st.titleCard, st.subtitle || '', 0.5 + 0.5 * Math.sin(t * 4.0));
      positionOverlayPlane(titleOverlay.mesh, 1.15);
      studioRenderer.setDOF({ enabled: false });
      studioRenderer.setBloomIntensity(1.1);
      studioRenderer.setSobelStrength(0.0);
      studioRenderer.render();
      return { clip, localT };
    }

    // Helper: set standard face with eyebrow cut when injured
    const isEyebrowCut =
      st.expr === 'injured_eyebrow_cut' || (clip.act === 1 && clip.clipNumber >= 3 && clip.clipNumber <= 9);
    const alexFaceExpr = st.expr === 'injured_eyebrow_cut' ? 'shocked' : st.expr;

    // -------------------------------------------------------------------------
    // ACT 1 — OPENING HOOK (Clips 001–010, Gym)
    // -------------------------------------------------------------------------
    if (clip.act === 1) {
      studentRing.mesh.visible = true;
      studentRing.update(t, 0.25);
      bleacherCrowd.mesh.visible = true;
      bleacherCrowd.update(t, 0.2);

      alex.root.visible = true;
      alex.setBackpackVisible(false);
      alex.setEnergyLevel(energy, t);
      ryan.root.visible = true;

      if (mode === 'act1_surround') {
        alex.root.position.set(-0.65, 0, -0.35);
        alex.root.rotation.set(0, 1.35, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: 'worried', viseme: 'rest', injuredCut: false });

        ryan.root.position.set(1.15 - localT * 0.28, 0, -0.45);
        ryan.root.rotation.set(0, -1.45, 0);
        ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
        ryan.setFace({ expression: 'smirk', viseme: 'rest' });

        const ang = lerp(-0.34, 0.28, localT);
        camera.fov = 38;
        camera.position.set(Math.sin(ang) * 5.1, 1.65, Math.cos(ang) * 5.1 - 0.3);
        camera.lookAt(0.15, 1.15, -0.4);
      } else if (mode === 'act1_ryan_punch') {
        const hit = applyHitStop(t, clip.startSec + 0.92, 2, 24);
        const p = clamp((hit.time - clip.startSec) / 2.0, 0, 1);
        const impact = smoothstep(0.35, 0.52, p);

        alex.root.position.set(-0.55 - impact * 0.45, 0, -0.35);
        alex.root.rotation.set(0, 1.4, 0);
        alex.applyPose(blendPoses(POSES.alexReady, POSES.ryanRecoil, impact), { smoothTime: hit.time });
        alex.setFace({ expression: 'shocked', viseme: 'A', injuredCut: impact > 0.5 });

        ryan.root.position.set(0.75 - impact * 0.45, 0, -0.38);
        ryan.root.rotation.set(0, -1.5, 0);
        ryan.applyPose(blendPoses(POSES.ryanIntimidate, POSES.ryanPunchStrike, impact), { smoothTime: hit.time });
        ryan.setFace({ expression: 'angry', viseme: 'A' });

        dust.update(new THREE.Vector3(-0.3, 1.2, -0.35), clamp((p - 0.44) * 2.2, 0, 1));
        const shake = computeImpactCameraShake(t, clip.startSec + 0.92, 0.11, 7.5, 102);
        camera.fov = 38;
        camera.position.set(0.1 + shake.x, 1.18 + shake.y, 2.85 - impact * 0.35);
        camera.lookAt(-0.15, 1.25, -0.36);
        camera.rotation.z = -0.08 + shake.roll;
      } else if (mode === 'act1_alex_fall') {
        alex.root.position.set(-0.55, 0.24, -0.35);
        alex.root.rotation.set(-Math.PI / 2 + 0.18, 0.42, 0.2);
        alex.applyPose(POSES.alexFloorFall, { smoothTime: poseT });
        alex.setFace({ expression: 'shocked', viseme: 'rest', injuredCut: true });

        ryan.root.position.set(1.25, 0, -0.7);
        ryan.root.rotation.set(0, -1.2, 0);
        ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
        ryan.setFace({ expression: 'smirk', viseme: 'rest' });

        dust.update(new THREE.Vector3(-0.55, 0.12, -0.35), localT);
        camera.fov = 32;
        camera.position.set(-0.2 + localT * 0.1, 0.58, 1.45 - localT * 0.32);
        camera.lookAt(-0.48, 0.34, -0.35);
        dof = { enabled: true, focus: 1.55, focusRange: 0.65, maxblur: 6.5 };
      } else if (mode === 'act1_hand_clench') {
        const rise = easeInOutCubic(localPoseT);
        alex.root.position.set(-0.3, 0, -0.35);
        alex.root.rotation.set(0, 0.35, 0);
        alex.applyPose(blendPoses(POSES.alexKneelRise, POSES.alexReady, rise), { smoothTime: poseT });
        alex.setFace({ expression: 'determined', viseme: 'rest', injuredCut: true });

        ryan.root.position.set(1.75, 0, -0.95);
        ryan.root.rotation.set(0, -0.9, 0);
        ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });

        camera.fov = 36;
        camera.position.set(0.15, lerp(0.62, 1.38, localT), lerp(2.25, 2.55, localT));
        camera.lookAt(-0.25, lerp(0.75, 1.28, localT), -0.35);
      } else if (mode === 'act1_eyes_glow') {
        ryan.root.visible = false;
        alex.root.position.set(0, 0, -0.2);
        alex.root.rotation.set(0, 0.08, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', injuredCut: true, eyeCyanRing: 1.0 });
        alex.setEnergyLevel(lerp(0.5, 0.85, localT), t);

        alex.getHeadWorldPosition(_head);
        camera.fov = 28;
        camera.position.set(0.08, _head.y + 0.02, _head.z + lerp(1.18, 0.88, localT));
        camera.lookAt(_head.x, _head.y + 0.02, _head.z);
        dof = { enabled: true, focus: camera.position.distanceTo(_head), focusRange: 0.45, maxblur: 7.0 };
        accentPos.copy(_head).add(new THREE.Vector3(0, 0, 0.4));
        accentIntensity = 0.85;
      } else if (mode === 'act1_ryan_lunge') {
        const lunge = easeInOutCubic(localPoseT);
        alex.root.position.set(-0.6, 0, -0.35);
        alex.root.rotation.set(0, 1.48, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', injuredCut: true, eyeCyanRing: 0.9 });

        ryan.root.position.set(lerp(1.45, 0.22, lunge), 0, -0.35);
        ryan.root.rotation.set(0, -1.52, 0);
        ryan.applyPose(blendPoses(POSES.ryanIntimidate, POSES.ryanPunchStrike, lunge), { smoothTime: poseT });
        ryan.setFace({ expression: 'angry', viseme: 'A' });

        camera.fov = 38;
        camera.position.set(lerp(0.4, -0.05, localT), 1.32, 3.1);
        camera.lookAt(0.1, 1.25, -0.35);
      } else if (mode === 'act1_fist_catch') {
        const slow = applyTimeDilation(t, clip.startSec + 0.35, clip.startSec + 1.65, 0.28);
        const sp = clamp((slow - clip.startSec) / 2.0, 0, 1);

        alex.root.position.set(-0.55, 0, -0.35);
        alex.root.rotation.set(0, 1.5, 0);
        alex.applyPose(POSES.alexFistCatch, { smoothTime: slow });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', injuredCut: true, eyeCyanRing: 1.0 });
        alex.setEnergyLevel(0.95, t);

        ryan.root.position.set(0.32, 0, -0.35);
        ryan.root.rotation.set(0, -1.5, 0);
        ryan.applyPose(POSES.ryanPunchStrike, { smoothTime: slow });
        ryan.setFace({ expression: 'shocked', viseme: 'O', comicOverlay: '!' });

        // Crisp restrained cyan shockwave ring at fist impact point
        shockwave.visible = true;
        shockwave.position.set(-0.08, 1.34, -0.32);
        shockwave.rotation.set(0, Math.PI / 2, 0);
        const ringScale = 0.55 + sp * 2.2;
        shockwave.scale.set(ringScale, ringScale, 1);
        shockwave.material.opacity = clamp((1 - sp * 0.65) * 0.68, 0.12, 0.68);

        camera.fov = 32;
        const orbit = lerp(-0.35, 0.35, localT);
        camera.position.set(-0.08 + Math.sin(orbit) * 2.05, 1.36, -0.32 + Math.cos(orbit) * 2.05);
        camera.lookAt(-0.08, 1.32, -0.34);
        accentPos.set(-0.08, 1.34, -0.1);
        accentIntensity = 0.92;
      } else if (mode === 'act1_ryan_shock') {
        alex.root.position.set(-0.55, 0, -0.35);
        alex.root.rotation.set(0, 1.5, 0);
        alex.applyPose(POSES.alexFistCatch, { smoothTime: poseT });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', injuredCut: true, eyeCyanRing: 1.0 });

        ryan.root.position.set(0.42, 0, -0.35);
        ryan.root.rotation.set(0, -1.5, 0);
        ryan.applyPose(POSES.ryanRecoil, { smoothTime: poseT });
        ryan.setFace({ expression: 'terrified', viseme: 'O', comicOverlay: 'sweat' });

        ryan.getHeadWorldPosition(_head);
        camera.fov = 30;
        camera.position.set(-0.65, _head.y + 0.05, _head.z + 1.45);
        camera.lookAt(_head.x, _head.y, _head.z);
        dof = { enabled: true, focus: 1.65, focusRange: 0.6, maxblur: 6.0 };
      } else {
        // act1_hero_line ("Now it's my turn.")
        alex.root.position.set(0, 0, -0.2);
        alex.root.rotation.set(0, 0.14, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: 'glowing_eyes', viseme: alexSpeaks, injuredCut: true, eyeCyanRing: 1.0 });
        alex.setEnergyLevel(1.0, t);

        ryan.root.position.set(1.65, 0, -1.4);
        ryan.root.rotation.set(0, -0.65, 0);
        ryan.applyPose(POSES.ryanRecoil, { smoothTime: poseT });

        alex.getHeadWorldPosition(_head);
        camera.fov = 30;
        camera.position.set(-0.18, _head.y - 0.12, _head.z + lerp(1.55, 1.22, localT));
        camera.lookAt(_head.x, _head.y - 0.02, _head.z);
        accentPos.copy(_head).add(new THREE.Vector3(0, 0, 0.45));
        accentIntensity = 0.96;
      }
    }

    // -------------------------------------------------------------------------
    // ACT 2 — THREE DAYS EARLIER (Clips 011–020: Exterior, Corridor, Classroom)
    // -------------------------------------------------------------------------
    else if (clip.act === 2) {
      const walkBlend = blendPoses(POSES.walkA, POSES.walkB, 0.5 + 0.5 * Math.sin(poseT * 5.2));
      alex.root.visible = true;
      alex.setBackpackVisible(true);
      alex.setEnergyLevel(0, t);

      if (clip.location === 'school_exterior') {
        alex.root.position.set(-0.45, 0, lerp(3.4, 2.2, localT));
        alex.root.rotation.set(0, 0.18, 0);
        alex.applyPose(mode === 'act2_exterior_arrive' ? walkBlend : POSES.neutral, { smoothTime: poseT });
        alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks });

        if (st.cast.includes('noah')) {
          noah.root.visible = true;
          noah.root.position.set(0.65, 0, lerp(3.6, 2.4, localT));
          noah.root.rotation.set(0, -0.22, 0);
          noah.setPhoneVisible(false);
          noah.applyPose(walkBlend, { smoothTime: poseT });
          noah.setFace({ expression: st.noahExpr || 'happy', viseme: noahSpeaks });
        }

        if (mode === 'act2_foreboding_walk') {
          camera.fov = 40;
          camera.position.set(1.8, 1.55, 6.4 - localT * 0.5);
          camera.lookAt(0, 1.2, 2.2);
        } else if (mode === 'act2_noah_joke') {
          camera.fov = 34;
          camera.position.set(0.25, 1.45, 5.1 - localT * 0.4);
          camera.lookAt(0.1, 1.32, 2.8);
        } else {
          camera.fov = 44;
          camera.position.set(lerp(-1.2, 0.4, localT), 2.35, 9.6 - localT * 0.9);
          camera.lookAt(0, 2.2, 0.5);
        }
      } else if (clip.location === 'classroom') {
        // Classroom comedy beat: Alex, Emma, Noah seated/standing among desks + Mr. Anderson at chalkboard
        teacher.root.visible = true;
        teacher.root.position.set(0.15, 0, -4.4);
        teacher.root.rotation.set(0, 0.1, 0);
        teacher.applyPose(POSES.teacherLecturing, { smoothTime: poseT });
        teacher.setFace({ expression: 'neutral', viseme: teacherSpeaks });

        alex.root.position.set(-1.1, 0, -1.2);
        alex.root.rotation.set(0, 0.2, 0);
        alex.applyPose(POSES.neutral, { smoothTime: poseT });
        alex.setFace({ expression: 'worried', viseme: alexSpeaks });

        noah.root.visible = true;
        noah.root.position.set(0.85, 0, -1.1);
        noah.root.rotation.set(0, -0.35, 0);
        noah.applyPose(POSES.neutral, { smoothTime: poseT });
        noah.setFace({ expression: 'happy', viseme: noahSpeaks, comicOverlay: '!' });

        emma.root.visible = true;
        emma.root.position.set(-2.3, 0, -1.2);
        emma.root.rotation.set(0, 0.3, 0);
        emma.applyPose(POSES.neutral, { smoothTime: poseT });
        emma.setFace({ expression: 'happy', viseme: emmaSpeaks });

        camera.fov = 38;
        camera.position.set(lerp(1.4, 2.1, localT), 1.65, 2.25);
        camera.lookAt(-0.2, 1.25, -1.8);
      } else {
        // Corridor scenes (lockers, Emma wave, Ryan shove, Noah helps)
        if (mode === 'act2_ryan_shove' || mode === 'act2_humiliation' || mode === 'act2_ryan_approach') {
          const shove = mode === 'act2_ryan_shove' ? smoothstep(0.25, 0.65, localPoseT) : 1.0;
          alex.root.position.set(-0.95 - (mode === 'act2_ryan_shove' ? shove * 0.25 : 0.2), 0, -0.5);
          alex.root.rotation.set(0, 1.2, 0);
          alex.applyPose(mode === 'act2_ryan_shove' ? blendPoses(POSES.neutral, POSES.ryanRecoil, shove) : POSES.alexKneelRise, {
            smoothTime: poseT,
          });
          alex.setFace({ expression: 'worried', viseme: alexSpeaks });

          ryan.root.visible = true;
          ryan.root.position.set(lerp(1.2, 0.25, mode === 'act2_ryan_approach' ? localT : 1.0), 0, -0.55);
          ryan.root.rotation.set(0, -1.35, 0);
          ryan.applyPose(mode === 'act2_ryan_shove' ? POSES.ryanPunchStrike : POSES.ryanIntimidate, { smoothTime: poseT });
          ryan.setFace({ expression: st.ryanExpr || 'smirk', viseme: ryanSpeaks });

          camera.fov = 36;
          camera.position.set(0.15, 1.38, 2.85 - localT * 0.25);
          camera.lookAt(-0.25, 1.18, -0.5);
        } else {
          alex.root.position.set(-0.85, 0, -0.4);
          alex.root.rotation.set(0, 0.55, 0);
          alex.applyPose(POSES.neutral, { smoothTime: poseT });
          alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks });

          if (st.cast.includes('emma')) {
            emma.root.visible = true;
            emma.root.position.set(0.65, 0, -1.55);
            emma.root.rotation.set(0, -0.45, 0);
            emma.applyPose(mode === 'act2_emma_wave' ? POSES.emmaWave : POSES.neutral, { smoothTime: poseT });
            emma.setFace({ expression: 'happy', viseme: emmaSpeaks });
          }
          if (st.cast.includes('noah')) {
            noah.root.visible = true;
            noah.root.position.set(0.52, 0, -0.2);
            noah.root.rotation.set(0, -0.75, 0);
            noah.applyPose(POSES.neutral, { smoothTime: poseT });
            noah.setFace({ expression: st.noahExpr || 'worried', viseme: noahSpeaks });
          }

          camera.fov = 38;
          camera.position.set(0.2, 1.48, 3.1 - localT * 0.35);
          camera.lookAt(-0.15, 1.25, -0.8);
        }
      }
    }

    // -------------------------------------------------------------------------
    // ACT 3 — FIRST INJURY & LEVEL 1 AWAKENING (Clips 021–040, Basketball Court)
    // -------------------------------------------------------------------------
    else if (clip.act === 3) {
      alex.root.visible = true;
      alex.setBackpackVisible(true);
      alex.setEnergyLevel(energy, t);
      basketball.visible = true;
      basketball.position.set(0.6, 0.125, 1.2);

      if (st.cast.includes('noah')) {
        noah.root.visible = true;
        noah.root.position.set(-2.2, 0, -1.6);
        noah.root.rotation.set(0, 0.65, 0);
        noah.setPhoneVisible(false);
        noah.applyPose(POSES.neutral, { smoothTime: poseT });
        noah.setFace({ expression: st.noahExpr || 'shocked', viseme: noahSpeaks });
      }
      if (st.cast.includes('ryan')) {
        ryan.root.visible = true;
        ryan.root.position.set(1.25, 0, -0.4);
        ryan.root.rotation.set(0, -1.45, 0);
        ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
        ryan.setFace({ expression: st.ryanExpr || 'smirk', viseme: ryanSpeaks });
      }
      if (st.cast.includes('bullyCrew')) {
        bullyCrew.slice(0, 2).forEach((b, idx) => {
          b.root.visible = true;
          b.root.position.set(-2.6 + idx * 0.9, 0, -2.1);
          b.root.rotation.set(0, 0.45, 0);
          b.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
        });
      }

      // Specific dramatic Act 3 choreography beats
      if (mode === 'act3_ball_throw') {
        basketball.position.set(lerp(1.4, -0.5, localT), 1.35 + Math.sin(localT * Math.PI) * 0.45, -0.35);
        alex.root.position.set(-0.7, 0, -0.35);
        alex.root.rotation.set(0, 1.4, 0);
        alex.applyPose(POSES.ryanRecoil, { smoothTime: poseT });
        alex.setFace({ expression: 'shocked', viseme: 'A' });
        camera.fov = 38;
        camera.position.set(0.2, 1.42, 3.6);
        camera.lookAt(0.1, 1.25, -0.35);
      } else if (mode === 'act3_ryan_shove_hard' || mode === 'act3_elbow_injury') {
        alex.root.position.set(-0.85, 0.24, -0.35);
        alex.root.rotation.set(-Math.PI / 2 + 0.22, 0.5, 0.16);
        alex.applyPose(POSES.alexFloorFall, { smoothTime: poseT });
        alex.setFace({ expression: 'shocked', viseme: 'A', injuredCut: true });
        dust.update(new THREE.Vector3(-0.85, 0.12, -0.35), localT);
        camera.fov = 34;
        camera.position.set(-0.25, 0.72, 1.95 - localT * 0.28);
        camera.lookAt(-0.75, 0.36, -0.35);
      } else if (mode === 'act3_blue_spark_first' || mode === 'act3_fast_heal') {
        alex.root.position.set(-0.4, 0, -0.35);
        alex.root.rotation.set(0, 0.4, 0);
        alex.applyPose(POSES.alexKneelRise, { smoothTime: poseT });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', eyeCyanRing: 0.75 });
        alex.setEnergyLevel(lerp(0.22, 0.62, localT), t);
        shockwave.visible = true;
        shockwave.position.set(-0.2, 0.85, -0.1);
        shockwave.rotation.set(0, 0.35, 0);
        shockwave.scale.setScalar(0.35 + localT * 1.15);
        camera.fov = 30;
        camera.position.set(0.25, 0.96, 1.55 - localT * 0.25);
        camera.lookAt(-0.25, 0.88, -0.25);
        accentPos.set(-0.2, 0.9, 0.1);
        accentIntensity = 0.82;
      } else if (mode === 'act3_first_block' || mode === 'act3_accidental_push') {
        alex.root.position.set(-0.45, 0, -0.35);
        alex.root.rotation.set(0, 1.5, 0);
        alex.applyPose(mode === 'act3_first_block' ? POSES.alexFistCatch : POSES.alexPalmPush, { smoothTime: poseT });
        alex.setFace({ expression: 'shocked', viseme: 'rest', eyeCyanRing: 0.65 });
        ryan.root.position.set(mode === 'act3_accidental_push' ? lerp(0.55, 1.75, localT) : 0.45, 0, -0.35);
        ryan.applyPose(mode === 'act3_accidental_push' ? POSES.ryanRecoil : POSES.ryanPunchStrike, { smoothTime: poseT });
        ryan.setFace({ expression: 'shocked', viseme: 'O', comicOverlay: '!' });
        camera.fov = 36;
        camera.position.set(0.15, 1.38, 2.95);
        camera.lookAt(0.15, 1.22, -0.35);
      } else if (mode === 'act3_alex_stares_hands' || mode === 'act3_alex_theory') {
        alex.root.position.set(-0.3, 0, -0.35);
        alex.root.rotation.set(0, 0.22, 0);
        alex.applyPose(POSES.alexStareHands, { smoothTime: poseT });
        alex.setFace({ expression: 'determined', viseme: alexSpeaks, eyeCyanRing: 0.55 });
        if (noah.root.visible) {
          noah.root.position.set(0.95, 0, -0.65);
          noah.root.rotation.set(0, -0.55, 0);
        }
        camera.fov = 32;
        camera.position.set(0.1, 1.42, 2.05 - localT * 0.22);
        camera.lookAt(-0.1, 1.28, -0.35);
      } else {
        alex.root.position.set(-0.65, 0, -0.35);
        alex.root.rotation.set(0, 0.95, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks });
        const angle = ((clip.clipNumber % 5) - 2) * 0.22;
        camera.fov = 38;
        camera.position.set(Math.sin(angle) * 4.4, 1.52, Math.cos(angle) * 4.4 - 0.2);
        camera.lookAt(0.15, 1.2, -0.45);
      }
    }

    // -------------------------------------------------------------------------
    // ACT 4 — TESTING HIS POWER (Clips 041–060: Empty Gym Barbell + Speed + Emma)
    // -------------------------------------------------------------------------
    else if (clip.act === 4) {
      alex.root.visible = true;
      alex.setBackpackVisible(clip.location === 'corridor');
      alex.setEnergyLevel(energy, t);

      if (st.cast.includes('noah')) {
        noah.root.visible = true;
        noah.setPhoneVisible(true);
        noah.root.position.set(1.65, 0, -0.5);
        noah.root.rotation.set(0, -0.78, 0);
        noah.applyPose(mode === 'act4_noah_tries_weight' ? POSES.noahStrainLift : POSES.noahFilming, {
          smoothTime: poseT,
        });
        noah.setFace({
          expression: st.noahExpr || 'shocked',
          viseme: noahSpeaks,
          comicOverlay: mode === 'act4_noah_freakout' ? '!' : 'none',
        });
      }
      if (st.cast.includes('emma')) {
        emma.root.visible = true;
        emma.root.position.set(-2.35 + (mode === 'act4_emma_approaches' ? localT * 1.15 : 0.4), 0, -1.65);
        emma.root.rotation.set(0, 0.58, 0);
        emma.applyPose(POSES.neutral, { smoothTime: poseT });
        emma.setFace({ expression: 'neutral', viseme: emmaSpeaks });
      }

      if (clip.location === 'gym') {
        barbell.visible = true;
        if (mode === 'act4_barbell_press' || mode === 'act4_easy_lift') {
          const lift = smoothstep(0.15, 0.72, localPoseT);
          alex.root.position.set(0, 0, -0.4);
          alex.root.rotation.set(0, 0.14, 0);
          alex.applyPose(blendPoses(POSES.neutral, POSES.alexLiftOverhead, lift), { smoothTime: poseT });
          alex.setFace({ expression: 'determined', viseme: alexSpeaks, eyeCyanRing: 0.6 });
          barbell.position.set(0, lerp(1.52, 2.16, lift), -0.34);
          camera.fov = 38;
          camera.position.set(0.55, lerp(1.15, 1.52, localT), 3.65);
          camera.lookAt(0, 1.38, -0.35);
        } else if (mode === 'act4_noah_tries_weight') {
          noah.root.position.set(0, 0, -0.45);
          noah.root.rotation.set(0, 0.1, 0);
          alex.root.position.set(-1.5, 0, -0.5);
          alex.root.rotation.set(0, 0.6, 0);
          alex.applyPose(POSES.neutral, { smoothTime: poseT });
          barbell.position.set(0, 0.22, -0.2);
          camera.fov = 36;
          camera.position.set(0.4, 1.25, 3.2);
          camera.lookAt(-0.15, 0.9, -0.35);
        } else if (mode === 'act4_speed_dash' || mode === 'act4_jump_hoop') {
          const dashX = mode === 'act4_speed_dash' ? lerp(-3.6, 3.6, easeInOutCubic(localT)) : 0;
          const jumpY = mode === 'act4_jump_hoop' ? Math.sin(localT * Math.PI) * 1.45 : 0;
          alex.root.position.set(dashX, jumpY, -0.6);
          alex.root.rotation.set(0, mode === 'act4_speed_dash' ? Math.PI / 2 : 0.15, 0);
          alex.applyPose(mode === 'act4_jump_hoop' ? POSES.alexLiftOverhead : POSES.alexDodgeWeave, {
            smoothTime: poseT,
          });
          alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', eyeCyanRing: 0.7 });
          barbell.visible = false;
          camera.fov = 42;
          camera.position.set(dashX * 0.35, 1.45 + jumpY * 0.3, 5.2);
          camera.lookAt(dashX * 0.6, 1.3 + jumpY * 0.6, -0.6);
        } else {
          alex.root.position.set(-0.25, 0, -0.45);
          alex.root.rotation.set(0, 0.25, 0);
          alex.applyPose(POSES.neutral, { smoothTime: poseT });
          alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks });
          barbell.position.set(-0.25, 0.22, 0.28);
          camera.fov = 36;
          camera.position.set(0.45, 1.45, 3.35 - localT * 0.2);
          camera.lookAt(-0.2, 1.18, -0.5);
        }
      } else {
        // Clip 60 next-day corridor transition
        alex.root.position.set(0, 0, lerp(1.5, -0.6, localT));
        alex.root.rotation.set(0, Math.PI, 0);
        alex.applyPose(blendPoses(POSES.walkA, POSES.walkB, 0.5 + 0.5 * Math.sin(poseT * 5)), { smoothTime: poseT });
        camera.fov = 38;
        camera.position.set(0.2, 1.45, 3.8 - localT * 0.6);
        camera.lookAt(0, 1.25, -1.0);
      }
    }

    // -------------------------------------------------------------------------
    // ACT 5 — SECOND POWER UPGRADE (Clips 061–078: Corridor Ambush -> Lab Entry)
    // -------------------------------------------------------------------------
    else if (clip.act === 5) {
      alex.root.visible = true;
      alex.setBackpackVisible(true);
      alex.setEnergyLevel(energy, t);

      if (st.cast.includes('ryan')) {
        ryan.root.visible = true;
        ryan.root.position.set(0.95, 0, -0.45);
        ryan.root.rotation.set(0, -1.45, 0);
        ryan.applyPose(
          mode === 'act5_slowmo_fist' || mode === 'act5_grazing_hit' ? POSES.ryanPunchStrike : POSES.ryanIntimidate,
          { smoothTime: poseT }
        );
        ryan.setFace({ expression: st.ryanExpr || 'angry', viseme: ryanSpeaks });
      }
      if (st.cast.includes('emma')) {
        emma.root.visible = true;
        emma.root.position.set(-1.55, 0, -1.75);
        emma.root.rotation.set(0, 0.48, 0);
        emma.applyPose(POSES.emmaWorried, { smoothTime: poseT });
        emma.setFace({ expression: mode === 'act5_emma_witnesses' ? 'shocked' : 'worried', viseme: emmaSpeaks });
      }
      if (st.cast.includes('noah')) {
        noah.root.visible = true;
        noah.root.position.set(1.25, 0, -1.6);
        noah.root.rotation.set(0, -0.52, 0);
        noah.applyPose(POSES.neutral, { smoothTime: poseT });
        noah.setFace({ expression: st.noahExpr || 'worried', viseme: noahSpeaks });
      }

      if (mode === 'act5_slowmo_fist' || mode === 'act5_effortless_dodge_1' || mode === 'act5_weave_combo') {
        const slow = applyTimeDilation(t, clip.startSec + 0.3, clip.startSec + 1.6, 0.32);
        alex.root.position.set(-0.35, 0, -0.4);
        alex.root.rotation.set(0, 1.35, 0);
        alex.applyPose(POSES.alexDodgeWeave, { smoothTime: slow });
        alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', eyeCyanRing: 0.85 });
        camera.fov = 34;
        camera.position.set(lerp(-0.4, 0.5, localT), 1.42, 2.25);
        camera.lookAt(0.15, 1.3, -0.42);
      } else if (mode === 'act5_counter_tap' || mode === 'act5_ryan_retreats') {
        alex.root.position.set(-0.35, 0, -0.42);
        alex.root.rotation.set(0, 1.45, 0);
        alex.applyPose(POSES.alexPalmPush, { smoothTime: poseT });
        alex.setFace({ expression: 'determined', viseme: alexSpeaks, eyeCyanRing: 0.8 });
        ryan.root.position.set(lerp(0.65, 1.65, localT), 0, -0.45);
        ryan.applyPose(POSES.ryanRecoil, { smoothTime: poseT });
        ryan.setFace({ expression: 'terrified', viseme: 'O', comicOverlay: '!' });
        camera.fov = 36;
        camera.position.set(0.15, 1.4, 2.95);
        camera.lookAt(0.35, 1.24, -0.45);
      } else {
        alex.root.position.set(-0.45, 0, -0.45);
        alex.root.rotation.set(0, 0.42, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks, eyeCyanRing: energy > 0.3 ? 0.65 : 0 });
        camera.fov = 38;
        camera.position.set(0.18, 1.45, 3.05 - localT * 0.25);
        camera.lookAt(-0.1, 1.24, -0.8);
      }
    }

    // -------------------------------------------------------------------------
    // ACT 6 — THE SECRET REVEALED (Clips 079–095: Science Lab -> Gym Doors)
    // -------------------------------------------------------------------------
    else if (clip.act === 6) {
      alex.root.visible = true;
      alex.setBackpackVisible(clip.location !== 'science_lab');
      alex.setEnergyLevel(energy, t);

      if (st.cast.includes('emma')) {
        emma.root.visible = true;
        emma.root.position.set(-1.15, 0, -0.85);
        emma.root.rotation.set(0, 0.55, 0);
        emma.applyPose(POSES.emmaWorried, { smoothTime: poseT });
        emma.setFace({ expression: 'worried', viseme: emmaSpeaks });
      }
      if (st.cast.includes('noah')) {
        noah.root.visible = true;
        noah.root.position.set(1.25, 0, -0.85);
        noah.root.rotation.set(0, -0.52, 0);
        noah.applyPose(POSES.neutral, { smoothTime: poseT });
        noah.setFace({ expression: st.noahExpr || 'shocked', viseme: noahSpeaks });
      }
      if (st.cast.includes('teacher')) {
        teacher.root.visible = true;
        teacher.root.position.set(2.15 - localT * 0.6, 0, 0.45);
        teacher.root.rotation.set(0, -1.15, 0);
        teacher.applyPose(POSES.teacherLecturing, { smoothTime: poseT });
        teacher.setFace({ expression: 'neutral', viseme: teacherSpeaks });
      }
      if (st.cast.includes('ryan')) {
        ryan.root.visible = true;
        ryan.root.position.set(1.45, 0, -1.6);
        ryan.root.rotation.set(0, -0.38, 0);
        ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
      }

      if (clip.location === 'science_lab') {
        alex.root.position.set(0, 0, -0.65);
        alex.root.rotation.set(0, 0.12, 0);
        alex.applyPose(mode === 'act6_focus_energy' || mode === 'act6_monitor_spike' ? POSES.alexStareHands : POSES.neutral, {
          smoothTime: poseT,
        });
        alex.setFace({
          expression: energy >= 0.5 ? 'glowing_eyes' : alexFaceExpr,
          viseme: alexSpeaks,
          eyeCyanRing: energy,
        });

        if (mode === 'act6_monitor_spike' || mode === 'act6_danger_warning') {
          camera.fov = 34;
          camera.position.set(0.35, 1.62, 1.85 - localT * 0.25);
          camera.lookAt(0, 1.55, -2.5);
          accentPos.set(0, 1.4, -0.4);
          accentIntensity = 0.85;
        } else {
          camera.fov = 38;
          camera.position.set(lerp(-0.4, 0.4, localT), 1.54, 2.85);
          camera.lookAt(0, 1.28, -0.8);
        }
      } else {
        // Gym doors open / staredown
        if (clip.location === 'gym') {
          studentRing.mesh.visible = true;
          studentRing.update(t, 0.2);
          bleacherCrowd.mesh.visible = true;
          bleacherCrowd.update(t, 0.25);
        }
        alex.root.position.set(-0.6, 0, 0.85 - localT * 0.55);
        alex.root.rotation.set(0, 0.25, 0);
        alex.applyPose(POSES.alexReady, { smoothTime: poseT });
        alex.setFace({ expression: 'determined', viseme: alexSpeaks, eyeCyanRing: energy });
        camera.fov = 38;
        camera.position.set(0.2, 1.48, 4.1 - localT * 0.45);
        camera.lookAt(0.1, 1.25, -0.8);
      }
    }

    // -------------------------------------------------------------------------
    // ACT 7 — MASSIVE SCHOOL FIGHT + DUSK WALK + NIGHT BEDROOM (Clips 096–138)
    // -------------------------------------------------------------------------
    else if (clip.act === 7) {
      alex.root.visible = true;
      alex.setBackpackVisible(clip.location === 'school_exterior');
      alex.setEnergyLevel(energy, t);

      if (clip.location === 'gym') {
        studentRing.mesh.visible = true;
        studentRing.update(t, mode === 'act7_crowd_cheers' ? 0.85 : 0.3);
        bleacherCrowd.mesh.visible = true;
        bleacherCrowd.update(t, mode === 'act7_crowd_cheers' ? 0.9 : 0.3);

        if (st.cast.includes('ryan')) {
          ryan.root.visible = true;
          ryan.root.position.set(1.05, 0, -0.45);
          ryan.root.rotation.set(0, -1.48, 0);
          ryan.applyPose(POSES.ryanIntimidate, { smoothTime: poseT });
          ryan.setFace({ expression: st.ryanExpr || 'angry', viseme: ryanSpeaks });
        }
        if (st.cast.includes('emma')) {
          emma.root.visible = true;
          emma.root.position.set(-2.45, 0, -1.8);
          emma.root.rotation.set(0, 0.55, 0);
          emma.applyPose(POSES.emmaWorried, { smoothTime: poseT });
          emma.setFace({ expression: 'worried', viseme: emmaSpeaks });
        }
        if (st.cast.includes('noah')) {
          noah.root.visible = true;
          noah.root.position.set(2.35, 0, -1.8);
          noah.root.rotation.set(0, -0.62, 0);
          noah.applyPose(POSES.noahFilming, { smoothTime: poseT });
          noah.setFace({ expression: st.noahExpr || 'shocked', viseme: noahSpeaks });
        }
        if (st.cast.includes('bullyCrew')) {
          bullyCrew.forEach((b, idx) => {
            b.root.visible = true;
            const ang = -0.8 + idx * 0.55;
            b.root.position.set(1.4 + Math.cos(ang) * 1.15, 0, -0.5 + Math.sin(ang) * 1.25);
            b.root.rotation.set(0, -1.4, 0);
            b.applyPose(idx % 2 === 0 ? POSES.ryanPunchStrike : POSES.ryanIntimidate, { smoothTime: poseT });
          });
        }

        if (mode === 'act7_ultimate_catch' || mode === 'act7_level4_awakening') {
          alex.root.position.set(-0.5, 0, -0.4);
          alex.root.rotation.set(0, 1.48, 0);
          alex.applyPose(POSES.alexFistCatch, { smoothTime: poseT });
          alex.setFace({ expression: 'glowing_eyes', viseme: alexSpeaks, eyeCyanRing: 1.0 });
          alex.setEnergyLevel(1.0, t);
          if (ryan.root.visible) {
            ryan.root.position.set(0.36, 0, -0.4);
            ryan.applyPose(POSES.ryanPunchStrike, { smoothTime: poseT });
            ryan.setFace({ expression: 'terrified', viseme: 'O', comicOverlay: '!' });
          }
          shockwave.visible = true;
          shockwave.position.set(-0.05, 1.32, -0.38);
          shockwave.rotation.set(0, Math.PI / 2, 0);
          shockwave.scale.setScalar(0.65 + localT * 2.1);
          camera.fov = 34;
          camera.position.set(lerp(-0.4, 0.35, localT), 1.38, 2.35);
          camera.lookAt(-0.05, 1.3, -0.4);
          accentPos.set(-0.05, 1.35, 0.1);
          accentIntensity = 0.98;
        } else if (mode === 'act7_alex_mercy_line') {
          alex.root.position.set(-0.35, 0, -0.3);
          alex.root.rotation.set(0, 0.55, 0);
          alex.applyPose(POSES.neutral, { smoothTime: poseT });
          alex.setFace({ expression: 'determined', viseme: alexSpeaks, eyeCyanRing: 0.7 });
          if (ryan.root.visible) {
            ryan.root.position.set(0.95, 0, -0.4);
            ryan.applyPose(POSES.ryanRecoil, { smoothTime: poseT });
            ryan.setFace({ expression: 'terrified', viseme: 'rest' });
          }
          camera.fov = 34;
          camera.position.set(-0.2, 1.48, 2.25);
          camera.lookAt(0.1, 1.35, -0.35);
        } else {
          const hit = mode === 'act7_body_check' || mode === 'act7_ryan_cheap_hit';
          const shake = hit ? computeImpactCameraShake(t, clip.startSec + 0.85, 0.08, 7.0, 701) : { x: 0, y: 0, roll: 0 };
          alex.root.position.set(-0.55, 0, -0.4);
          alex.root.rotation.set(0, 1.38, 0);
          alex.applyPose(clip.clipNumber % 2 === 0 ? POSES.alexDodgeWeave : POSES.alexPalmPush, { smoothTime: poseT });
          alex.setFace({ expression: energy >= 0.7 ? 'glowing_eyes' : alexFaceExpr, viseme: alexSpeaks, eyeCyanRing: energy });
          const orbit = ((clip.clipNumber % 6) - 2.5) * 0.24;
          camera.fov = 38;
          camera.position.set(Math.sin(orbit) * 3.8 + shake.x, 1.36 + shake.y, Math.cos(orbit) * 3.8 - 0.35);
          camera.lookAt(0.15, 1.24, -0.42);
          camera.rotation.z += shake.roll;
        }
      } else if (clip.location === 'school_exterior') {
        alex.root.position.set(lerp(-0.9, 0.4, localT), 0, 2.6);
        alex.root.rotation.set(0, 1.15, 0);
        alex.applyPose(blendPoses(POSES.walkA, POSES.walkB, 0.5 + 0.5 * Math.sin(poseT * 4.5)), { smoothTime: poseT });
        alex.setFace({ expression: 'neutral', viseme: 'rest' });
        camera.fov = mode === 'act7_hidden_camera' ? 30 : 40;
        camera.position.set(mode === 'act7_hidden_camera' ? 2.8 : 0.4, mode === 'act7_hidden_camera' ? 2.9 : 1.55, 6.8);
        camera.lookAt(0, 1.35, 2.6);
      } else {
        // Alex Bedroom Night (interior or rainy exterior)
        if (mode === 'act7_bedroom_night_ext') {
          alex.root.visible = false;
          camera.fov = 40;
          camera.position.set(1.2, 2.2, 9.0 - localT * 0.7);
          camera.lookAt(0, 2.8, -5.5);
        } else {
          alex.root.position.set(-0.2, 0, -0.4);
          alex.root.rotation.set(0, 0.32, 0);
          alex.applyPose(mode === 'act7_alex_reaches_phone' ? POSES.alexPhoneLook : POSES.alexStareHands, {
            smoothTime: poseT,
          });
          alex.setFace({ expression: alexFaceExpr, viseme: alexSpeaks, eyeCyanRing: energy });
          camera.fov = 34;
          camera.position.set(0.35, 1.48, 2.35 - localT * 0.25);
          camera.lookAt(-0.15, 1.24, -0.45);
          accentPos.set(0.05, 1.2, -0.1);
          accentIntensity = 0.55 + energy * 0.4;
        }
      }
    }

    // -------------------------------------------------------------------------
    // ACT 8 — SHOCKING TWIST (Clips 139–150: Phone Messages, Scientist, Level 6)
    // -------------------------------------------------------------------------
    else {
      if (st.phoneOverlay) {
        alex.root.visible = true;
        alex.root.position.set(-0.3, 0, -0.6);
        alex.applyPose(POSES.alexPhoneLook, { smoothTime: poseT });
        alex.setFace({ expression: 'shocked', viseme: 'rest', eyeCyanRing: 0.45 });
        alex.setEnergyLevel(energy, t);

        camera.fov = 36;
        camera.position.set(0.2, 1.45, 2.2);
        camera.lookAt(-0.2, 1.2, -0.6);
        camera.updateProjectionMatrix();

        phoneOverlay.mesh.visible = true;
        phoneOverlay.setMessage(
          mode === 'act8_incoming_call' ? 'video_call' : 'sms',
          st.phoneOverlay,
          t
        );
        positionOverlayPlane(phoneOverlay.mesh, 1.15);
        dof = { enabled: false };
        sobelStrength = 0.15;
      } else if (mode === 'act8_monitor_level6') {
        scientist.root.visible = true;
        scientist.root.position.set(-1.35, 0, -0.55);
        camera.fov = 40;
        camera.position.set(0, 2.0, 3.6);
        camera.lookAt(0, 2.0, -4.0);
        camera.updateProjectionMatrix();

        monitorOverlay.mesh.visible = true;
        monitorOverlay.update(t);
        positionOverlayPlane(monitorOverlay.mesh, 1.15);
        bloomIntensity = 1.22;
        sobelStrength = 0.08;
      } else if (clip.location === 'secret_lab') {
        scientist.root.visible = true;
        scientist.root.position.set(0, 0, -0.6);
        scientist.root.rotation.set(0, mode === 'act8_lab_wide_reveal' ? 2.45 : 0.14, 0);
        scientist.applyPose(POSES.scientistTalk, { smoothTime: poseT });
        scientist.setFace({ expression: 'neutral', viseme: sciSpeaks });

        if (mode === 'act8_lab_wide_reveal') {
          camera.fov = 44;
          camera.position.set(lerp(0.9, -0.4, localT), 2.1, 4.4 - localT * 0.45);
          camera.lookAt(0, 2.2, -4.8);
        } else {
          scientist.getHeadWorldPosition(_head);
          camera.fov = 30;
          camera.position.set(0.18, _head.y + 0.02, _head.z + lerp(1.42, 1.16, localT));
          camera.lookAt(_head.x, _head.y - 0.02, _head.z);
          dof = { enabled: true, focus: 1.35, focusRange: 0.65, maxblur: 5.5 };
        }
        bloomIntensity = 1.28;
      } else {
        // Alex Bedroom: "What do you mean?" / Blue Energy Surge / Blazing Blue Eyes
        alex.root.visible = true;
        alex.setBackpackVisible(false);
        alex.root.position.set(0, 0, -0.35);
        alex.root.rotation.set(0, 0.12, 0);
        alex.applyPose(mode === 'act8_alex_what_do_you_mean' ? POSES.alexPhoneLook : POSES.alexReady, {
          smoothTime: poseT,
        });
        alex.setFace({
          expression: mode === 'act8_alex_what_do_you_mean' ? 'shocked' : 'glowing_eyes',
          viseme: alexSpeaks,
          eyeCyanRing: energy,
        });
        alex.setEnergyLevel(energy, t);

        alex.getHeadWorldPosition(_head);
        if (mode === 'act8_eyes_blaze_blue') {
          camera.fov = 26;
          camera.position.set(0.05, _head.y + 0.02, _head.z + lerp(1.02, 0.72, localT));
          camera.lookAt(_head.x, _head.y + 0.03, _head.z);
          dof = { enabled: true, focus: camera.position.distanceTo(_head), focusRange: 0.42, maxblur: 7.0 };
          bloomIntensity = 1.36;
        } else {
          camera.fov = 34;
          camera.position.set(0.24, _head.y - 0.08, _head.z + lerp(1.75, 1.38, localT));
          camera.lookAt(_head.x, _head.y - 0.06, _head.z);
          bloomIntensity = 1.28;
        }
        accentPos.copy(_head).add(new THREE.Vector3(0, 0, 0.45));
        accentIntensity = 0.72 + energy * 0.35;
      }
    }

    camera.updateProjectionMatrix();

    syncSceneToonUniforms(scene, {
      ...env.lightConfig,
      accentPos,
      accentIntensity,
      time: t,
    });
    studioRenderer.setDOF(dof);
    studioRenderer.setBloomIntensity(bloomIntensity);
    studioRenderer.setSobelStrength(sobelStrength);
    studioRenderer.render();
    return { clip, localT };
  }

  /**
   * Renders a clean, high-clarity Character Reference Sheet frame for any locked character.
   */
  function renderCharacterReference(
    charId,
    t = 0.5,
    {
      resetCamera = true,
      expression = '',
      viseme = 'rest',
      energyLevel = -1,
      comicOverlay = 'none',
      backpackVisible = true,
    } = {}
  ) {
    hideAllActorsAndOverlays();
    const envKey = charId === 'scientist' ? 'secret_lab' : charId === 'teacher' ? 'classroom' : 'gym';
    const env = setOnlyEnvironment(envKey);
    env.update(t);

    const rig = characters[charId] || alex;
    rig.root.visible = true;
    rig.root.position.set(0, 0, 0);
    rig.root.rotation.set(0, 0.24, 0);

    const defaultExpr =
      charId === 'alex'
        ? 'glowing_eyes'
        : charId === 'ryan'
          ? 'smirk'
          : charId === 'emma'
            ? 'happy'
            : charId === 'noah'
              ? 'happy'
              : 'neutral';
    const effExpr = expression || defaultExpr;
    const effEnergy = energyLevel >= 0 ? energyLevel : charId === 'alex' ? 0.65 : 0;

    if (rig.setBackpackVisible) rig.setBackpackVisible(backpackVisible);
    if (rig.setPhoneVisible) rig.setPhoneVisible(true);

    const pose =
      charId === 'alex'
        ? POSES.alexReady
        : charId === 'ryan'
          ? POSES.ryanIntimidate
          : charId === 'noah'
            ? POSES.noahFilming
            : charId === 'scientist'
              ? POSES.scientistTalk
              : charId === 'teacher'
                ? POSES.teacherLecturing
                : POSES.neutral;

    rig.applyPose(pose, { smoothTime: t });
    rig.setFace({
      expression: effExpr,
      viseme,
      comicOverlay,
      eyeCyanRing: charId === 'alex' ? effEnergy : 0,
    });
    if (rig.setEnergyLevel) rig.setEnergyLevel(effEnergy, t);

    if (resetCamera) {
      const lock = CHARACTER_LOCKS.find((c) => c.id === charId) || CHARACTER_LOCKS[0];
      camera.fov = lock.refCamera.fov;
      camera.position.set(lock.refCamera.pos[0], lock.refCamera.pos[1], lock.refCamera.pos[2]);
      camera.lookAt(lock.refCamera.target[0], lock.refCamera.target[1], lock.refCamera.target[2]);
      camera.updateProjectionMatrix();
    }

    syncSceneToonUniforms(scene, {
      ...env.lightConfig,
      accentPos: new THREE.Vector3(0.15, 1.35, 0.55),
      accentIntensity: charId === 'alex' ? effEnergy * 0.72 : charId === 'scientist' ? 0.45 : 0.0,
      time: t,
    });
    studioRenderer.setDOF({ enabled: false });
    studioRenderer.setBloomIntensity(charId === 'scientist' ? 1.24 : 1.12);
    studioRenderer.setSobelStrength(0.52);
    studioRenderer.render();
  }

  /**
   * Renders a clean Location Reference Sheet frame for any of the 8 locked locations.
   */
  function renderLocationReference(
    locId,
    t = 0.5,
    { resetCamera = true, bedroomMode = 'interior', lockerAngle = 0.65, showScaleRef = false } = {}
  ) {
    hideAllActorsAndOverlays();
    const env = setOnlyEnvironment(locId);
    if (locId === 'alex_house_bedroom') {
      env.setMode(bedroomMode);
    }
    if (locId === 'corridor') {
      env.setLockerOpen(lockerAngle);
    }
    env.update(t);

    if (showScaleRef) {
      alex.root.visible = true;
      alex.root.position.set(0, 0, locId === 'alex_house_bedroom' ? -0.35 : -1.2);
      alex.root.rotation.set(0, 0.2, 0);
      alex.setBackpackVisible(true);
      alex.applyPose(POSES.neutral, { smoothTime: t });
      alex.setFace({ expression: 'neutral', viseme: 'rest' });
      alex.setEnergyLevel(locId === 'secret_lab' ? 0.55 : 0.0, t);
    }

    if (resetCamera) {
      const dc = env.defaultCamera;
      camera.fov = dc.fov;
      if (locId === 'alex_house_bedroom' && bedroomMode === 'exterior') {
        camera.position.set(1.2, 2.2, 9.2);
        camera.lookAt(0, 2.8, -5.5);
      } else {
        camera.position.set(dc.pos[0], dc.pos[1], dc.pos[2]);
        camera.lookAt(dc.target[0], dc.target[1], dc.target[2]);
      }
      camera.updateProjectionMatrix();
    }

    syncSceneToonUniforms(scene, {
      ...env.lightConfig,
      time: t,
    });
    studioRenderer.setDOF({ enabled: false });
    studioRenderer.setBloomIntensity(locId === 'secret_lab' ? 1.24 : 1.1);
    studioRenderer.setSobelStrength(0.58);
    studioRenderer.render();
  }

  return {
    scene,
    camera,
    environments,
    characters,
    renderAtTime,
    renderCharacterReference,
    renderLocationReference,
  };
}
