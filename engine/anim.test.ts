import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, fbm2D, randRange } from './prng.js';
import {
  applyHitStop,
  applyTimeDilation,
  blendPoses,
  computeAutoBlink,
  computeImpactCameraShake,
  evaluateLipSync,
  quantizeOnTwos,
} from './anim.js';

test('seeded PRNG produces identical deterministic sequences with zero Math.random()', () => {
  const rngA = createRng('what_if_seed_42');
  const rngB = createRng('what_if_seed_42');
  for (let i = 0; i < 20; i++) {
    assert.equal(randRange(rngA, -5, 5), randRange(rngB, -5, 5));
  }
  assert.equal(fbm2D(1.25, 3.75, 4, 99), fbm2D(1.25, 3.75, 4, 99));
});

test('quantizeOnTwos locks character pose time to 12fps steps when enabled', () => {
  const step = 2 / 24;
  assert.equal(quantizeOnTwos(0.01, true, 24), 0);
  assert.ok(Math.abs(quantizeOnTwos(0.09, true, 24) - step) < 1e-9);
  assert.equal(quantizeOnTwos(0.09, false, 24), 0.09);
});

test('applyHitStop freezes time for exactly 2 frames at 24fps and resumes continuously', () => {
  const pre = applyHitStop(1.0, 2.0, 2, 24);
  assert.equal(pre.frozen, false);
  assert.equal(pre.time, 1.0);

  const during = applyHitStop(2.04, 2.0, 2, 24);
  assert.equal(during.frozen, true);
  assert.equal(during.time, 2.0);

  const after = applyHitStop(2.5, 2.0, 2, 24);
  assert.equal(after.frozen, false);
  assert.ok(Math.abs(after.time - (2.5 - 2 / 24)) < 1e-9);
});

test('applyTimeDilation slows motion cleanly during slow-mo window', () => {
  assert.equal(applyTimeDilation(0.5, 1.0, 2.0, 0.25), 0.5);
  assert.equal(applyTimeDilation(1.5, 1.0, 2.0, 0.25), 1.125);
  assert.equal(applyTimeDilation(3.0, 1.0, 2.0, 0.25), 2.25);
});

test('computeImpactCameraShake is deterministic and decays to zero', () => {
  const s1 = computeImpactCameraShake(2.05, 2.0, 0.12, 7.5, 77);
  const s2 = computeImpactCameraShake(2.05, 2.0, 0.12, 7.5, 77);
  assert.deepEqual(s1, s2);
  assert.ok(Math.abs(s1.x) > 0 || Math.abs(s1.y) > 0);

  const late = computeImpactCameraShake(5.0, 2.0, 0.12, 7.5, 77);
  assert.deepEqual(late, { x: 0, y: 0, roll: 0 });
});

test('evaluateLipSync returns all 6 visemes accurately and falls back to rest', () => {
  const track = [
    { start: 0.1, end: 0.2, viseme: 'A' },
    { start: 0.2, end: 0.3, viseme: 'E' },
    { start: 0.3, end: 0.4, viseme: 'O' },
    { start: 0.4, end: 0.5, viseme: 'M' },
    { start: 0.5, end: 0.6, viseme: 'FV' },
  ];
  assert.equal(evaluateLipSync(0.05, track), 'rest');
  assert.equal(evaluateLipSync(0.15, track), 'A');
  assert.equal(evaluateLipSync(0.25, track), 'E');
  assert.equal(evaluateLipSync(0.35, track), 'O');
  assert.equal(evaluateLipSync(0.45, track), 'M');
  assert.equal(evaluateLipSync(0.55, track), 'FV');
  assert.equal(evaluateLipSync(0.95, track), 'rest');
});

test('computeAutoBlink blinks smoothly within periodic window and stays open outside', () => {
  const peak = computeAutoBlink(0.07, 0, 3.4);
  assert.ok(peak > 0.9);
  assert.equal(computeAutoBlink(1.5, 0, 3.4), 0);
});

test('blendPoses interpolates joint rotation tuples and scalar pelvisDrop accurately', () => {
  const pose = blendPoses(
    { head: [0, 0, 0], pelvisDrop: 0.04 },
    { head: [1, -2, 0.5] },
    0.5
  );
  assert.deepEqual(pose.head, [0.5, -1, 0.25]);
  assert.equal(pose.pelvisDrop, 0.02);
});
