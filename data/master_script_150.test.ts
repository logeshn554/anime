import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTS_SPEC,
  CHARACTER_LOCKS,
  LOCATION_LOCKS,
  MASTER_CLIPS_150,
  MASTER_FILM_META,
  getBatchClips,
  getMasterClipAtTime,
} from './master_script_150.js';

describe('Master 5-Minute Film Breakdown (150 Clips × 2s = 05:00)', () => {
  it('locks all 5 main characters + Mr. Anderson and all 8 environments', () => {
    const charIds = CHARACTER_LOCKS.map((c) => c.id);
    assert.deepEqual(charIds, ['alex', 'ryan', 'emma', 'noah', 'scientist', 'teacher']);

    const locIds = LOCATION_LOCKS.map((l) => l.id);
    assert.deepEqual(locIds, [
      'school_exterior',
      'corridor',
      'classroom',
      'basketball_court',
      'gym',
      'science_lab',
      'alex_house_bedroom',
      'secret_lab',
    ]);
    assert.equal(LOCATION_LOCKS.length, 8);
  });

  it('contains exactly 150 contiguous 2-second clips totaling 300.0 seconds', () => {
    assert.equal(MASTER_CLIPS_150.length, 150, `Expected 150 clips, got ${MASTER_CLIPS_150.length}`);
    assert.equal(MASTER_FILM_META.duration, 300.0);
    assert.equal(MASTER_FILM_META.totalClips, 150);
    assert.equal(MASTER_FILM_META.totalBatches, 15);

    const validLocs = new Set(LOCATION_LOCKS.map((l) => l.id));

    for (let i = 0; i < 150; i++) {
      const c = MASTER_CLIPS_150[i];
      assert.equal(c.clipNumber, i + 1);
      assert.equal(c.startSec, i * 2);
      assert.equal(c.endSec, i * 2 + 2);
      assert.equal(c.batch, Math.floor(i / 10) + 1);
      assert.ok(validLocs.has(c.location), `Invalid location "${c.location}" on clip ${c.clipNumber}`);

      // Verify all 13 required production fields are non-empty strings
      const requiredFields = [
        'timestamp',
        'characterAppearance',
        'characterPosition',
        'characterAction',
        'facialExpression',
        'cameraAngle',
        'cameraMovement',
        'lighting',
        'backgroundEnvironment',
        'dialogue',
        'soundEffects',
        'musicInstructions',
        'continuityReference',
      ] as const;

      for (const field of requiredFields) {
        assert.equal(typeof c[field], 'string', `Clip ${c.clipNumber} missing ${field}`);
        assert.ok(c[field].trim().length > 0, `Clip ${c.clipNumber} has empty ${field}`);
      }
    }

    assert.equal(MASTER_CLIPS_150[0].timestamp, '00:00–00:02');
    assert.equal(MASTER_CLIPS_150[149].timestamp, '04:58–05:00');
  });

  it('partitions cleanly into 15 batches of 10 clips and 8 contiguous acts', () => {
    for (let b = 1; b <= 15; b++) {
      const batch = getBatchClips(b);
      assert.equal(batch.length, 10, `Batch ${b} must contain 10 clips`);
      assert.equal(batch[0].clipNumber, (b - 1) * 10 + 1);
      assert.equal(batch[9].clipNumber, b * 10);
    }

    assert.equal(ACTS_SPEC.length, 8);
    assert.equal(ACTS_SPEC[0].startClip, 1);
    assert.equal(ACTS_SPEC[7].endClip, 150);
    for (let a = 1; a < ACTS_SPEC.length; a++) {
      assert.equal(ACTS_SPEC[a].startClip, ACTS_SPEC[a - 1].endClip + 1);
    }
  });

  it('maps timestamps to exact clips and preserves key story beats and ending twist', () => {
    assert.equal(getMasterClipAtTime(0).clip.clipNumber, 1);
    assert.equal(getMasterClipAtTime(1.5).clip.clipNumber, 1);
    assert.equal(getMasterClipAtTime(20.1).clip.clipNumber, 11);
    assert.equal(getMasterClipAtTime(299.9).clip.clipNumber, 150);

    const allText = MASTER_CLIPS_150.map(
      (c) => `${c.dialogue} ${c.characterAction} ${c.staging.titleCard || ''} ${c.staging.phoneOverlay || ''}`
    ).join('\n');

    assert.ok(allText.includes('WE FOUND YOU.'), 'Missing WE FOUND YOU. phone message');
    assert.ok(allText.includes('YOU HAVE REACHED LEVEL 5.'), 'Missing YOU HAVE REACHED LEVEL 5. phone message');
    assert.ok(allText.includes('you are not the first'), 'Missing scientist line');
    assert.ok(allText.includes('Nobody survived the next level'), 'Missing scientist warning');
    assert.ok(allText.includes('LEVEL 6 ACTIVATION INITIATED'), 'Missing Secret Lab monitor warning');
    assert.ok(allText.includes('TO BE CONTINUED...'), 'Missing final TO BE CONTINUED... cliffhanger');
  });
});
