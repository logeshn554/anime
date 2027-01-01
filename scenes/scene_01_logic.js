import { applyHitStop, applyTimeDilation, clamp, evaluateLipSync } from '../engine/anim.js';
import timingData from '../audio/scene_01_timing.json' with { type: 'json' };

/**
 * Pure deterministic timing, shot-boundary, dialogue, and beat logic for Scene 01.
 * Decoupled from WebGL/DOM so unit tests verify every frame boundary in milliseconds.
 */

export const SCENE_01_META = {
  id: 'scene_01',
  title: 'Scene 01 — The Massive Opening Hook',
  duration: 40.0,
  fps: 24,
  totalFrames: 960,
  smashCutTime: 39.2,
  auditShots: timingData.auditFrames.map((a) => ({
    index: a.index,
    frame: a.frame,
    t: a.frame / 24,
    shot: a.shot,
    id: `scene01_audit_${String(a.index).padStart(2, '0')}`,
    label: a.label,
  })),
  shots: timingData.shots,
};

export const ALEX_DIALOGUE_VISEMES = timingData.dialogue[0].visemes;
export const RYAN_LAUGH_VISEMES = timingData.ryanLaughVisemes;

/**
 * Returns the 1-indexed shot object (1..20) and normalized local progress [0..1] for time t.
 */
export function getScene01ShotAtTime(rawT) {
  const t = clamp(rawT, 0, SCENE_01_META.duration);
  const idx = Math.min(19, Math.floor(t / 2.0));
  const shotObj = SCENE_01_META.shots[idx];
  const start = shotObj.startMs / 1000;
  const end = shotObj.endMs / 1000;
  const localT = clamp((t - start) / Math.max(end - start, 1e-6), 0, 1);
  return {
    shot: shotObj.shot,
    index: shotObj.shot,
    start,
    end,
    localT,
    label: shotObj.label,
    isSmashCutBlack: t >= SCENE_01_META.smashCutTime,
  };
}

/**
 * Evaluates Shot 04 punch impact hit-stop (2 frames @ 24fps starting at t = 6.96s, covering Frame 168 = 7.00s).
 */
export function evalShot04HitStop(t) {
  return applyHitStop(t, 6.96, 2, SCENE_01_META.fps);
}

/**
 * Evaluates Shot 09 slow-motion 0.25x time dilation across [16.35s, 17.95s].
 */
export function evalShot09SlowMo(t) {
  return applyTimeDilation(t, 16.35, 17.95, 0.25);
}

/**
 * Evaluates Shot 14 hard-block 2-frame hit-stop at t = 27.08s.
 */
export function evalShot14HitStop(t) {
  return applyHitStop(t, 27.08, 2, SCENE_01_META.fps);
}

/**
 * Evaluates Alex's lip-sync viseme in Shot 19 ("Every time you hit me... you make me stronger.").
 */
export function getAlexScene01Viseme(t) {
  return evaluateLipSync(t, ALEX_DIALOGUE_VISEMES);
}

/**
 * Evaluates Ryan's laughing mouth viseme in Shot 08.
 */
export function getRyanScene01Viseme(t) {
  return evaluateLipSync(t, RYAN_LAUGH_VISEMES);
}
