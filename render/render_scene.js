#!/usr/bin/env node
/**
 * Deterministic Puppeteer + Headless Chrome + FFmpeg Studio Render Harness
 *
 * Usage:
 *   node render/render_scene.js --scene scene_01 --audit
 *   node render/render_scene.js --scene scene_01 --render
 *
 * Options:
 *   --scene <name>      Scene module identifier (default: scene_00_lookdev)
 *   --audit             Render 5 full-res 1920x1080 audit keyframes -> out/audit/<scene>_01..05.png
 *   --render            Render all 24fps frames (restarting page every 300 frames) & encode MP4 via FFmpeg
 *   --workers <n>       Parallel headless browser workers for --render (default: 2)
 *   --start-frame <n>   Optional 0-indexed start frame for chunked/resumable rendering
 *   --end-frame <n>     Optional 0-indexed exclusive end frame
 *   --skip-encode       Render frames only without invoking FFmpeg
 *   --encode-only       Encode existing frames + synced audio into out/<scene>.mp4
 *   --audio <path>      Optional WAV/audio track to mux (auto-detects out/audio/<scene>_temp.wav)
 *   --url <baseUrl>     Studio server URL (default: http://localhost:3000)
 *   --width <px>        Render viewport width (default: 1920)
 *   --height <px>       Render viewport height (default: 1080)
 *   --out-width <px>    Final MP4 output width (default: 1920, Lanczos scaled if width differs)
 *   --out-height <px>   Final MP4 output height (default: 1080)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const PAGE_RESTART_INTERVAL = 300;

function parseArgs(argv) {
  const args = {
    scene: 'scene_00_lookdev',
    audit: false,
    render: false,
    workers: 2,
    startFrame: 0,
    endFrame: -1,
    skipEncode: false,
    encodeOnly: false,
    audio: '',
    url: 'http://localhost:3000',
    width: 1920,
    height: 1080,
    outWidth: 1920,
    outHeight: 1080,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--scene' && argv[i + 1]) args.scene = argv[++i];
    else if (a === '--audit') args.audit = true;
    else if (a === '--render') args.render = true;
    else if (a === '--workers' && argv[i + 1]) args.workers = Math.max(1, parseInt(argv[++i], 10));
    else if (a === '--start-frame' && argv[i + 1]) args.startFrame = Math.max(0, parseInt(argv[++i], 10));
    else if (a === '--end-frame' && argv[i + 1]) args.endFrame = parseInt(argv[++i], 10);
    else if (a === '--skip-encode') args.skipEncode = true;
    else if (a === '--encode-only') {
      args.encodeOnly = true;
      args.render = true;
    } else if (a === '--audio' && argv[i + 1]) args.audio = argv[++i];
    else if (a === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (a === '--width' && argv[i + 1]) args.width = parseInt(argv[++i], 10);
    else if (a === '--height' && argv[i + 1]) args.height = parseInt(argv[++i], 10);
    else if (a === '--out-width' && argv[i + 1]) args.outWidth = parseInt(argv[++i], 10);
    else if (a === '--out-height' && argv[i + 1]) args.outHeight = parseInt(argv[++i], 10);
  }
  if (!args.audit && !args.render) args.audit = true;
  return args;
}

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    `No Headless Chrome/Chromium binary found. Set CHROME_PATH or install Chromium. Checked: ${candidates.join(', ')}`
  );
}

async function launchBrowser(chromePath, width, height) {
  return puppeteer.launch({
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
      `--window-size=${width},${height}`,
    ],
  });
}

async function openRenderPage(browser, url, width, height) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });

  page.on('pageerror', (err) => {
    console.error('[Studio PageError]', err.message);
  });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.__studioReady === true && typeof window.renderAtTime === 'function', {
    timeout: 45000,
  });
  return page;
}

async function renderFrameToPng(page, t, outPath) {
  await page.evaluate((timeSec) => {
    window.renderAtTime(timeSec);
  }, t);
  await page.screenshot({ path: outPath, type: 'png' });
}

async function renderFrameToJpeg(page, t, outPath) {
  await page.evaluate((timeSec) => {
    window.renderAtTime(timeSec);
  }, t);
  await page.screenshot({ path: outPath, type: 'jpeg', quality: 95 });
}

async function runRenderWorker({
  workerId,
  chromePath,
  targetUrl,
  width,
  height,
  startFrame,
  endFrame,
  fps,
  smashCutTime,
  framesDir,
  onProgress,
}) {
  const browser = await launchBrowser(chromePath, width, height);
  try {
    let page = await openRenderPage(browser, targetUrl, width, height);
    let renderedSinceRestart = 0;
    let cachedSmashCutFile = null;

    for (let f = startFrame; f < endFrame; f++) {
      const t = f / fps;
      const frameFile = path.join(framesDir, `frame_${String(f + 1).padStart(6, '0')}.jpg`);

      // Skip already-rendered frames for instant chunk resume
      if (fs.existsSync(frameFile) && fs.statSync(frameFile).size > 2000) {
        onProgress(f + 1);
        continue;
      }

      // Static pure-black smash-cut title card frames reuse the exact rendered frame
      if (smashCutTime && t >= smashCutTime && cachedSmashCutFile && fs.existsSync(cachedSmashCutFile)) {
        fs.copyFileSync(cachedSmashCutFile, frameFile);
        onProgress(f + 1);
        continue;
      }

      if (renderedSinceRestart >= PAGE_RESTART_INTERVAL) {
        console.log(`[Worker ${workerId}] Recycling Headless Chrome page at frame ${f} to flush WebGL memory...`);
        await page.close();
        page = await openRenderPage(browser, targetUrl, width, height);
        renderedSinceRestart = 0;
      }

      await renderFrameToJpeg(page, t, frameFile);
      if (smashCutTime && t >= smashCutTime && !cachedSmashCutFile) {
        cachedSmashCutFile = frameFile;
      }
      renderedSinceRestart++;
      onProgress(f + 1);
    }

    await page.close();
  } finally {
    await browser.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  const chromePath = findChromeExecutable();
  const framesDir = path.resolve('out/frames', opts.scene);

  let meta = null;
  if (!opts.encodeOnly) {
    const auditUrl = `${opts.url.replace(/\/$/, '')}/?render=1&scene=${encodeURIComponent(opts.scene)}&w=1920&h=1080`;
    const renderUrl = `${opts.url.replace(/\/$/, '')}/?render=1&scene=${encodeURIComponent(opts.scene)}&w=${opts.width}&h=${opts.height}`;

    console.log(`[RenderHarness] Launching Headless Chrome: ${chromePath}`);
    const probeW = opts.audit ? 1920 : opts.width;
    const probeH = opts.audit ? 1080 : opts.height;
    const probeUrl = opts.audit ? auditUrl : renderUrl;
    console.log(`[RenderHarness] Target URL: ${probeUrl} (${probeW}x${probeH})`);

    const probeBrowser = await launchBrowser(chromePath, probeW, probeH);
    try {
      const page = await openRenderPage(probeBrowser, probeUrl, probeW, probeH);
      meta = await page.evaluate(() => window.__sceneMeta);

      if (opts.audit) {
        const auditDir = path.resolve('out/audit');
        fs.mkdirSync(auditDir, { recursive: true });
        const shots = meta?.auditShots || [
          { index: 1, t: 0.4, label: 'Shot 01' },
          { index: 2, t: 1.8, label: 'Shot 02' },
          { index: 3, t: 3.0, label: 'Shot 03' },
          { index: 4, t: 4.1, label: 'Shot 04' },
          { index: 5, t: 4.75, label: 'Shot 05' },
        ];

        for (const shot of shots) {
          const num = String(shot.index).padStart(2, '0');
          const outPath = path.join(auditDir, `${opts.scene}_${num}.png`);
          const t0 = Date.now();
          await renderFrameToPng(page, shot.t, outPath);
          const frameTag = shot.frame !== undefined ? `F${shot.frame} ` : '';
          console.log(
            `[Audit] Saved ${outPath} (${frameTag}t=${shot.t.toFixed(3)}s — ${shot.label}) in ${Date.now() - t0}ms`
          );
        }
        console.log(`[Audit] Completed ${shots.length} full-res PNG audit stills.`);
      }

      await page.close();
    } finally {
      await probeBrowser.close();
    }

    if (opts.render) {
      const fps = meta?.fps || 24;
      const duration = meta?.duration || 5.0;
      const totalFrames = Math.round(duration * fps);
      const rangeStart = opts.startFrame;
      const rangeEnd = opts.endFrame > 0 ? Math.min(totalFrames, opts.endFrame) : totalFrames;
      const count = Math.max(0, rangeEnd - rangeStart);
      fs.mkdirSync(framesDir, { recursive: true });

      const workerCount = Math.min(opts.workers, Math.max(1, Math.ceil(count / 40)));
      const chunkSize = Math.ceil(count / workerCount);
      let completed = 0;
      const tStart = Date.now();

      console.log(
        `[Render] Rendering frames ${rangeStart}..${rangeEnd - 1} (${count} frames @ ${fps}fps, ${opts.width}x${opts.height}) using ${workerCount} worker(s)...`
      );

      const tasks = [];
      for (let w = 0; w < workerCount; w++) {
        const s = rangeStart + w * chunkSize;
        const e = Math.min(rangeEnd, s + chunkSize);
        if (s >= e) break;
        tasks.push(
          runRenderWorker({
            workerId: w + 1,
            chromePath,
            targetUrl: renderUrl,
            width: opts.width,
            height: opts.height,
            startFrame: s,
            endFrame: e,
            fps,
            smashCutTime: meta?.smashCutTime || null,
            framesDir,
            onProgress: () => {
              completed++;
              if (completed % 48 === 0 || completed === count) {
                const elapsed = (Date.now() - tStart) / 1000;
                const rate = completed / Math.max(elapsed, 0.01);
                const eta = (count - completed) / Math.max(rate, 0.01);
                console.log(
                  `[Render] ${completed}/${count} frames (${((completed / count) * 100).toFixed(1)}%) · ${rate.toFixed(1)} fps · ETA ${eta.toFixed(0)}s`
                );
              }
            },
          })
        );
      }

      await Promise.all(tasks);
    }
  }

  if (opts.render && !opts.skipEncode) {
    const fps = meta?.fps || 24;
    fs.mkdirSync(path.resolve('out'), { recursive: true });

    // Auto-generate synced procedural temp audio for Scene 01 if missing
    const audioPath = opts.audio ? path.resolve(opts.audio) : path.resolve(`out/audio/${opts.scene}_temp.wav`);
    if (!fs.existsSync(audioPath) && opts.scene === 'scene_01') {
      const genScript = path.resolve('audio/generate_scene_01_audio.js');
      if (fs.existsSync(genScript)) {
        execFileSync('node', [genScript], { stdio: 'inherit' });
      }
    }

    const outVideo = path.resolve('out', `${opts.scene}.mp4`);
    const ffArgs = [
      '-y',
      '-framerate',
      String(fps),
      '-i',
      path.join(framesDir, 'frame_%06d.jpg'),
    ];
    if (fs.existsSync(audioPath)) {
      console.log(`[Render] Muxing synced audio track: ${audioPath}`);
      ffArgs.push('-i', audioPath);
    }
    if (opts.width !== opts.outWidth || opts.height !== opts.outHeight) {
      ffArgs.push('-vf', `scale=${opts.outWidth}:${opts.outHeight}:flags=lanczos`);
    }
    ffArgs.push('-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps));
    if (fs.existsSync(audioPath)) {
      ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    }
    ffArgs.push(outVideo);

    console.log(`[Render] Encoding MP4 via FFmpeg -> ${outVideo}`);
    execFileSync('ffmpeg', ffArgs, { stdio: 'inherit' });
    console.log(`[Render] Finished: ${outVideo}`);
  }
}

main().catch((err) => {
  console.error('[RenderHarness Error]', err);
  process.exit(1);
});
