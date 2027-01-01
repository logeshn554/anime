#!/usr/bin/env node
/**
 * Deterministic Procedural WebAudio-Style SFX & Temp VO Synthesizer for Scene 01
 * Reads audio/scene_01_timing.json and writes a 48kHz 16-bit stereo PCM WAV
 * to out/audio/scene_01_temp.wav with zero external audio assets or AI calls.
 */

import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 48000;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function mixSample(left, right, idx, valL, valR = valL) {
  if (idx < 0 || idx >= left.length) return;
  left[idx] += valL;
  right[idx] += valR;
}

function addCue(left, right, cue, rng) {
  const startIdx = Math.floor((cue.startMs / 1000) * SAMPLE_RATE);
  const len = Math.floor((cue.durationMs / 1000) * SAMPLE_RATE);
  const gain = cue.gain ?? 0.5;
  const dur = cue.durationMs / 1000;

  let lp1 = 0;
  let lp2 = 0;
  let phase1 = 0;
  let phase2 = 0;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const u = i / Math.max(len, 1);
    const white = rng() * 2 - 1;
    let sL = 0;
    let sR = 0;

    switch (cue.type) {
      case 'breath': {
        const env = Math.sin(u * Math.PI) ** 1.3;
        lp1 = lp1 * 0.92 + white * 0.08;
        lp2 = lp2 * 0.72 + (white - lp1) * 0.28;
        const val = lp2 * env * gain * 0.55;
        sL = val;
        sR = val * 0.96;
        break;
      }
      case 'crowd_murmur': {
        const env = Math.min(1, u * 16) * Math.min(1, (1 - u) * 14);
        lp1 = lp1 * 0.955 + white * 0.045;
        const mod = 0.7 + 0.3 * Math.sin(t * 2.7) * Math.cos(t * 1.13);
        const chatter = Math.sin(t * 190 + lp1 * 12) * 0.14 + lp1 * 0.85;
        sL = chatter * env * mod * gain * 0.42;
        sR = (chatter * 0.9 + Math.sin(t * 215 + lp1 * 9) * 0.12) * env * mod * gain * 0.42;
        break;
      }
      case 'cloth_snap': {
        const env = Math.exp(-u * 6.5) * Math.min(1, u * 25);
        lp1 = lp1 * 0.78 + white * 0.22;
        const val = (white - lp1) * env * gain * 0.72;
        sL = val;
        sR = val * 0.94;
        break;
      }
      case 'whoosh': {
        const env = Math.sin(u * Math.PI) ** 1.6;
        const cutoff = 0.88 - 0.28 * Math.sin(u * Math.PI);
        lp1 = lp1 * cutoff + white * (1 - cutoff);
        const pan = 0.5 + 0.4 * (u * 2 - 1);
        const v = lp1 * env * gain * 1.15;
        sL = v * (1 - pan * 0.45);
        sR = v * (0.55 + pan * 0.45);
        break;
      }
      case 'punch_bass_drop': {
        const subFreq = 148 * Math.exp(-t * 14.0) + 34;
        phase1 += (2 * Math.PI * subFreq) / SAMPLE_RATE;
        const sub = Math.sin(phase1) * Math.exp(-t * 5.2);
        const crack = white * Math.exp(-t * 48.0) * 0.85;
        const midHit = Math.sin(2 * Math.PI * 110 * t) * Math.exp(-t * 18.0) * 0.45;
        const val = Math.tanh((sub * 1.15 + crack + midHit) * 1.35) * gain;
        sL = val;
        sR = val;
        break;
      }
      case 'floor_thud': {
        const freq = 92 * Math.exp(-t * 11.0) + 42;
        phase1 += (2 * Math.PI * freq) / SAMPLE_RATE;
        lp1 = lp1 * 0.86 + white * 0.14;
        const thud = Math.sin(phase1) * Math.exp(-t * 8.0) + lp1 * Math.exp(-t * 15.0) * 0.55;
        const val = Math.tanh(thud * 1.25) * gain;
        sL = val;
        sR = val * 0.98;
        break;
      }
      case 'mat_slam': {
        const freq = 76 * Math.exp(-t * 8.0) + 32;
        phase1 += (2 * Math.PI * freq) / SAMPLE_RATE;
        lp1 = lp1 * 0.91 + white * 0.09;
        const thump = Math.sin(phase1) * Math.exp(-t * 5.6);
        const air = lp1 * Math.exp(-t * 7.2) * 0.72;
        const val = Math.tanh((thump * 1.2 + air) * 1.3) * gain;
        sL = val;
        sR = val;
        break;
      }
      case 'tension_creak': {
        const env = Math.sin(u * Math.PI) ** 0.9;
        const f = 58 + 26 * u + 8 * Math.sin(t * 28);
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const saw = ((phase1 / Math.PI) % 2) - 1;
        lp1 = lp1 * 0.9 + saw * 0.1;
        const val = lp1 * env * gain * 0.5;
        sL = val;
        sR = val * 0.95;
        break;
      }
      case 'cyan_hum': {
        const f0 = cue.freqStart || 110;
        const f1 = cue.freqEnd || 220;
        const f = f0 + (f1 - f0) * (u * u);
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        phase2 += (2 * Math.PI * f * 1.503) / SAMPLE_RATE;
        const env = Math.min(1, u * 10) * Math.min(1, (1 - u) * 8);
        const shimmer = Math.sin(phase2 * 2.0) * 0.18 * (0.6 + 0.4 * Math.sin(t * 14));
        const core = Math.sin(phase1) * 0.45 + Math.sin(phase1 * 2.0) * 0.22 + shimmer;
        sL = core * env * gain * 0.7;
        sR = (core + Math.sin(phase2) * 0.15) * env * gain * 0.7;
        break;
      }
      case 'laugh_pulse': {
        const pulses = Math.max(0, Math.sin(t * Math.PI * 8.5));
        const env = pulses * Math.sin(u * Math.PI);
        const f = 142 - 18 * u + 12 * pulses;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const form = Math.sin(phase1) * 0.5 + Math.sin(phase1 * 3.0) * 0.3 + Math.sin(phase1 * 5.0) * 0.15;
        const val = form * env * gain * 0.45;
        sL = val;
        sR = val;
        break;
      }
      case 'shockwave_catch': {
        // Massive slow-motion bass impact + electric cyan harmonic ring
        const f = 165 * Math.exp(-t * 6.5) + 28;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        phase2 += (2 * Math.PI * (310 + 90 * Math.exp(-t * 4.0))) / SAMPLE_RATE;
        const boom = Math.sin(phase1) * Math.exp(-t * 2.6);
        const ring = Math.sin(phase2) * Math.exp(-t * 3.4) * 0.32;
        const crack = white * Math.exp(-t * 36.0) * 0.85;
        const val = Math.tanh((boom * 1.25 + ring + crack) * 1.3) * gain;
        sL = val;
        sR = val;
        break;
      }
      case 'crowd_gasp': {
        const env = Math.min(1, u * 18) * Math.exp(-u * 3.2);
        lp1 = lp1 * 0.82 + white * 0.18;
        const airy = (white - lp1) * 0.75 + Math.sin(t * 520) * 0.12 + Math.sin(t * 690) * 0.09;
        sL = airy * env * gain * 0.65;
        sR = (airy * 0.92 + Math.sin(t * 610) * 0.08) * env * gain * 0.65;
        break;
      }
      case 'shock_sting': {
        const env = Math.exp(-t * 6.2);
        const val = (Math.sin(2 * Math.PI * 520 * t) * 0.45 + Math.sin(2 * Math.PI * 554 * t) * 0.35) * env * gain * 0.52;
        sL = val;
        sR = val;
        break;
      }
      case 'sweat_plink': {
        const f = 820 + 640 * u;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const env = Math.exp(-u * 7.5);
        const val = Math.sin(phase1) * env * gain * 0.48;
        sL = val * 0.8;
        sR = val;
        break;
      }
      case 'footsteps_sprint': {
        const stepPos = (t * 7.5) % 1.0;
        const hit = stepPos < 0.12 ? Math.exp(-stepPos * 36.0) : 0;
        lp1 = lp1 * 0.86 + white * 0.14;
        const thud = (Math.sin(stepPos * 220) * 0.55 + lp1 * 0.65) * hit;
        const val = thud * gain * 0.78;
        sL = val * (0.7 + 0.3 * Math.sin(t * 11));
        sR = val * (0.7 + 0.3 * Math.cos(t * 11));
        break;
      }
      case 'spark_block': {
        const f = 132 * Math.exp(-t * 16) + 46;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const hit = Math.sin(phase1) * Math.exp(-t * 9.5);
        const zap = Math.sin(2 * Math.PI * (1400 + 800 * Math.sin(t * 90)) * t) * Math.exp(-t * 11.0) * 0.35;
        const crackle = (rng() > 0.84 ? white : 0) * Math.exp(-t * 7.5) * 0.45;
        const val = Math.tanh((hit + zap + crackle) * 1.25) * gain;
        sL = val;
        sR = val;
        break;
      }
      case 'footstep_heavy': {
        const f = 82 * Math.exp(-t * 18) + 38;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const val = (Math.sin(phase1) * Math.exp(-t * 16) + white * Math.exp(-t * 44) * 0.25) * gain * 0.8;
        sL = val;
        sR = val;
        break;
      }
      case 'final_boom': {
        const f = 128 * Math.exp(-t * 4.5) + 27;
        phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
        const sub = Math.sin(phase1) * Math.exp(-t * 2.4);
        const overtone = Math.sin(phase1 * 2.0) * Math.exp(-t * 5.2) * 0.34;
        const crack = white * Math.exp(-t * 28.0) * 0.65;
        const val = Math.tanh((sub * 1.45 + overtone + crack) * 1.35) * gain;
        sL = val;
        sR = val;
        break;
      }
      default:
        break;
    }

    mixSample(left, right, startIdx + i, sL, sR);
  }
}

