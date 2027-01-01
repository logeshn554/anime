import * as THREE from 'three';
import { createRng, pick, randRange } from '../../engine/prng.js';
import { createAnimeToonMaterial } from '../../engine/shaders.js';
import { buildHumanoidRig, createHairStrandGeometry } from './rigBase.js';

/**
 * School Student Crowd Generator (THREE.InstancedMesh, 40-60 students in 1 draw call per merged silhouette)
 * + 4 Articulated Bully Crew Members
 */

function mergeGeometriesSimple(geos) {
  let totalVerts = 0;
  let totalIndices = 0;
  const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  for (const g of normalized) {
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    totalVerts += g.attributes.position.count;
    totalIndices += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;
  for (const g of normalized) {
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array, offset * 3);
    normals.set(g.attributes.normal.array, offset * 3);
    uvs.set(g.attributes.uv.array, offset * 2);
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function createStudentBodyGeometry() {
  // Single-draw-call merged stylized student silhouette grounded at y = 0.000
  const parts = [];
  const legL = new THREE.CylinderGeometry(0.055, 0.042, 0.86, 8);
  legL.translate(0.085, 0.43, 0);
  parts.push(legL);

  const legR = new THREE.CylinderGeometry(0.055, 0.042, 0.86, 8);
  legR.translate(-0.085, 0.43, 0);
  parts.push(legR);

  const torso = new THREE.CylinderGeometry(0.16, 0.13, 0.54, 10);
  torso.scale(1.0, 1.0, 0.68);
  torso.translate(0, 1.13, 0);
  parts.push(torso);

  const armL = new THREE.CylinderGeometry(0.042, 0.034, 0.50, 8);
  armL.rotateZ(0.14);
  armL.translate(0.21, 1.12, 0);
  parts.push(armL);

  const armR = new THREE.CylinderGeometry(0.042, 0.034, 0.50, 8);
  armR.rotateZ(-0.14);
  armR.translate(-0.21, 1.12, 0);
  parts.push(armR);

  const head = new THREE.SphereGeometry(0.115, 10, 8);
  head.translate(0, 1.56, 0);
  parts.push(head);

  return mergeGeometriesSimple(parts);
}

/**
 * Generates 40-60 instanced school students in a single InstancedMesh draw call
 * with deterministic idle sway & cheering bounce animation.
 */
export function createStudentCrowd({
  count = 48,
  positions = null,
  seed = 'school_crowd',
  areaBounds = { minX: -8, maxX: 8, minZ: -8, maxZ: -3 },
} = {}) {
  const rng = createRng(seed);
  const geo = createStudentBodyGeometry();
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'StudentCrowd_Instanced';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const palette = [
    new THREE.Color(0x3a486e),
    new THREE.Color(0x4c5a7e),
    new THREE.Color(0x2c3654),
    new THREE.Color(0x637396),
    new THREE.Color(0x8896b3),
    new THREE.Color(0x524663),
  ];

  const meta = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const p = positions && positions[i]
      ? positions[i]
      : {
          x: randRange(rng, areaBounds.minX, areaBounds.maxX),
          y: 0,
          z: randRange(rng, areaBounds.minZ, areaBounds.maxZ),
          rotY: randRange(rng, -0.45, 0.45),
        };
    const scaleY = randRange(rng, 0.92, 1.07);
    const scaleXZ = randRange(rng, 0.92, 1.08);
    meta.push({
      x: p.x,
      y: p.y || 0,
      z: p.z,
      rotY: p.rotY || 0,
      scaleY,
      scaleXZ,
      phase: randRange(rng, 0, Math.PI * 2),
      speed: randRange(rng, 1.6, 2.8),
    });

    dummy.position.set(p.x, p.y || 0, p.z);
    dummy.rotation.set(0, p.rotY || 0, 0);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, pick(rng, palette));
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const update = (t, cheerIntensity = 0.0) => {
    for (let i = 0; i < count; i++) {
      const m = meta[i];
      const sway = Math.sin(t * m.speed + m.phase) * 0.045;
      const bounce = cheerIntensity > 0.01 ? Math.abs(Math.sin(t * 6.5 + m.phase)) * 0.14 * cheerIntensity : 0;
      dummy.position.set(m.x, m.y + bounce, m.z);
      dummy.rotation.set(0, m.rotY, sway);
      dummy.scale.set(m.scaleXZ, m.scaleY * (1 + bounce * 0.15), m.scaleXZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);
  return { mesh, count, update };
}

/**
 * Generates 4 articulated Bully Crew Members backing up Ryan.
 */
export function createBullyCrew(textures) {
  const specs = [
    { name: 'Bully_01', height: 1.81, jacketColor: 0x2b3348, hairColor: 0x241d1a, shoulderWidth: 0.42 },
    { name: 'Bully_02', height: 1.77, jacketColor: 0x3b2c32, hairColor: 0x5c422c, shoulderWidth: 0.40 },
    { name: 'Bully_03', height: 1.83, jacketColor: 0x24343c, hairColor: 0x1a1c26, shoulderWidth: 0.43 },
    { name: 'Bully_04', height: 1.75, jacketColor: 0x3a3542, hairColor: 0x735238, shoulderWidth: 0.39 },
  ];

  return specs.map((sp) => {
    const rig = buildHumanoidRig(
      {
        name: sp.name,
        height: sp.height,
        shoulderWidth: sp.shoulderWidth,
        chestDepth: 0.21,
        waistWidth: 0.29,
        hipWidth: 0.31,
        limbScale: 1.06,
        skinColor: 0xebc5a8,
        shirtColor: 0xe2e6ee,
        jacketColor: sp.jacketColor,
        jacketSleeveColor: sp.jacketColor,
        pantsColor: 0x1e2230,
        shoeColor: 0x222532,
        hairColor: sp.hairColor,
        shortSleeves: false,
        faceProfile: {
          eyeColor: '#3b3330',
          browColor: '#221e24',
          eyeShape: 'narrow',
          lashStyle: 'heavy',
        },
        outlineThickness: 0.0021,
      },
      textures
    );

    const s = rig.scale;
    const r = rig.headRadius;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.07, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
      rig.materials.hairMat
    );
    cap.position.set(0, 0.024 * s, -0.014 * s);
    cap.rotation.x = -0.22;
    rig.joints.hairGroup.add(cap);

    const tuft = new THREE.Mesh(createHairStrandGeometry(0.095 * s, 0.03 * s), rig.materials.hairMat);
    tuft.position.set(0, 0.11 * s, 0.088 * s);
    tuft.rotation.set(-1.1, 0, -0.25);
    rig.joints.hairSway.add(tuft);

    rig.setFace({ expression: 'smirk' });
    return rig.finalizeOutlines();
  });
}
