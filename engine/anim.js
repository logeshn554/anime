import { seededSineNoise } from './prng.js';

/**
 * Deterministic Animation, Combat & Lip-Sync Engine
 * Pure function of time t — zero Math.random(), zero frame-order side effects.
 */

export const FPS = 24;

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

// Snappy anime pose-to-pose easing curves
export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuint(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 5);
}

export function easeOutBack(t, overshoot = 1.70158) {
  const x = clamp(t, 0, 1);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

export function easeSnappyAnime(t) {
  // Fast acceleration into hold with slight anticipation & snap settle
  const x = clamp(t, 0, 1);
  if (x < 0.15) return -0.04 * Math.sin((x / 0.15) * Math.PI);
  const u = (x - 0.15) / 0.85;
  return 1 - Math.pow(1 - u, 4);
}

/**
 * Quantizes character pose time to 12fps ("on 2s") while camera/cloth/hair/dust
 * continue to run smoothly at 24fps.
 */
export function quantizeOnTwos(t, enabled = true, baseFps = FPS) {
  if (!enabled) return t;
  const step = 2 / baseFps; // 12fps = 1/12s
  return Math.floor(t / step) * step;
}

/**
 * 2-frame (or custom duration) combat hit-stop freeze helper.
 * Freezes timeline progression during [impactTime, impactTime + freezeFrames/24]
 * and resumes seamlessly afterward without jumping.
 */
export function applyHitStop(t, impactTime, freezeFrames = 2, fps = FPS) {
  const freezeDur = freezeFrames / fps;
  if (t < impactTime) return { time: t, frozen: false };
  if (t < impactTime + freezeDur) return { time: impactTime, frozen: true };
  return { time: t - freezeDur, frozen: false };
}

/**
 * Slow-motion time-dilation helper for dramatic combat beats.
 * Maps wall-clock time t into dilated animation time across [start, end] at scale (e.g. 0.25x).
 */
export function applyTimeDilation(t, start, end, scale = 0.25) {
  if (t <= start) return t;
  if (t <= end) return start + (t - start) * scale;
  return start + (end - start) * scale + (t - end);
}

/**
 * Deterministic decaying impact camera shake (seeded, zero Math.random()).
 */
export function computeImpactCameraShake(t, impactTime, intensity = 0.12, decay = 7.5, seed = 101) {
  const dt = t - impactTime;
  if (dt < 0 || dt > 1.8) {
    return { x: 0, y: 0, roll: 0 };
  }
  const env = Math.exp(-decay * dt);
  return {
    x: seededSineNoise(dt * 1.4, seed) * intensity * env,
    y: seededSineNoise(dt * 1.65, seed + 37) * intensity * 0.85 * env,
    roll: seededSineNoise(dt * 1.2, seed + 79) * intensity * 0.35 * env,
  };
}

/**
 * Deterministic natural eye-blink cycle (periodic every ~3.4s with quick 140ms lid close).
 */
export function computeAutoBlink(t, phaseOffset = 0, period = 3.4) {
  const cycle = ((t + phaseOffset) % period + period) % period;
  const blinkDur = 0.14;
  if (cycle > blinkDur) return 0;
  const u = cycle / blinkDur;
  return Math.sin(u * Math.PI);
}

/**
 * Deterministic subtle idle chest breathing & weight shift.
 */
export function computeIdleBreath(t, phaseOffset = 0, rate = 1.65) {
  const phase = t * rate + phaseOffset;
  return {
    chestLift: Math.sin(phase) * 0.008,
    chestPitch: Math.sin(phase) * 0.018,
    shoulderRise: Math.sin(phase - 0.35) * 0.006,
    swayX: Math.sin(phase * 0.5) * 0.012,
  };
}

/**
 * JSON-driven 6-viseme lip-sync evaluator.
 * Track format: [{ start: 0.2, end: 0.35, viseme: 'A' }, ...]
 * Supported visemes: 'rest', 'A', 'E', 'O', 'M', 'FV'
 */
export function evaluateLipSync(t, track = []) {
  for (let i = 0; i < track.length; i++) {
    const cue = track[i];
    if (t >= cue.start && t < cue.end) {
      return cue.viseme;
    }
  }
  return 'rest';
}

/**
 * Blends two pose dictionaries (jointName -> [rx, ry, rz] or scalar like pelvisDrop) smoothly.
 * @returns {Record<string, any>}
 */
export function blendPoses(poseA, poseB, rawT, easing = easeInOutCubic) {
  const t = easing(clamp(rawT, 0, 1));
  /** @type {Record<string, any>} */
  const out = {};
  const keys = new Set([...Object.keys(poseA || {}), ...Object.keys(poseB || {})]);
  for (const k of keys) {
    const a = poseA?.[k];
    const b = poseB?.[k];
    if (typeof a === 'number' || typeof b === 'number') {
      out[k] = lerp(typeof a === 'number' ? a : 0, typeof b === 'number' ? b : 0, t);
    } else {
      const va = Array.isArray(a) ? a : [0, 0, 0];
      const vb = Array.isArray(b) ? b : [0, 0, 0];
      out[k] = [lerp(va[0], vb[0], t), lerp(va[1], vb[1], t), lerp(va[2], vb[2], t)];
    }
  }
  return out;
}

/**
 * Evaluates a multi-keyframe scalar or vec3 track deterministically.
 */
export function sampleTrack(t, keyframes, easing = easeInOutCubic) {
  if (!keyframes || keyframes.length === 0) return 0;
  if (t <= keyframes[0].t) return keyframes[0].v;
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) return last.v;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (t >= a.t && t <= b.t) {
      const localT = (t - a.t) / Math.max(b.t - a.t, 1e-6);
      const u = (b.ease || easing)(localT);
      if (Array.isArray(a.v)) {
        return a.v.map((val, idx) => lerp(val, b.v[idx], u));
      }
      return lerp(a.v, b.v, u);
    }
  }
  return last.v;
}
