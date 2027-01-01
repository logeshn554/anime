#!/usr/bin/env node
/**
 * Deterministic Reference & Clip 001 Batch Renderer (render/render_master_refs.js)
 * Renders in one single Headless Chrome session:
 *   1. All 6 Locked Character References -> out/refs/char_<id>.png
 *   2. All 8 Locked Location References  -> out/refs/loc_01..08_<id>.png
 *   3. Clip 001 + Key Act Audit Frames   -> out/clips/clip_001.png, clip_007.png, clip_026.png, clip_081.png, clip_146.png, clip_150.png
 */

import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHARACTER_LOCKS, LOCATION_LOCKS } from '../data/master_script_150.js';

const BASE_URL = process.env.STUDIO_URL || 'http://localhost:3000';
const WIDTH = 1280;
const HEIGHT = 720;

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No Chrome executable found. Checked: ${candidates.join(', ')}`);
}

async function run() {
  const refsDir = path.resolve('out/refs');
  const clipsDir = path.resolve('out/clips');
  fs.mkdirSync(refsDir, { recursive: true });
  fs.mkdirSync(clipsDir, { recursive: true });

  const chromePath = findChromeExecutable();
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'shell',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${WIDTH},${HEIGHT}`,
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    page.on('pageerror', (err) => console.error('[PageError]', err.message));

    const url = `${BASE_URL}/?render=1&scene=master_film&w=${WIDTH}&h=${HEIGHT}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(
      () =>
        window.__studioReady === true &&
        typeof window.renderAtTime === 'function' &&
        typeof window.__renderCharRef === 'function' &&
        typeof window.__renderLocRef === 'function',
      { timeout: 45000 }
    );

    // 1. Render all 6 Locked Character References
    for (const ch of CHARACTER_LOCKS) {
      await page.evaluate((id) => {
        window.__renderCharRef(id);
      }, ch.id);
      const outPath = path.join(refsDir, `char_${ch.id}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`[Ref Character] ${ch.name} -> ${outPath}`);
    }

    // 2. Render all 8 Locked Location References
    for (const loc of LOCATION_LOCKS) {
      await page.evaluate((id) => {
        window.__renderLocRef(id, { bedroomMode: 'interior', showScaleRef: false });
      }, loc.id);
      const outPath = path.join(refsDir, `loc_${String(loc.index).padStart(2, '0')}_${loc.id}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`[Ref Location] ${loc.index}. ${loc.name} -> ${outPath}`);
    }

    // 3. Render Clip 001 + Key Story Beats across the 5-minute film
    const keyClips = [
      { clip: 1, t: 1.0, name: 'clip_001_act1_opening' },
      { clip: 7, t: 13.0, name: 'clip_007_act1_fist_catch' },
      { clip: 15, t: 29.0, name: 'clip_015_act2_classroom' },
      { clip: 26, t: 51.0, name: 'clip_026_act3_blue_spark' },
      { clip: 47, t: 93.0, name: 'clip_047_act4_barbell_lift' },
      { clip: 139, t: 277.0, name: 'clip_139_act8_we_found_you' },
      { clip: 146, t: 291.0, name: 'clip_146_act8_level6_monitor' },
      { clip: 150, t: 299.0, name: 'clip_150_act8_to_be_continued' },
    ];

    for (const item of keyClips) {
      await page.evaluate((t) => {
        window.renderAtTime(t);
      }, item.t);
      const outPath = path.join(clipsDir, `${item.name}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`[Clip ${String(item.clip).padStart(3, '0')}] t=${item.t}s -> ${outPath}`);
    }

    console.log('\nDONE: All 6 Character References, 8 Location References, and 8 Key Clips rendered!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