function addDialogueFormants(left, right, dialogueItem) {
  // Synthesize crisp rhythmic formant syllables synced to Alex's lip-sync visemes
  if (dialogueItem.speaker === 'Alex' && Array.isArray(dialogueItem.visemes)) {
    const formants = {
      A: [730, 1090],
      E: [530, 1840],
      O: [570, 840],
      M: [280, 920],
      FV: [420, 1450],
      rest: null,
    };
    let ph = 0;
    for (const cue of dialogueItem.visemes) {
      const fPair = formants[cue.viseme];
      if (!fPair) continue;
      const startIdx = Math.floor(cue.start * SAMPLE_RATE);
      const len = Math.floor((cue.end - cue.start) * SAMPLE_RATE);
      for (let i = 0; i < len; i++) {
        const u = i / Math.max(len, 1);
        const env = Math.sin(u * Math.PI) ** 0.7;
        const pitch = 132 - 12 * u; // calm determined teen voice fundamental
        ph += (2 * Math.PI * pitch) / SAMPLE_RATE;
        const carrier = Math.sin(ph) * 0.5 + Math.sin(ph * 2) * 0.25 + Math.sin(ph * 3) * 0.14;
        const f1 = Math.sin((2 * Math.PI * fPair[0] * i) / SAMPLE_RATE) * 0.22;
        const f2 = Math.sin((2 * Math.PI * fPair[1] * i) / SAMPLE_RATE) * 0.12;
        const s = (carrier * (0.65 + f1 + f2)) * env * 0.34;
        mixSample(left, right, startIdx + i, s, s);
      }
    }
  } else if (dialogueItem.speaker === 'Narrator') {
    // Deep cinematic narrator bed tone under the smash-cut title card
    const startIdx = Math.floor((dialogueItem.startMs / 1000) * SAMPLE_RATE);
    const len = Math.floor(((dialogueItem.endMs - dialogueItem.startMs) / 1000) * SAMPLE_RATE);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const u = i / Math.max(len, 1);
      const env = Math.min(1, u * 12) * Math.min(1, (1 - u) * 8);
      ph += (2 * Math.PI * 86) / SAMPLE_RATE;
      const s = (Math.sin(ph) * 0.45 + Math.sin(ph * 2) * 0.2) * env * 0.24;
      mixSample(left, right, startIdx + i, s, s);
    }
  }
}

