import * as THREE from 'three';
import { getTextureLibrary } from '../engine/textures.js';
import { syncSceneToonUniforms } from '../engine/shaders.js';
import {
  applyHitStop,
  blendPoses,
  computeImpactCameraShake,
  evaluateLipSync,
  quantizeOnTwos,
  smoothstep,
} from '../engine/anim.js';

import { createAlexRig } from '../assets/characters/alex.js';
import { createRyanRig } from '../assets/characters/ryan.js';
import { createEmmaRig } from '../assets/characters/emma.js';
import { createNoahRig } from '../assets/characters/noah.js';
import { createTeacherRig } from '../assets/characters/teacher.js';
import { createScientistRig } from '../assets/characters/scientist.js';
import { createBullyCrew, createStudentCrowd } from '../assets/characters/crowd.js';

import { createGymEnvironment } from '../assets/environments/gym.js';
import { createSchoolExteriorEnvironment } from '../assets/environments/school_exterior.js';
import { createCorridorEnvironment } from '../assets/environments/corridor.js';
import { createScienceLabEnvironment } from '../assets/environments/science_lab.js';
import { createBasketballCourtEnvironment } from '../assets/environments/basketball_court.js';
import { createAlexHouseBedroomEnvironment } from '../assets/environments/alex_house_bedroom.js';
import { createSecretLabEnvironment } from '../assets/environments/secret_lab.js';

/**
 * Scene 00: 5-Second Look-Dev Calibration & Audit Showcase (120 frames @ 24fps)
 * Showcases all core Hybrid 2.5D Anime visual pillars:
 *  - Shot 01 (0.00 - 1.25s, audit @ 0.40s): Wide Gym + Planar Floor Reflection + Volumetric Sun Shafts
 *  - Shot 02 (1.25 - 2.50s, audit @ 1.80s): Tight Shallow-DOF Close-Up of Alex's 2D Face & Level 4 Cyan Veins
 *  - Shot 03 (2.50 - 3.75s, audit @ 3.00s): Clean 4-Lead Silhouette, Scale & Ink-Outline Lineup
 *  - Shot 04 (3.75 - 4.50s, audit @ 4.10s): Underground Secret Lab Containment Chambers & Monitor Wall
 *  - Shot 05 (4.50 - 5.00s, audit @ 4.75s): Low-Angle Gym Action Beat (Hit-Stop, Cyan Aura Surge, Comic Overlay)
 */

export const SCENE_META = {
  id: 'scene_00_lookdev',
  title: 'Scene 00 — Look-Dev Test',
  duration: 5.0,
  fps: 24,
  auditShots: [
    { index: 1, t: 0.40, id: 'wide_gym', label: '01 Wide Gym & Reflection' },
    { index: 2, t: 1.80, id: 'alex_closeup', label: '02 Alex Face & Level 4 Veins' },
    { index: 3, t: 3.00, id: 'four_leads', label: '03 Four Leads Silhouette' },
    { index: 4, t: 4.10, id: 'secret_lab', label: '04 Secret Lab Containment' },
    { index: 5, t: 4.75, id: 'action_beat', label: '05 Gym Action & Hit-Stop' },
  ],
};

export function getLookdevShotAtTime(t) {
  if (t < 1.25) return SCENE_META.auditShots[0];
  if (t < 2.50) return SCENE_META.auditShots[1];
  if (t < 3.75) return SCENE_META.auditShots[2];
  if (t < 4.50) return SCENE_META.auditShots[3];
  return SCENE_META.auditShots[4];
}

