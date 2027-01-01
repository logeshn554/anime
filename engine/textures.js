import * as THREE from 'three';
import { createRng, fbm2D, randRange } from './prng.js';

/**
 * Procedural Painterly Texture Engine (HTML5 Canvas2D, 100% Seeded, Zero External Files)
 * Generates rich anime-painted surfaces so zero flat plastic materials exist.
 */

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { repeat = [1, 1], isColor = true, maxAnisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMapleGymFloorTextures(maxAnisotropy = 8) {
  const w = 1024;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('maple_gym_floor');

  ctx.fillStyle = '#c88c4b';
  ctx.fillRect(0, 0, w, h);

  const plankRows = 24;
  const rowH = h / plankRows;

  for (let row = 0; row < plankRows; row++) {
    const y = row * rowH;
    const cols = 4;
    const offset = (row % 2) * (w / (cols * 2)) + randRange(rng, -24, 24);
    for (let c = -1; c <= cols; c++) {
      const x = c * (w / cols) + offset;
      const pw = w / cols;
      const hueShift = randRange(rng, -9, 10);
      const lum = 54 + randRange(rng, -7, 8);
      ctx.fillStyle = `hsl(${31 + hueShift * 0.45}, ${54 + randRange(rng, -8, 8)}%, ${lum}%)`;
      ctx.fillRect(x, y, pw + 1, rowH + 1);

      // Painterly wood grain streaks
      for (let g = 0; g < 6; g++) {
        const gy = y + randRange(rng, 2, rowH - 2);
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(92, 52, 22, 0.14)' : 'rgba(255, 228, 178, 0.14)';
        ctx.lineWidth = randRange(rng, 0.8, 2.2);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(
          x + pw * 0.33,
          gy + randRange(rng, -3, 3),
          x + pw * 0.66,
          gy + randRange(rng, -3, 3),
          x + pw,
          gy + randRange(rng, -2, 2)
        );
        ctx.stroke();
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(54, 32, 18, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, y, pw, rowH);
    }
  }

  // Subtle varnished scuff marks
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(255, 244, 215, ${randRange(rng, 0.04, 0.1)})`;
    ctx.lineWidth = randRange(rng, 1, 3);
    const sx = randRange(rng, 0, w);
    const sy = randRange(rng, 0, h);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + randRange(rng, -40, 40), sy + randRange(rng, -12, 12));
    ctx.stroke();
  }

  // Subtle roughness map for specular polish variation
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(512, 512);
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24; i++) {
    const shade = Math.floor(randRange(rng, 42, 74));
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rCtx.fillRect(0, (i * 512) / 24, 512, 512 / 24 - 1);
  }

  return {
    map: finalizeTexture(canvas, { repeat: [4, 4], isColor: true, maxAnisotropy }),
    roughnessMap: finalizeTexture(rCanvas, { repeat: [4, 4], isColor: false, maxAnisotropy }),
  };
}

export function createWeatheredBrickTexture(maxAnisotropy = 8) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('weathered_brick');

  // Cool mortar base
  ctx.fillStyle = '#8b8a92';
  ctx.fillRect(0, 0, w, h);

  const rows = 16;
  const cols = 8;
  const bw = w / cols;
  const bh = h / rows;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + off + 2;
      const y = r * bh + 2;
      const hue = 11 + randRange(rng, -6, 9);
      const sat = 42 + randRange(rng, -10, 12);
      const light = 42 + randRange(rng, -9, 9);
      ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
      ctx.fillRect(x, y, bw - 4, bh - 4);

      // Painterly brush highlight & shadow lip
      ctx.fillStyle = 'rgba(255, 226, 200, 0.14)';
      ctx.fillRect(x, y, bw - 4, 4);
      ctx.fillStyle = 'rgba(32, 26, 48, 0.22)';
      ctx.fillRect(x, y + bh - 8, bw - 4, 4);
    }
  }

  // Subtle grime washes
  for (let i = 0; i < 45; i++) {
    const gx = randRange(rng, 0, w);
    const gy = randRange(rng, 0, h);
    const gr = randRange(rng, 18, 65);
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
    grad.addColorStop(0, 'rgba(38, 42, 68, 0.14)');
    grad.addColorStop(1, 'rgba(38, 42, 68, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }

  return finalizeTexture(canvas, { repeat: [3, 2], isColor: true, maxAnisotropy });
}

export function createStuccoWallTexture(maxAnisotropy = 8, tint = '#dfd9cc') {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng(`stucco_${tint}`);

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // Painterly gouache mottling
  for (let i = 0; i < 220; i++) {
    const x = randRange(rng, 0, w);
    const y = randRange(rng, 0, h);
    const rx = randRange(rng, 14, 72);
    const ry = randRange(rng, 8, 36);
    const warm = rng() > 0.45;
    ctx.fillStyle = warm
      ? `rgba(255, 246, 232, ${randRange(rng, 0.05, 0.14)})`
      : `rgba(74, 84, 118, ${randRange(rng, 0.04, 0.11)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, randRange(rng, -0.4, 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine plaster speckles
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(40,44,64,0.08)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(randRange(rng, 0, w), randRange(rng, 0, h), 2, 2);
  }

  return finalizeTexture(canvas, { repeat: [2, 2], isColor: true, maxAnisotropy });
}

export function createScuffedLockerTexture(maxAnisotropy = 8) {
  const w = 512;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('scuffed_locker');

  // Painted steel slate-blue base
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#556e8c');
  grad.addColorStop(0.5, '#485f7c');
  grad.addColorStop(1, '#3b4f69');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Outer door bevel seam
  ctx.strokeStyle = '#1f293c';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(210, 228, 250, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  // Top & bottom louver vents
  const drawLouvers = (startY) => {
    for (let i = 0; i < 6; i++) {
      const ly = startY + i * 24;
      ctx.fillStyle = '#1c2436';
      ctx.fillRect(76, ly, w - 152, 11);
      ctx.fillStyle = 'rgba(220, 236, 255, 0.25)';
      ctx.fillRect(76, ly + 11, w - 152, 3);
    }
  };
  drawLouvers(88);
  drawLouvers(h - 240);

  // Metal number plate
  ctx.fillStyle = '#cbd4df';
  ctx.fillRect(w / 2 - 48, 255, 96, 40);
  ctx.strokeStyle = '#232b3e';
  ctx.lineWidth = 3;
  ctx.strokeRect(w / 2 - 48, 255, 96, 40);
  ctx.fillStyle = '#1b1d2e';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('204', w / 2, 284);

  // Scuffs & brushed steel scratches
  for (let i = 0; i < 85; i++) {
    const sx = randRange(rng, 24, w - 24);
    const sy = randRange(rng, 24, h - 24);
    ctx.strokeStyle = rng() > 0.35 ? 'rgba(225, 236, 248, 0.16)' : 'rgba(24, 30, 48, 0.24)';
    ctx.lineWidth = randRange(rng, 1, 2.5);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + randRange(rng, -38, 38), sy + randRange(rng, -16, 16));
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createAsphaltCourtTexture(maxAnisotropy = 8) {
  const w = 1024;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('asphalt_court');

  // Painted outdoor court teal-slate & warm terracotta key
  ctx.fillStyle = '#47525e';
  ctx.fillRect(0, 0, w, h);

  // Granular asphalt noise
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(randRange(rng, 52, 108));
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.28)`;
    ctx.fillRect(randRange(rng, 0, w), randRange(rng, 0, h), randRange(rng, 1.5, 4), randRange(rng, 1.5, 4));
  }

  // Painted court lines
  ctx.strokeStyle = 'rgba(242, 245, 250, 0.88)';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, w - 96, h - 96);

  // Half-court line & center circle
  ctx.beginPath();
  ctx.moveTo(48, h / 2);
  ctx.lineTo(w - 48, h / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 105, 0, Math.PI * 2);
  ctx.stroke();

  // Key areas (terracotta paint)
  ctx.fillStyle = 'rgba(176, 88, 62, 0.72)';
  ctx.fillRect(w / 2 - 110, 48, 220, 230);
  ctx.fillRect(w / 2 - 110, h - 278, 220, 230);
  ctx.strokeRect(w / 2 - 110, 48, 220, 230);
  ctx.strokeRect(w / 2 - 110, h - 278, 220, 230);

  // 3-point arcs
  ctx.beginPath();
  ctx.arc(w / 2, 110, 310, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h - 110, 310, 1.12 * Math.PI, 1.88 * Math.PI);
  ctx.stroke();

  // Weathering cracks
  ctx.strokeStyle = 'rgba(22, 26, 36, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    let cx = randRange(rng, 40, w - 40);
    let cy = randRange(rng, 40, h - 40);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += randRange(rng, -35, 35);
      cy += randRange(rng, -35, 35);
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createChalkboardTexture(maxAnisotropy = 8) {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('science_chalkboard');

  ctx.fillStyle = '#233a32';
  ctx.fillRect(0, 0, w, h);

  // Eraser chalk dust clouds
  for (let i = 0; i < 42; i++) {
    const x = randRange(rng, 0, w);
    const y = randRange(rng, 0, h);
    const r = randRange(rng, 35, 130);
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(235, 245, 238, 0.08)');
    g.addColorStop(1, 'rgba(235, 245, 238, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Title: HUMAN BODY
  ctx.fillStyle = 'rgba(245, 248, 242, 0.92)';
  ctx.font = 'bold 48px "Outfit", sans-serif';
  ctx.fillText('HUMAN BODY', 60, 88);
  ctx.strokeStyle = 'rgba(245, 248, 242, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(58, 102);
  ctx.lineTo(395, 102);
  ctx.stroke();

  // Chalk notes & adaptation formulas
  ctx.font = '24px monospace';
  ctx.fillStyle = 'rgba(234, 242, 236, 0.85)';
  ctx.fillText('1. Micro-Trauma -> Hypertrophy', 62, 165);
  ctx.fillText('2. Neural Pathway Myelination', 62, 212);
  ctx.fillText('3. ATP / Cellular Regeneration', 62, 259);
  ctx.fillStyle = 'rgba(130, 224, 255, 0.9)';
  ctx.fillText('? Adaptation Limit = UNKNOWN', 62, 326);

  // Stylized chalk human silhouette diagram on right
  const cx = 770;
  ctx.strokeStyle = 'rgba(242, 247, 244, 0.82)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, 130, 28, 0, Math.PI * 2); // head
  ctx.moveTo(cx, 158);
  ctx.lineTo(cx, 310); // spine
  ctx.moveTo(cx - 58, 195);
  ctx.lineTo(cx + 58, 195); // shoulders
  ctx.moveTo(cx - 58, 195);
  ctx.lineTo(cx - 72, 300); // L arm
  ctx.moveTo(cx + 58, 195);
  ctx.lineTo(cx + 72, 300); // R arm
  ctx.moveTo(cx, 310);
  ctx.lineTo(cx - 38, 438); // L leg
  ctx.moveTo(cx, 310);
  ctx.lineTo(cx + 38, 438); // R leg
  ctx.stroke();

  // Callout lines
  ctx.strokeStyle = 'rgba(255, 220, 140, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 30, 130);
  ctx.lineTo(cx + 110, 118);
  ctx.moveTo(cx + 12, 225);
  ctx.lineTo(cx + 110, 225);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 226, 156, 0.88)';
  ctx.font = '18px monospace';
  ctx.fillText('CNS', cx + 118, 124);
  ctx.fillText('MYOFIBRILS', cx + 118, 232);

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createBrushedWoodTexture(maxAnisotropy = 8, dark = false) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng(dark ? 'brushed_wood_dark' : 'brushed_wood_warm');

  ctx.fillStyle = dark ? '#5b3f2d' : '#966847';
  ctx.fillRect(0, 0, w, h);

  const strips = 10;
  const sh = h / strips;
  for (let i = 0; i < strips; i++) {
    const y = i * sh;
    ctx.fillStyle = dark
      ? `hsl(${24 + randRange(rng, -4, 4)}, 34%, ${24 + randRange(rng, -4, 5)}%)`
      : `hsl(${27 + randRange(rng, -5, 5)}, 38%, ${42 + randRange(rng, -5, 6)}%)`;
    ctx.fillRect(0, y, w, sh);
    for (let g = 0; g < 12; g++) {
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(28, 16, 10, 0.18)' : 'rgba(255, 222, 185, 0.1)';
      ctx.lineWidth = randRange(rng, 1, 2.4);
      const gy = y + randRange(rng, 2, sh - 2);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.quadraticCurveTo(w * 0.5, gy + randRange(rng, -5, 5), w, gy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20, 12, 10, 0.35)';
    ctx.fillRect(0, y, w, 2);
  }

  return finalizeTexture(canvas, { repeat: [2, 2], isColor: true, maxAnisotropy });
}

export function createWetLabConcreteTextures(maxAnisotropy = 8) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(w, h);
  const rng = createRng('wet_lab_concrete');

  ctx.fillStyle = '#252c3d';
  ctx.fillRect(0, 0, w, h);

  // Brutalist panel grid + smooth painterly concrete tones
  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += 8) {
      const n = fbm2D(x * 0.015, y * 0.015, 3, 42);
      const lum = Math.floor(32 + n * 30);
      ctx.fillStyle = `rgb(${lum}, ${lum + 7}, ${lum + 20})`;
      ctx.fillRect(x, y, 8, 8);
    }
  }

  // Smooth organic wet puddles on roughness map (zero blocky pixels)
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) {
    const px = randRange(rng, 20, w - 20);
    const py = randRange(rng, 20, h - 20);
    const rx = randRange(rng, 45, 130);
    const grad = rCtx.createRadialGradient(px, py, rx * 0.15, px, py, rx);
    grad.addColorStop(0, 'rgba(18, 18, 18, 0.92)');
    grad.addColorStop(0.55, 'rgba(38, 38, 38, 0.65)');
    grad.addColorStop(1, 'rgba(200, 200, 200, 0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(px, py, rx, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Expansion joints & tie-rod dots
  ctx.strokeStyle = 'rgba(12, 16, 26, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  for (const px of [36, w / 2 - 36, w / 2 + 36, w - 36]) {
    for (const py of [36, h / 2 - 36, h / 2 + 36, h - 36]) {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle cyan sheen in puddle troughs
  for (let i = 0; i < 18; i++) {
    const px = randRange(rng, 40, w - 40);
    const py = randRange(rng, 40, h - 40);
    const pr = randRange(rng, 22, 65);
    const grad = ctx.createRadialGradient(px, py, 2, px, py, pr);
    grad.addColorStop(0, 'rgba(0, 190, 235, 0.12)');
    grad.addColorStop(1, 'rgba(0, 190, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  return {
    map: finalizeTexture(canvas, { repeat: [3, 3], isColor: true, maxAnisotropy }),
    roughnessMap: finalizeTexture(rCanvas, { repeat: [3, 3], isColor: false, maxAnisotropy }),
  };
}

export function createFabricWeaveTexture(maxAnisotropy = 8) {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('fabric_weave');

  ctx.fillStyle = '#e6e8ef';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(40, 48, 72, 0.08)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y, w, 2);
  }
  for (let x = 0; x < w; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(40, 48, 72, 0.07)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x, 0, 2, h);
  }
  // Subtle painterly cloth folds
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = `rgba(38, 50, 94, ${randRange(rng, 0.04, 0.09)})`;
    ctx.lineWidth = randRange(rng, 4, 14);
    const x = randRange(rng, 0, w);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + randRange(rng, -24, 24), h * 0.5, x + randRange(rng, -18, 18), h);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeat: [3, 3], isColor: true, maxAnisotropy });
}

export function createLinoleumTileTexture(maxAnisotropy = 8) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = createRng('linoleum_tile');

  ctx.fillStyle = '#cfd5df';
  ctx.fillRect(0, 0, w, h);

  const cells = 4;
  const s = w / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const shade = (r + c) % 2 === 0 ? '#d8dde6' : '#c6cedb';
      ctx.fillStyle = shade;
      ctx.fillRect(c * s, r * s, s, s);
      ctx.strokeStyle = 'rgba(54, 64, 86, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * s, r * s, s, s);
    }
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(60, 74, 98, 0.14)' : 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(randRange(rng, 0, w), randRange(rng, 0, h), 3, 2);
  }

  return finalizeTexture(canvas, { repeat: [5, 5], isColor: true, maxAnisotropy });
}

export function createAnatomyMonitorTexture(maxAnisotropy = 8) {
  const w = 512;
  const h = 320;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#091524';
  ctx.fillRect(0, 0, w, h);

  // Subtle grid
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Header
  ctx.fillStyle = '#00d9ff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('BIO-ADAPTATION ANATOMY SCAN', 22, 34);

  // Body wireframe silhouette
  const cx = 132;
  ctx.strokeStyle = '#38e8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 92, 18, 0, Math.PI * 2);
  ctx.moveTo(cx, 110);
  ctx.lineTo(cx, 206);
  ctx.moveTo(cx - 38, 134);
  ctx.lineTo(cx + 38, 134);
  ctx.moveTo(cx - 38, 134);
  ctx.lineTo(cx - 48, 200);
  ctx.moveTo(cx + 38, 134);
  ctx.lineTo(cx + 48, 200);
  ctx.moveTo(cx, 206);
  ctx.lineTo(cx - 24, 286);
  ctx.moveTo(cx, 206);
  ctx.lineTo(cx + 24, 286);
  ctx.stroke();

  // Telemetry bars
  const labels = ['BONE DENSITY', 'FAST-TWITCH', 'SYNAPSE RATE', 'RECOVERY'];
  const vals = [0.76, 0.88, 0.94, 0.98];
  ctx.font = '14px monospace';
  for (let i = 0; i < labels.length; i++) {
    const y = 92 + i * 50;
    ctx.fillStyle = '#9fe9ff';
    ctx.fillText(labels[i], 238, y);
    ctx.fillStyle = 'rgba(0, 217, 255, 0.16)';
    ctx.fillRect(238, y + 8, 232, 14);
    ctx.fillStyle = '#00d9ff';
    ctx.fillRect(238, y + 8, 232 * vals[i], 14);
  }

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createSurveillanceMonitorTexture(maxAnisotropy = 8) {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, w, h);

  // Subtle scanlines
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = 'rgba(0, 217, 255, 0.04)';
    ctx.fillRect(0, y, w, 1);
  }

  // Border frame
  ctx.strokeStyle = '#00d9ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Critical banner
  ctx.fillStyle = 'rgba(0, 217, 255, 0.16)';
  ctx.fillRect(36, 36, w - 72, 84);
  ctx.strokeStyle = '#00d9ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, w - 72, 84);

  ctx.fillStyle = '#7bf2ff';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LEVEL 6 ACTIVATION INITIATED', w / 2, 92);

  // Waveform graph
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4ad8f5';
  ctx.font = '20px monospace';
  ctx.fillText('SUBJECT 01 // BIO-RESONANCE WAVEFORM', 52, 164);

  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 52; x < 620; x += 6) {
    const t = (x - 52) / 568;
    const amp = 48 * Math.sin(t * Math.PI);
    const y = 250 + Math.sin(t * 42) * amp * 0.7 + Math.cos(t * 17) * amp * 0.35;
    if (x === 52) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Chamber matrix on right
  ctx.fillStyle = '#9beeff';
  ctx.font = '18px monospace';
  const chambers = ['CHAMBER A-01: STABLE', 'CHAMBER A-02: STABLE', 'CHAMBER A-03: SURGE', 'CHAMBER A-04: LOCKED'];
  chambers.forEach((txt, idx) => {
    const cy = 180 + idx * 66;
    ctx.fillStyle = idx === 2 ? 'rgba(255, 72, 96, 0.24)' : 'rgba(0, 217, 255, 0.14)';
    ctx.fillRect(660, cy, 310, 48);
    ctx.strokeStyle = idx === 2 ? '#ff5570' : '#00d9ff';
    ctx.strokeRect(660, cy, 310, 48);
    ctx.fillStyle = idx === 2 ? '#ff96a8' : '#aef6ff';
    ctx.fillText(txt, 676, cy + 31);
  });

  // Bottom bar
  ctx.fillStyle = '#6adbf2';
  ctx.font = '20px monospace';
  ctx.fillText('NEURAL OUTPUT: 412%   CELLULAR MITOSIS: 8.4x   CONTAINMENT: ACTIVE', 52, 444);

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createSmartphoneUITexture(maxAnisotropy = 8) {
  const w = 256;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#0e1525';
  ctx.fillRect(0, 0, w, h);

  // Camera viewfinder gradient
  const grad = ctx.createLinearGradient(0, 60, 0, 410);
  grad.addColorStop(0, '#2a3d5f');
  grad.addColorStop(0.5, '#1b2c49');
  grad.addColorStop(1, '#121c2e');
  ctx.fillStyle = grad;
  ctx.fillRect(14, 54, w - 28, 356);

  // Recording header
  ctx.fillStyle = '#ff4455';
  ctx.beginPath();
  ctx.arc(34, 30, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef4ff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('REC 00:14', 48, 36);

  // Cyan focus brackets
  ctx.strokeStyle = '#00d9ff';
  ctx.lineWidth = 3;
  const bx = 68;
  const by = 148;
  const bs = 120;
  ctx.beginPath();
  ctx.moveTo(bx, by + 24); ctx.lineTo(bx, by); ctx.lineTo(bx + 24, by);
  ctx.moveTo(bx + bs - 24, by); ctx.lineTo(bx + bs, by); ctx.lineTo(bx + bs, by + 24);
  ctx.moveTo(bx, by + bs - 24); ctx.lineTo(bx, by + bs); ctx.lineTo(bx + 24, by + bs);
  ctx.moveTo(bx + bs - 24, by + bs); ctx.lineTo(bx + bs, by + bs); ctx.lineTo(bx + bs, by + bs - 24);
  ctx.stroke();

  // Shutter button
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, 456, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ff4455';
  ctx.beginPath();
  ctx.arc(w / 2, 456, 17, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, { repeat: [1, 1], isColor: true, maxAnisotropy });
}

export function createContactShadowTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(24, 30, 56, 0.72)');
  grad.addColorStop(0.55, 'rgba(28, 36, 68, 0.36)');
  grad.addColorStop(1, 'rgba(28, 36, 68, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftParticleTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(220, 245, 255, 0.65)');
  grad.addColorStop(1, 'rgba(180, 235, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedLibrary = null;

export function getTextureLibrary(maxAnisotropy = 8) {
  if (cachedLibrary) return cachedLibrary;
  const maple = createMapleGymFloorTextures(maxAnisotropy);
  const wetLab = createWetLabConcreteTextures(maxAnisotropy);

  cachedLibrary = {
    mapleFloor: maple.map,
    mapleRoughness: maple.roughnessMap,
    brick: createWeatheredBrickTexture(maxAnisotropy),
    stuccoWarm: createStuccoWallTexture(maxAnisotropy, '#e4ddd0'),
    stuccoCool: createStuccoWallTexture(maxAnisotropy, '#cfd7e3'),
    locker: createScuffedLockerTexture(maxAnisotropy),
    asphaltCourt: createAsphaltCourtTexture(maxAnisotropy),
    chalkboard: createChalkboardTexture(maxAnisotropy),
    brushedWood: createBrushedWoodTexture(maxAnisotropy, false),
    darkWood: createBrushedWoodTexture(maxAnisotropy, true),
    wetLabConcrete: wetLab.map,
    wetLabRoughness: wetLab.roughnessMap,
    fabric: createFabricWeaveTexture(maxAnisotropy),
    linoleum: createLinoleumTileTexture(maxAnisotropy),
    anatomyMonitor: createAnatomyMonitorTexture(maxAnisotropy),
    surveillanceMonitor: createSurveillanceMonitorTexture(maxAnisotropy),
    smartphoneUI: createSmartphoneUITexture(maxAnisotropy),
    contactShadow: createContactShadowTexture(),
    softParticle: createSoftParticleTexture(),
  };

  return cachedLibrary;
}
