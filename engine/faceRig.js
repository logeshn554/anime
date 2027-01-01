import * as THREE from 'three';

/**
 * High-Resolution 2D Canvas Projected Anime Face Rig
 * Supports 11 Expressions + 6 Lip-Sync Visemes (rest, A, E, O, M, FV)
 * + Smooth Eyelid Blink + Glowing Cyan Bio-Energy Eyes + 2D Comic Overlays (?, !, sweat)
 */

export const FACE_EXPRESSIONS = [
  'neutral',
  'determined',
  'shocked',
  'terrified',
  'angry',
  'smirk',
  'embarrassed',
  'worried',
  'happy',
  'glowing_eyes',
  'injured_eyebrow_cut',
];

export const VISEMES = ['rest', 'A', 'E', 'O', 'M', 'FV'];

export class AnimeFaceRig {
  constructor(profile = {}) {
    this.profile = {
      skinColor: profile.skinColor || '#f2cfb8',
      eyeColor: profile.eyeColor || '#4d3528',
      eyeHighlight: profile.eyeHighlight || '#8c6244',
      browColor: profile.browColor || '#1e1f2d',
      eyeShape: profile.eyeShape || 'sharp', // sharp | wide | gentle | narrow | mature
      lashStyle: profile.lashStyle || 'standard', // standard | feminine | heavy
      hasFreckles: Boolean(profile.hasFreckles),
      isOlder: Boolean(profile.isOlder),
      ...profile,
    };

    this.state = {
      expression: 'neutral',
      viseme: 'rest',
      blink: 0,
      energyGlow: 0,
      eyeCyanRing: 0,
      injuredCut: false,
      sweatSlide: 0,
      comicOverlay: 'none', // none | ? | ! | sweat
      gazeX: 0,
      gazeY: 0,
    };

    this._lastKey = '';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    // Separate emissive canvas for selective cyan eye bloom
    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = 256;
    this.emissiveCanvas.height = 256;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d');
    this.emissiveTexture = new THREE.CanvasTexture(this.emissiveCanvas);
    this.emissiveTexture.colorSpace = THREE.SRGBColorSpace;

    // Floating 2D comic overlay billboard (?, !, sweat drop)
    this.comicCanvas = document.createElement('canvas');
    this.comicCanvas.width = 256;
    this.comicCanvas.height = 256;
    this.comicCtx = this.comicCanvas.getContext('2d');
    this.comicTexture = new THREE.CanvasTexture(this.comicCanvas);
    this.comicTexture.colorSpace = THREE.SRGBColorSpace;

    this.redraw(true);
  }

  setState(patch) {
    Object.assign(this.state, patch);
    this.redraw(false);
  }