// Reusable expressive anime character poses
const POSES = {
  neutral: {
    leftShoulder: [0.04, 0, 0.08],
    rightShoulder: [0.04, 0, -0.08],
    leftElbow: [-0.14, 0, 0],
    rightElbow: [-0.14, 0, 0],
  },
  alexReady: {
    pelvis: [0, 0.22, 0],
    pelvisDrop: 0.04,
    spine: [0.08, -0.14, 0],
    head: [-0.04, -0.08, 0],
    leftShoulder: [-0.45, 0.15, 0.22],
    leftElbow: [-1.18, 0.1, 0],
    rightShoulder: [-0.62, -0.25, -0.24],
    rightElbow: [-1.35, -0.15, 0],
    leftHip: [-0.18, 0, 0.06],
    leftKnee: [0.24, 0, 0],
    rightHip: [0.16, 0, -0.06],
    rightKnee: [0.14, 0, 0],
  },
  alexCloseUpFist: {
    pelvis: [0, 0.12, 0],
    spine: [0.05, -0.08, 0],
    head: [-0.03, -0.05, 0.03],
    rightShoulder: [-1.12, 0.28, -0.16],
    rightElbow: [-1.05, 0.22, 0.18],
    rightWrist: [0.15, 0.2, 0],
    leftShoulder: [0.1, 0, 0.12],
    leftElbow: [-0.35, 0, 0],
  },
  ryanIntimidate: {
    pelvis: [0, -0.18, 0],
    spine: [0.06, 0.12, 0],
    head: [0.04, 0.06, 0],
    leftShoulder: [0.12, 0, 0.22],
    leftElbow: [-0.35, 0, -0.2],
    rightShoulder: [-0.38, -0.12, -0.26],
    rightElbow: [-0.72, 0, 0],
    leftHip: [-0.06, 0, 0.08],
    rightHip: [0.06, 0, -0.08],
  },
  ryanRecoil: {
    pelvis: [0, -0.25, 0],
    pelvisDrop: 0.05,
    spine: [-0.16, 0.15, 0.06],
    head: [-0.12, 0.1, -0.08],
    leftShoulder: [-0.85, 0.35, 0.55],
    leftElbow: [-0.65, 0, 0],
    rightShoulder: [-0.75, -0.3, -0.62],
    rightElbow: [-0.55, 0, 0],
    leftHip: [-0.22, 0, 0.08],
    leftKnee: [0.28, 0, 0],
    rightHip: [0.18, 0, -0.08],
    rightKnee: [0.18, 0, 0],
  },
  emmaWorried: {
    spine: [0.04, 0.08, 0],
    head: [0.03, -0.12, 0.06],
    leftShoulder: [-0.42, -0.25, 0.12],
    leftElbow: [-1.12, -0.22, 0],
    rightShoulder: [-0.38, 0.22, -0.12],
    rightElbow: [-1.06, 0.2, 0],
  },
  noahFilming: {
    spine: [0.05, -0.1, 0],
    head: [0.02, 0.08, 0],
    rightShoulder: [-1.08, 0.18, -0.12],
    rightElbow: [-0.95, 0.15, 0],
    leftShoulder: [-0.32, 0.1, 0.14],
    leftElbow: [-0.88, 0, 0],
  },
  scientistInspect: {
    spine: [0.08, 0, 0],
    head: [-0.14, 0.16, 0],
    leftShoulder: [-0.55, 0.2, 0.12],
    leftElbow: [-1.02, 0, 0],
    rightShoulder: [0.08, 0, -0.12],
    rightElbow: [-0.28, 0, 0],
  },
};

const ALEX_LOOKDEV_LIPSYNC = [
  { start: 1.45, end: 1.60, viseme: 'M' },
  { start: 1.60, end: 1.76, viseme: 'E' },
  { start: 1.76, end: 1.94, viseme: 'A' },
  { start: 1.94, end: 2.10, viseme: 'O' },
  { start: 2.10, end: 2.24, viseme: 'FV' },
  { start: 2.24, end: 2.40, viseme: 'rest' },
];

