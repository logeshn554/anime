import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  evalShot04HitStop,
  evalShot09SlowMo,
  evalShot14HitStop,
  getAlexScene01Viseme,
  getRyanScene01Viseme,
  getScene01ShotAtTime,
  SCENE_01_META,
} from './scene_01_logic.js';

test('SCENE_01_META has exact 40s duration, 960 frames @ 24fps, and 5 required audit frames', () => {
  assert.equal(SCENE_01_META.duration, 40.0);
  assert.equal(SCENE_01_META.fps, 24);
  assert.equal(SCENE_01_META.totalFrames, 960);
  assert.equal(SCENE_01_META.shots.length, 20);
  assert.deepEqual(
    SCENE_01_META.auditShots.map((a) => a.frame),
    [24, 168, 408, 680, 900]
  );
});

test('getScene01ShotAtTime maps every 2-second beat cleanly across shots 1..20', () => {
  assert.equal(getScene01ShotAtTime(0.0).shot, 1);
  assert.equal(getScene01ShotAtTime(1.0).shot, 1);
  assert.equal(getScene01ShotAtTime(7.0).shot, 4);
  assert.equal(getScene01ShotAtTime(17.0).shot, 9);
  assert.equal(getScene01ShotAtTime(28.333).shot, 15);
  assert.equal(getScene01ShotAtTime(37.5).shot, 19);
  assert.equal(getScene01ShotAtTime(38.5).shot, 20);
  assert.equal(getScene01ShotAtTime(38.5).isSmashCutBlack, false);
  assert.equal(getScene01ShotAtTime(39.2).isSmashCutBlack, true);
  assert.equal(getScene01ShotAtTime(40.0).shot, 20);
  assert.equal(getScene01ShotAtTime(40.0).isSmashCutBlack, true);
});

test('Shot 04 and Shot 14 enforce exact 2-frame hit-stop freezes at impact', () => {
  // Frame 168 (7.00s) sits inside Shot 04 2-frame hit-stop (6.96s .. 7.043s)
  const hit04 = evalShot04HitStop(7.0);
  assert.equal(hit04.frozen, true);
  assert.equal(hit04.time, 6.96);

  // Shot 14 hard-block freeze at 27.08s
  const hit14 = evalShot14HitStop(27.10);
  assert.equal(hit14.frozen, true);
  assert.equal(hit14.time, 27.08);
});

test('Shot 09 applies 0.25x slow-motion time dilation around fist catch', () => {
  const tBefore = evalShot09SlowMo(16.2);
  assert.equal(tBefore, 16.2);
  const tMid = evalShot09SlowMo(17.15); // 0.8s into slow-mo -> advances only 0.2s
  assert.ok(Math.abs(tMid - 16.55) < 1e-6);
});

test('Shot 19 Alex dialogue lip-sync and Shot 08 Ryan laugh return valid visemes', () => {
  assert.equal(getAlexScene01Viseme(36.15), 'E');
  assert.equal(getAlexScene01Viseme(37.50), 'A'); // Audit Frame 900 active speaking viseme
  assert.equal(getAlexScene01Viseme(37.15), 'rest'); // dramatic pause "..."
  assert.equal(getRyanScene01Viseme(14.25), 'A');
});

test('audio/scene_01_timing.json contains required SFX cues and dialogue metadata', () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve('audio/scene_01_timing.json'), 'utf8'));
  assert.equal(raw.durationMs, 40000);
  assert.ok(raw.sfxCues.some((c: { id: string }) => c.id === 'punch_bass_drop'));
  assert.ok(raw.sfxCues.some((c: { id: string }) => c.id === 'fist_catch_shockwave'));
  assert.ok(raw.sfxCues.some((c: { id: string }) => c.id === 'mat_slam_thud'));
  assert.ok(raw.sfxCues.some((c: { id: string }) => c.id === 'smash_cut_boom'));
  assert.equal(raw.dialogue[0].text, 'Every time you hit me... you make me stronger.');
  assert.equal(raw.dialogue[1].titleCard, 'THREE DAYS EARLIER...');
});