  redraw(force = false) {
    const s = this.state;
    const key = `${s.expression}|${s.viseme}|${s.blink.toFixed(2)}|${s.energyGlow.toFixed(2)}|${s.eyeCyanRing.toFixed(2)}|${s.injuredCut ? 1 : 0}|${s.sweatSlide.toFixed(2)}|${s.comicOverlay}|${s.gazeX.toFixed(2)}|${s.gazeY.toFixed(2)}`;
    if (!force && key === this._lastKey) return;
    this._lastKey = key;

    const ctx = this.ctx;
    const eCtx = this.emissiveCtx;
    const W = 512;
    const H = 512;

    ctx.clearRect(0, 0, W, H);
    eCtx.clearRect(0, 0, 256, 256);

    const expr = s.expression;
    const isGlowing = expr === 'glowing_eyes' || s.energyGlow > 0.3;
    const glowStrength = expr === 'glowing_eyes' ? Math.max(0.85, s.energyGlow) : s.energyGlow;

    // Cheek blush for embarrassed or happy
    if (expr === 'embarrassed' || expr === 'happy') {
      const alpha = expr === 'embarrassed' ? 0.55 : 0.25;
      for (const cx of [140, 372]) {
        const grad = ctx.createRadialGradient(cx, 314, 6, cx, 314, 52);
        grad.addColorStop(0, `rgba(244, 108, 122, ${alpha})`);
        grad.addColorStop(1, 'rgba(244, 108, 122, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, 314, 52, 0, Math.PI * 2);
        ctx.fill();
      }
      if (expr === 'embarrassed') {
        ctx.strokeStyle = 'rgba(218, 72, 92, 0.75)';
        ctx.lineWidth = 3;
        for (const baseX of [118, 354]) {
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(baseX + i * 11, 304);
            ctx.lineTo(baseX + i * 11 - 6, 326);
            ctx.stroke();
          }
        }
      }
    }

    // Draw Left & Right Eyes
    this._drawEye(ctx, eCtx, 168, 240, -1, isGlowing, glowStrength);
    this._drawEye(ctx, eCtx, 344, 240, 1, isGlowing, glowStrength);

    // Draw Eyebrows
    this._drawEyebrows(ctx, expr);

    // Injured eyebrow cut + procedural crimson blood trickle (works standalone or layered on any expression)
    if (expr === 'injured_eyebrow_cut' || s.injuredCut) {
      ctx.strokeStyle = '#8b1424';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(316, 158);
      ctx.lineTo(348, 194);
      ctx.stroke();
      ctx.strokeStyle = '#d11e38';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(334, 180);
      ctx.quadraticCurveTo(345, 214, 342, 248);
      ctx.quadraticCurveTo(340, 266, 344, 282);
      ctx.stroke();
      // Small crimson droplet highlight at tip
      ctx.fillStyle = '#c81c36';
      ctx.beginPath();
      ctx.arc(344, 284, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anime Nose Wedge Shadow
    ctx.fillStyle = 'rgba(72, 56, 86, 0.34)';
    ctx.beginPath();
    ctx.moveTo(256, 266);
    ctx.lineTo(246, 314);
    ctx.lineTo(260, 318);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b1d2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(250, 313);
    ctx.lineTo(261, 317);
    ctx.stroke();

    // Subtle age lines for Mr. Anderson / Elderly Scientist
    if (this.profile.isOlder) {
      ctx.strokeStyle = 'rgba(54, 48, 72, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(212, 338);
      ctx.quadraticCurveTo(202, 366, 212, 392);
      ctx.moveTo(300, 338);
      ctx.quadraticCurveTo(310, 366, 300, 392);
      ctx.stroke();
    }

    // Draw Mouth (6 visemes modulated by expression)
    this._drawMouth(ctx, expr, s.viseme);

    // Draw temple sweat drop directly on face for worried/terrified/embarrassed/sweatSlide
    if (expr === 'worried' || expr === 'terrified' || s.comicOverlay === 'sweat' || s.sweatSlide > 0.01) {
      const sy = s.sweatSlide * 72;
      ctx.fillStyle = '#a8e8ff';
      ctx.strokeStyle = '#1b1d2e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(418, 134 + sy);
      ctx.bezierCurveTo(436, 166 + sy, 434, 194 + sy, 418, 196 + sy);
      ctx.bezierCurveTo(402, 194 + sy, 400, 166 + sy, 418, 134 + sy);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(413, 174 + sy, 4, 8, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw floating 2D Comic Overlay texture (?, !, sweat)
    this._drawComicOverlay(s.comicOverlay);

    this.texture.needsUpdate = true;
    this.emissiveTexture.needsUpdate = true;
    this.comicTexture.needsUpdate = true;
  }

  _drawEye(ctx, eCtx, cx, cy, side, isGlowing, glowStrength) {
    const s = this.state;
    const expr = s.expression;
    const shape = this.profile.eyeShape;

    let eyeW = shape === 'wide' ? 54 : shape === 'narrow' ? 46 : 50;
    let eyeH = shape === 'wide' ? 44 : shape === 'narrow' ? 28 : 36;

    if (expr === 'shocked' || expr === 'terrified') eyeH *= 1.18;
    if (expr === 'angry' || expr === 'determined' || expr === 'smirk') eyeH *= 0.84;

    const openFactor = Math.max(0.05, 1.0 - s.blink);
    const curH = eyeH * openFactor;

    ctx.save();
    ctx.translate(cx, cy);

    // Closed-eye arc when blinking or happy squint
    if (openFactor < 0.14 || (expr === 'happy' && s.blink > 0.4)) {
      ctx.strokeStyle = '#1b1d2e';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-eyeW * 0.85, 4);
      ctx.quadraticCurveTo(0, expr === 'happy' ? -18 : 12, eyeW * 0.85, 4);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Sclera clip shape
    ctx.beginPath();
    ctx.moveTo(-eyeW, 0);
    ctx.quadraticCurveTo(0, -curH * 1.15, eyeW, -curH * 0.15 * side);
    ctx.quadraticCurveTo(0, curH * 0.95, -eyeW, 0);
    ctx.closePath();
    ctx.fillStyle = isGlowing ? '#dcfbff' : '#f7f8fc';
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Top sclera cool shadow band (signature anime look)
    ctx.fillStyle = isGlowing ? 'rgba(0, 196, 255, 0.25)' : 'rgba(38, 50, 94, 0.22)';
    ctx.fillRect(-eyeW, -curH * 1.2, eyeW * 2, curH * 0.65);

    // Iris
    const irisRadius = (expr === 'terrified' || expr === 'shocked') ? 16 : 26;
    const gx = s.gazeX * 10;
    const gy = s.gazeY * 6;
    const irisGrad = ctx.createRadialGradient(gx, gy - 4, 3, gx, gy, irisRadius);
    if (isGlowing) {
      irisGrad.addColorStop(0, '#ffffff');
      irisGrad.addColorStop(0.32, '#4df3ff');
      irisGrad.addColorStop(0.75, '#00c8ff');
      irisGrad.addColorStop(1, '#006ca8');
    } else {
      irisGrad.addColorStop(0, this.profile.eyeHighlight);
      irisGrad.addColorStop(0.65, this.profile.eyeColor);
      irisGrad.addColorStop(1, '#1a1524');
    }

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(gx, gy + 2, irisRadius * 0.92, irisRadius * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris rim ring
    ctx.strokeStyle = isGlowing ? '#00d9ff' : '#1b1d2e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Pupil
    const pupilR = (expr === 'terrified' || expr === 'shocked') ? 6 : 11;
    ctx.fillStyle = isGlowing ? '#e8ffff' : '#141524';
    ctx.beginPath();
    ctx.arc(gx, gy + 2, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // Electric-cyan ignition ring inside brown pupils (Shot 07 power awakening)
    if (s.eyeCyanRing > 0.02 && !isGlowing) {
      ctx.strokeStyle = `rgba(0, 217, 255, ${Math.min(1, s.eyeCyanRing)})`;
      ctx.lineWidth = 3.2 + s.eyeCyanRing * 2.4;
      ctx.beginPath();
      ctx.arc(gx, gy + 2, pupilR + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dual anime specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(gx - 9, gy - 9, 7, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + 8, gy + 9, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end sclera clip

    // Upper lash line (dark indigo #1b1d2e)
    ctx.strokeStyle = '#1b1d2e';
    ctx.lineWidth = this.profile.lashStyle === 'feminine' ? 10 : this.profile.lashStyle === 'heavy' ? 11 : 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-eyeW - 3, 2);
    ctx.quadraticCurveTo(0, -curH * 1.18, eyeW + 4, -curH * 0.14 * side);
    ctx.stroke();

    // Feminine outer wing lash for Emma
    if (this.profile.lashStyle === 'feminine') {
      const wingX = side < 0 ? -eyeW - 3 : eyeW + 4;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(wingX, 0);
      ctx.lineTo(wingX + side * 12, -10);
      ctx.stroke();
    }

    // Subtle lower lash & eyelid crease
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = 'rgba(27, 29, 46, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-eyeW * 0.65, curH * 0.68);
    ctx.quadraticCurveTo(0, curH * 0.92, eyeW * 0.65, curH * 0.62);
    ctx.stroke();

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(27, 29, 46, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-eyeW * 0.68, -curH * 1.18);
    ctx.quadraticCurveTo(0, -curH * 1.52, eyeW * 0.68, -curH * 1.12);
    ctx.stroke();

    ctx.restore();

    // Paint bright cyan emissive mask for Selective UnrealBloom when Alex powers up or ignites pupil ring
    const ringGlow = Math.max(isGlowing ? glowStrength : 0, s.eyeCyanRing * 0.72);
    if (ringGlow > 0.05 && openFactor > 0.2) {
      const ex = cx * 0.5;
      const ey = cy * 0.5;
      const rad = (isGlowing ? 22 : 13) * (0.65 + ringGlow * 0.55);
      const eg = eCtx.createRadialGradient(ex, ey, 2, ex, ey, rad);
      eg.addColorStop(0, `rgba(180, 252, 255, ${Math.min(1, ringGlow * 1.15)})`);
      eg.addColorStop(0.5, `rgba(0, 217, 255, ${Math.min(1, ringGlow * 0.95)})`);
      eg.addColorStop(1, 'rgba(0, 217, 255, 0)');
      eCtx.fillStyle = eg;
      eCtx.beginPath();
      eCtx.arc(ex, ey, rad, 0, Math.PI * 2);
      eCtx.fill();
    }
  }

  _drawEyebrows(ctx, expr) {
    ctx.strokeStyle = this.profile.browColor;
    ctx.lineWidth = this.profile.lashStyle === 'heavy' ? 11 : 8;
    ctx.lineCap = 'round';

    const drawPair = (lStart, lCtrl, lEnd, rStart, rCtrl, rEnd) => {
      ctx.beginPath();
      ctx.moveTo(lStart[0], lStart[1]);
      ctx.quadraticCurveTo(lCtrl[0], lCtrl[1], lEnd[0], lEnd[1]);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rStart[0], rStart[1]);
      ctx.quadraticCurveTo(rCtrl[0], rCtrl[1], rEnd[0], rEnd[1]);
      ctx.stroke();
    };

    if (expr === 'angry' || expr === 'determined' || expr === 'glowing_eyes' || expr === 'injured_eyebrow_cut') {
      const dip = expr === 'angry' ? 28 : 18;
      drawPair([112, 180], [166, 178], [216, 182 + dip], [400, 180], [346, 178], [296, 182 + dip]);
    } else if (expr === 'shocked' || expr === 'terrified') {
      drawPair([114, 166], [166, 138], [216, 160], [398, 166], [346, 138], [296, 160]);
    } else if (expr === 'worried' || expr === 'embarrassed') {
      drawPair([112, 188], [166, 176], [216, 158], [400, 188], [346, 176], [296, 158]);
    } else if (expr === 'smirk') {
      drawPair([112, 186], [166, 174], [216, 182], [400, 168], [346, 156], [296, 180]);
    } else {
      drawPair([112, 184], [166, 170], [216, 178], [400, 184], [346, 170], [296, 178]);
    }
  }

  _drawMouth(ctx, expr, viseme) {
    const mx = 256;
    const my = 374;
    ctx.strokeStyle = '#1b1d2e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Open speech visemes override closed rest mouth
    if (viseme === 'A' || viseme === 'O' || viseme === 'E') {
      const rx = viseme === 'E' ? 42 : viseme === 'A' ? 32 : 22;
      const ry = viseme === 'A' ? 28 : viseme === 'O' ? 26 : 16;
      ctx.fillStyle = '#5c1f2e';
      ctx.beginPath();
      ctx.ellipse(mx, my + 4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Upper teeth strip
      ctx.fillStyle = '#f8f9fc';
      ctx.fillRect(mx - rx * 0.72, my - ry + 6, rx * 1.44, 9);
      // Tongue curve
      ctx.fillStyle = '#d96c7c';
      ctx.beginPath();
      ctx.ellipse(mx, my + ry * 0.45, rx * 0.58, ry * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (viseme === 'FV') {
      ctx.fillStyle = '#f8f9fc';
      ctx.fillRect(mx - 26, my - 6, 52, 10);
      ctx.strokeRect(mx - 26, my - 6, 52, 10);
      ctx.beginPath();
      ctx.moveTo(mx - 30, my + 6);
      ctx.quadraticCurveTo(mx, my + 12, mx + 30, my + 6);
      ctx.stroke();
      return;
    }

    if (viseme === 'M') {
      ctx.beginPath();
      ctx.moveTo(mx - 32, my + 2);
      ctx.quadraticCurveTo(mx, my + 5, mx + 32, my + 2);
      ctx.stroke();
      return;
    }

    // Rest viseme modulated by expression
    if (expr === 'angry' || expr === 'determined' || expr === 'glowing_eyes') {
      if (expr === 'angry') {
        // Gritted anime teeth
        ctx.fillStyle = '#f8f9fc';
        ctx.beginPath();
        ctx.roundRect(mx - 38, my - 10, 76, 22, 8);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(mx - 36, my + 1);
        ctx.lineTo(mx + 36, my + 1);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(mx - 30, my + 4);
        ctx.quadraticCurveTo(mx, my - 4, mx + 30, my + 4);
        ctx.stroke();
      }
    } else if (expr === 'shocked' || expr === 'terrified') {
      ctx.fillStyle = '#5c1f2e';
      ctx.beginPath();
      ctx.ellipse(mx, my + 6, 24, expr === 'terrified' ? 30 : 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(mx - 26, my + 4);
      ctx.quadraticCurveTo(mx + 8, my + 6, mx + 34, my - 10);
      ctx.stroke();
    } else if (expr === 'happy') {
      ctx.beginPath();
      ctx.moveTo(mx - 34, my - 4);
      ctx.quadraticCurveTo(mx, my + 22, mx + 34, my - 4);
      ctx.stroke();
    } else if (expr === 'worried' || expr === 'embarrassed' || expr === 'injured_eyebrow_cut') {
      ctx.beginPath();
      ctx.moveTo(mx - 24, my + 8);
      ctx.quadraticCurveTo(mx, my - 4, mx + 24, my + 8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(mx - 26, my + 2);
      ctx.quadraticCurveTo(mx, my + 8, mx + 26, my + 2);
      ctx.stroke();
    }
  }

  _drawComicOverlay(type) {
    const ctx = this.comicCtx;
    ctx.clearRect(0, 0, 256, 256);
    if (!type || type === 'none') return;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (type === '!' || type === '?') {
      ctx.font = '900 176px "Outfit", sans-serif';
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#1b1d2e';
      ctx.strokeText(type, 128, 134);
      ctx.fillStyle = type === '!' ? '#ff4d5e' : '#ffd24d';
      ctx.fillText(type, 128, 134);
    } else if (type === 'sweat') {
      ctx.fillStyle = '#8ee6ff';
      ctx.strokeStyle = '#1b1d2e';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(128, 32);
      ctx.bezierCurveTo(188, 122, 184, 212, 128, 222);
      ctx.bezierCurveTo(72, 212, 68, 122, 128, 32);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(108, 152, 14, 28, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