export function createLookdevStudio(studioRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, studioRenderer.width / studioRenderer.height, 0.1, 140);
  studioRenderer.attachScene(scene, camera);

  const maxAniso = studioRenderer.renderer.capabilities.getMaxAnisotropy();
  const textures = getTextureLibrary(maxAniso);

  // Build all 7 reusable environments
  const environments = {
    gym: createGymEnvironment(textures),
    school_exterior: createSchoolExteriorEnvironment(textures),
    corridor: createCorridorEnvironment(textures),
    science_lab: createScienceLabEnvironment(textures),
    basketball_court: createBasketballCourtEnvironment(textures),
    alex_house_bedroom: createAlexHouseBedroomEnvironment(textures),
    secret_lab: createSecretLabEnvironment(textures),
  };

  Object.values(environments).forEach((env) => {
    env.group.visible = false;
    scene.add(env.group);
  });

  // Build all 7 character rigs
  const alex = createAlexRig(textures);
  const ryan = createRyanRig(textures);
  const emma = createEmmaRig(textures);
  const noah = createNoahRig(textures);
  const teacher = createTeacherRig(textures);
  const scientist = createScientistRig(textures);
  const bullyCrew = createBullyCrew(textures);

  // Student crowd seated/standing along gym bleachers (single InstancedMesh draw call)
  const bleacherCrowdPos = [];
  for (let i = 0; i < 48; i++) {
    const tier = i % 4;
    const rowIdx = Math.floor(i / 4);
    bleacherCrowdPos.push({
      x: -11.4 + (4 - tier) * 0.62,
      y: (tier + 1) * 0.42 + 0.04,
      z: -5.8 + rowIdx * 0.96,
      rotY: Math.PI / 2,
    });
  }
  const crowd = createStudentCrowd({ count: 48, positions: bleacherCrowdPos, seed: 'gym_crowd' });
  const crowdGroup = new THREE.Group();
  crowdGroup.name = 'CrowdAndCrewGroup';
  crowdGroup.add(crowd.mesh);
  bullyCrew.forEach((b, idx) => {
    b.root.position.set(-1.6 + idx * 1.05, 0, -2.8);
    crowdGroup.add(b.root);
  });

  const characters = {
    alex,
    ryan,
    emma,
    noah,
    teacher,
    scientist,
  };

  Object.values(characters).forEach((c) => {
    c.root.visible = false;
    scene.add(c.root);
  });
  crowdGroup.visible = false;
  scene.add(crowdGroup);

  const _scratchHead = new THREE.Vector3();

  function setOnlyEnvironment(envKey) {
    for (const [k, env] of Object.entries(environments)) {
      env.group.visible = k === envKey;
    }
    const active = environments[envKey] || environments.gym;
    scene.background = new THREE.Color(active.lightConfig.background || 0x161d2e);
    return active;
  }

  function hideAllCharacters() {
    Object.values(characters).forEach((c) => {
      c.root.visible = false;
    });
    crowdGroup.visible = false;
  }

  /**
   * Pure deterministic timeline evaluator: window.renderAtTime(t)
   * Renders the 5-second Look-Dev reel (or switches to inspector modes when requested).
   */
  function renderLookdevAtTime(rawT, { onTwos = true } = {}) {
    const t = Math.max(0, Math.min(SCENE_META.duration, rawT));
    const shot = getLookdevShotAtTime(t);
    const poseT = quantizeOnTwos(t, onTwos, SCENE_META.fps);

    hideAllCharacters();

    if (shot.id === 'wide_gym') {
      // SHOT 01: Wide School Gym + Planar Maple Floor Reflection + Overhead God-Rays
      const gym = setOnlyEnvironment('gym');
      gym.setLightFlicker(1.0);
      gym.update(t);

      // Position all 4 leads on the polished maple court + student crowd on bleachers
      alex.root.visible = true;
      alex.root.position.set(-1.35, 0, -0.35);
      alex.root.rotation.set(0, 0.55, 0);
      alex.setBackpackVisible(true);
      alex.applyPose(POSES.alexReady, { smoothTime: t });
      alex.setFace({ expression: 'glowing_eyes', viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.85, t);

      ryan.root.visible = true;
      ryan.root.position.set(1.55, 0, -0.85);
      ryan.root.rotation.set(0, -0.68, 0);
      ryan.applyPose(POSES.ryanIntimidate, { smoothTime: t });
      ryan.setFace({ expression: 'smirk', viseme: 'rest', comicOverlay: 'none' });

      emma.root.visible = true;
      emma.root.position.set(-3.15, 0, -2.15);
      emma.root.rotation.set(0, 0.42, 0);
      emma.applyPose(POSES.emmaWorried, { smoothTime: t });
      emma.setFace({ expression: 'worried', viseme: 'rest', comicOverlay: 'none' });

      noah.root.visible = true;
      noah.root.position.set(3.25, 0, -2.05);
      noah.root.rotation.set(0, -0.52, 0);
      noah.setPhoneVisible(true);
      noah.applyPose(POSES.noahFilming, { smoothTime: t });
      noah.setFace({ expression: 'shocked', viseme: 'rest', comicOverlay: 'none' });

      // Show instanced student crowd on bleachers (hide bully crew for clean lead read)
      crowdGroup.visible = true;
      crowd.mesh.visible = true;
      bullyCrew.forEach((b) => { b.root.visible = false; });
      crowd.update(t, 0.15);

      const dolly = t * 0.28;
      camera.fov = 40;
      camera.position.set(0.25 - dolly * 0.18, 1.85, 6.2 - dolly);
      camera.lookAt(0.05, 1.25, -1.2);
      camera.updateProjectionMatrix();

      syncSceneToonUniforms(scene, {
        ...gym.lightConfig,
        accentPos: new THREE.Vector3(-1.35, 1.2, -0.35),
        accentIntensity: 0.48,
        time: t,
      });
      studioRenderer.setDOF({ enabled: false });
      studioRenderer.setBloomIntensity(1.1);
      studioRenderer.setSobelStrength(0.6);
    } else if (shot.id === 'alex_closeup') {
      // SHOT 02: Tight Shallow-DOF Close-Up of Alex's 2D Animated Face & Level 4 Cyan Veins
      const gym = setOnlyEnvironment('gym');
      gym.setLightFlicker(1.0);
      gym.update(t);

      alex.root.visible = true;
      alex.root.position.set(0, 0, 0);
      alex.root.rotation.set(0, 0.16, 0);
      alex.setBackpackVisible(false);

      const localT = smoothstep(1.25, 2.35, poseT);
      const pose = blendPoses(POSES.alexReady, POSES.alexCloseUpFist, localT);
      alex.applyPose(pose, { smoothTime: t, autoBlink: false });

      const viseme = evaluateLipSync(t, ALEX_LOOKDEV_LIPSYNC);
      alex.setFace({
        expression: 'glowing_eyes',
        viseme,
        blink: t > 2.28 && t < 2.40 ? Math.sin(((t - 2.28) / 0.12) * Math.PI) : 0,
        comicOverlay: 'none',
      });
      alex.setEnergyLevel(0.96, t);

      // Background silhouettes softly out of focus behind Alex
      ryan.root.visible = true;
      ryan.root.position.set(2.1, 0, -4.4);
      ryan.root.rotation.set(0, -0.2, 0);
      ryan.applyPose(POSES.ryanIntimidate, { smoothTime: t });

      emma.root.visible = true;
      emma.root.position.set(-2.2, 0, -4.8);
      emma.root.rotation.set(0, 0.25, 0);
      emma.applyPose(POSES.emmaWorried, { smoothTime: t });

      const push = (t - 1.25) * 0.12;
      camera.fov = 30;
      camera.position.set(0.24 - push * 0.12, 1.56, 1.52 - push);
      alex.getHeadWorldPosition(_scratchHead);
      camera.lookAt(_scratchHead.x - 0.02, _scratchHead.y - 0.04, _scratchHead.z);
      camera.updateProjectionMatrix();

      const focusDist = camera.position.distanceTo(_scratchHead);
      syncSceneToonUniforms(scene, {
        ...gym.lightConfig,
        accentPos: new THREE.Vector3(-0.22, 1.38, 0.35),
        accentIntensity: 0.72,
        time: t,
      });
      studioRenderer.setDOF({
        enabled: true,
        focus: focusDist,
        focusRange: 0.58,
        maxblur: 7.5,
      });
      studioRenderer.setBloomIntensity(1.25);
      studioRenderer.setSobelStrength(0.42);
    } else if (shot.id === 'four_leads') {
      // SHOT 03: Clean 4-Lead Lineup — Silhouette, Height Scale & Ink-Outline Verification
      const gym = setOnlyEnvironment('gym');
      gym.setLightFlicker(1.0);
      gym.update(t);

      // Ordered left-to-right to clearly showcase exact 1:1 meter height ratios
      // Ryan (1.86m), Alex (1.73m), Noah (1.71m), Emma (1.66m)
      ryan.root.visible = true;
      ryan.root.position.set(-1.95, 0, -0.4);
      ryan.root.rotation.set(0, 0.14, 0);
      ryan.applyPose(POSES.ryanIntimidate, { smoothTime: t });
      ryan.setFace({ expression: 'smirk', viseme: 'rest', comicOverlay: 'none' });

      alex.root.visible = true;
      alex.root.position.set(-0.62, 0, -0.2);
      alex.root.rotation.set(0, 0.05, 0);
      alex.setBackpackVisible(true);
      alex.applyPose(POSES.neutral, { smoothTime: t });
      alex.setFace({ expression: 'determined', viseme: 'rest', comicOverlay: 'none' });
      alex.setEnergyLevel(0.68, t);

      noah.root.visible = true;
      noah.root.position.set(0.68, 0, -0.25);
      noah.root.rotation.set(0, -0.06, 0);
      noah.setPhoneVisible(true);
      noah.applyPose(POSES.noahFilming, { smoothTime: t });
      noah.setFace({ expression: 'happy', viseme: 'rest', comicOverlay: '?' });

      emma.root.visible = true;
      emma.root.position.set(1.92, 0, -0.4);
      emma.root.rotation.set(0, -0.14, 0);
      emma.applyPose(POSES.neutral, { smoothTime: t });
      emma.setFace({ expression: 'happy', viseme: 'rest', comicOverlay: 'none' });

      camera.fov = 36;
      camera.position.set(0, 1.32, 5.45);
      camera.lookAt(0, 0.96, -0.3);
      camera.updateProjectionMatrix();

      syncSceneToonUniforms(scene, {
        ...gym.lightConfig,
        accentIntensity: 0.25,
        accentPos: new THREE.Vector3(-0.62, 1.2, -0.2),
        time: t,
      });
      studioRenderer.setDOF({ enabled: false });
      studioRenderer.setBloomIntensity(1.0);
      studioRenderer.setSobelStrength(0.55);
    } else if (shot.id === 'secret_lab') {
      // SHOT 04: Dark Brutalist Underground Secret Lab Containment Glow + Elderly Scientist
      const lab = setOnlyEnvironment('secret_lab');
      lab.update(t);

      scientist.root.visible = true;
      scientist.root.position.set(-1.35, 0, -0.55);
      scientist.root.rotation.set(0, 2.55, 0); // angled watching containment pods & monitor wall
      scientist.applyPose(POSES.scientistInspect, { smoothTime: t });
      scientist.setFace({ expression: 'neutral', viseme: 'rest', comicOverlay: 'none' });

      const pan = (t - 3.75) * 0.45;
      camera.fov = 45;
      camera.position.set(0.75 - pan * 0.3, 2.05, 4.35 - pan * 0.25);
      camera.lookAt(0, 2.35, -5.2);
      camera.updateProjectionMatrix();

      syncSceneToonUniforms(scene, {
        ...lab.lightConfig,
        time: t,
      });
      studioRenderer.setDOF({ enabled: false });
      studioRenderer.setBloomIntensity(1.28);
      studioRenderer.setSobelStrength(0.66);
    } else {
      // SHOT 05: Low-Angle Dramatic Gym Action Beat with 2-Frame Hit-Stop + Camera Impact Shake
      const gym = setOnlyEnvironment('gym');
      const hit = applyHitStop(t, 4.68, 2, SCENE_META.fps);
      const actionT = hit.time;
      gym.setLightFlicker(hit.frozen ? 0.55 : 0.92 + 0.08 * Math.sin(t * 28));
      gym.update(actionT);

      const surge = smoothstep(4.50, 4.72, actionT);
      alex.root.visible = true;
      alex.root.position.set(-0.95 + surge * 0.42, 0, 0.25);
      alex.root.rotation.set(0, 0.78, 0);
      alex.setBackpackVisible(false);
      alex.applyPose(blendPoses(POSES.alexReady, POSES.alexCloseUpFist, surge), { smoothTime: actionT });
      alex.setFace({ expression: 'glowing_eyes', viseme: 'A', comicOverlay: 'none' });
      alex.setEnergyLevel(1.0, actionT);

      ryan.root.visible = true;
      ryan.root.position.set(1.25 + surge * 0.35, 0, -0.55);
      ryan.root.rotation.set(0, -0.78, 0);
      ryan.applyPose(blendPoses(POSES.ryanIntimidate, POSES.ryanRecoil, surge), { smoothTime: actionT });
      ryan.setFace({ expression: 'shocked', viseme: 'O', comicOverlay: '!' });

      emma.root.visible = true;
      emma.root.position.set(-2.75, 0, -1.9);
      emma.root.rotation.set(0, 0.55, 0);
      emma.applyPose(POSES.emmaWorried, { smoothTime: actionT });
      emma.setFace({ expression: 'shocked', viseme: 'O', comicOverlay: '!' });

      noah.root.visible = true;
      noah.root.position.set(2.9, 0, -1.8);
      noah.root.rotation.set(0, -0.62, 0);
      noah.setPhoneVisible(true);
      noah.applyPose(POSES.noahFilming, { smoothTime: actionT });
      noah.setFace({ expression: 'terrified', viseme: 'A', comicOverlay: 'sweat' });

      const shake = computeImpactCameraShake(t, 4.68, 0.09, 6.5, 404);
      camera.fov = 38;
      camera.position.set(0.15 + shake.x, 0.92 + shake.y, 4.45);
      camera.lookAt(0.1, 1.25, -0.45);
      camera.rotation.z += shake.roll;
      camera.updateProjectionMatrix();

      syncSceneToonUniforms(scene, {
        ...gym.lightConfig,
        accentPos: new THREE.Vector3(-0.55, 1.3, 0.25),
        accentIntensity: 0.92,
        time: actionT,
      });
      studioRenderer.setDOF({ enabled: false });
      studioRenderer.setBloomIntensity(1.3);
      studioRenderer.setSobelStrength(0.62);
    }

    studioRenderer.render();
    return shot;
  }

  /**
   * Environment Inspector mode: lets director inspect all 7 reusable film environments interactively.
   */
  function renderEnvironmentInspector(envKey, t, { bedroomMode = 'interior', lockerAngle = 0.72, resetCamera = false } = {}) {
    hideAllCharacters();
    const env = setOnlyEnvironment(envKey);
    if (envKey === 'alex_house_bedroom') {
      env.setMode(bedroomMode);
    }
    if (envKey === 'corridor') {
      env.setLockerOpen(lockerAngle);
    }
    env.update(t);

    // Place Alex as a 1.73m scale reference standing cleanly on the floor
    alex.root.visible = true;
    alex.root.position.set(0, 0, envKey === 'alex_house_bedroom' ? -0.35 : -1.2);
    alex.root.rotation.set(0, 0.2, 0);
    alex.setBackpackVisible(true);
    alex.applyPose(POSES.neutral, { smoothTime: t });
    alex.setFace({ expression: 'neutral', viseme: 'rest', comicOverlay: 'none' });
    alex.setEnergyLevel(envKey === 'secret_lab' ? 0.65 : 0.15, t);

    if (resetCamera) {
      const dc = env.defaultCamera;
      camera.fov = dc.fov;
      if (envKey === 'alex_house_bedroom' && bedroomMode === 'exterior') {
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
    studioRenderer.setBloomIntensity(1.12);
    studioRenderer.setSobelStrength(0.60);
    studioRenderer.render();
  }

  /**
   * Character Rig Inspector mode: lets director inspect all 7 rigs, expressions, visemes, and cyan veins.
   */
  function renderCharacterInspector(charKey, t, {
    expression = 'determined',
    viseme = 'rest',
    energyLevel = 0.75,
    comicOverlay = 'none',
    backpackVisible = true,
    resetCamera = false,
  } = {}) {
    const gym = setOnlyEnvironment('gym');
    gym.update(t);
    hideAllCharacters();

    if (charKey === 'crowd') {
      crowdGroup.visible = true;
      crowd.mesh.visible = true;
      bullyCrew.forEach((b, idx) => {
        b.root.visible = true;
        b.root.position.set(-1.65 + idx * 1.1, 0, -0.4);
        b.root.rotation.set(0, 0, 0);
        b.applyPose(POSES.ryanIntimidate, { smoothTime: t });
        b.setFace({ expression, viseme, comicOverlay });
      });
      crowd.update(t, 0.45);
      if (resetCamera) {
        camera.fov = 40;
        camera.position.set(0, 1.55, 5.6);
        camera.lookAt(0, 1.1, -0.8);
        camera.updateProjectionMatrix();
      }
    } else {
      const rig = characters[charKey] || alex;
      rig.root.visible = true;
      rig.root.position.set(0, 0, 0);
      rig.root.rotation.set(0, 0.24, 0);
      if (rig.setBackpackVisible) rig.setBackpackVisible(backpackVisible);
      if (rig.setPhoneVisible) rig.setPhoneVisible(true);
      rig.applyPose(charKey === 'alex' && energyLevel > 0.4 ? POSES.alexReady : POSES.neutral, {
        smoothTime: t,
      });
      rig.setFace({ expression, viseme, comicOverlay });
      rig.setEnergyLevel(energyLevel, t);

      if (resetCamera) {
        camera.fov = 34;
        camera.position.set(0.35, 1.28, 3.15);
        camera.lookAt(0, 1.02, 0);
        camera.updateProjectionMatrix();
      }
    }

    syncSceneToonUniforms(scene, {
      ...gym.lightConfig,
      accentPos: new THREE.Vector3(0, 1.35, 0.4),
      accentIntensity: charKey === 'alex' ? energyLevel * 0.7 : 0.0,
      time: t,
    });
    studioRenderer.setDOF({ enabled: false });
    studioRenderer.setBloomIntensity(1.18);
    studioRenderer.setSobelStrength(0.54);
    studioRenderer.render();
  }

  return {
    scene,
    camera,
    environments,
    characters,
    crowd,
    bullyCrew,
    renderLookdevAtTime,
    renderEnvironmentInspector,
    renderCharacterInspector,
  };
}