function writeWavStereo16(outPath, left, right, sampleRate) {
  const numSamples = left.length;
  const blockAlign = 4; // 2 channels * 16-bit
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.round(clamp(Math.tanh(left[i] * 0.92), -1, 1) * 32767);
    const r = Math.round(clamp(Math.tanh(right[i] * 0.92), -1, 1) * 32767);
    buf.writeInt16LE(l, offset);
    buf.writeInt16LE(r, offset + 2);
    offset += 4;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

export function generateScene01Audio(
  timingPath = path.resolve('audio/scene_01_timing.json'),
  outWavPath = path.resolve('out/audio/scene_01_temp.wav')
) {
  const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'));
  const totalSamples = Math.round((timing.durationMs / 1000) * SAMPLE_RATE);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rng = mulberry32(20270101);

  // Subtle dark anime gym tension drone (low cinematic bed 0s -> 39.2s)
  const bedSamples = Math.floor(39.2 * SAMPLE_RATE);
  for (let i = 0; i < bedSamples; i++) {
    const t = i / SAMPLE_RATE;
    const swell = t > 12.0 ? 1.0 + Math.min(1.1, (t - 12.0) / 24.0) : 0.55;
    const drone =
      (Math.sin(2 * Math.PI * 55 * t) * 0.065 +
        Math.sin(2 * Math.PI * 82.4 * t) * 0.032 +
        Math.sin(2 * Math.PI * 110.2 * t) * 0.018) *
      swell;
    left[i] += drone;
    right[i] += drone * 0.98;
  }

  for (const cue of timing.sfxCues) {
    addCue(left, right, cue, rng);
  }

  for (const dlg of timing.dialogue) {
    addDialogueFormants(left, right, dlg);
  }

  writeWavStereo16(outWavPath, left, right, SAMPLE_RATE);
  console.log(`[AudioSynth] Generated ${outWavPath} (${(timing.durationMs / 1000).toFixed(2)}s, 48kHz stereo PCM)`);
  return outWavPath;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateScene01Audio();
}
