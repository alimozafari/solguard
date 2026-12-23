import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ffmpegPath = require('ffmpeg-static');
const { chromium } = require('playwright-core');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'demo_output');
const SHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots');
const TMP_DIR = path.join(OUT_DIR, 'tmp_v3_race3');
const CACHE_DIR = path.join(OUT_DIR, 'neural_cache_v3');

fs.rmSync(TMP_DIR, { recursive: true, force: true });
fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

// Strictly < 115s, tailored 100% to Superteam VN Winter Challenge Race Updates rubric:
// 30% Evidence of Progress | 30% Useful Learning | 20% Honest Reflection | 10% Clear Communication + Subtitles
const SCENES = [
  {
    id: '01_honest_postmortem',
    tag: 'RACE UPDATE #3 · HONEST REFLECTION',
    beats: [
      {
        key: 'v3_b1_1',
        speech:
          'Honest Race Update number three for the Superteam Vietnam Winter Challenge. Last week I shipped SolGuard version two into a track with over eight hundred entries, and I did not win.',
        caption:
          'Honest Race Update #3 (#WinterChallenge): Last week I shipped SolGuard v2 against 800+ entries — and I did NOT win.',
      },
      {
        key: 'v3_b1_2',
        speech:
          'Studying the winning apps taught me a hard truth: nobody remembers another purple crypto dashboard. People remember one sharp, tangible tool that solves an overlooked pain point.',
        caption:
          'Post-mortem lesson: nobody shares another purple dashboard. Winners solve one overlooked, tangible Solana problem.',
      },
    ],
  },
  {
    id: '02_thermal_receipt',
    tag: 'PIVOT · SOLRECEIPT THERMAL WASTE AUDIT',
    beats: [
      {
        key: 'v3_b2_1',
        speech:
          'So I rebuilt SolGuard into SolReceipt version three: a zero-connect thermal paper receipt that prints the hidden SOL leaked by any Solana wallet.',
        caption:
          'So I pivoted SolGuard into SolReceipt v3 — a zero-connect thermal receipt printing the hidden SOL leaked by any wallet.',
      },
      {
        key: 'v3_b2_2',
        speech:
          'It scans live mainnet accounts for forgotten empty token rent, measures lamports burned on recent failed transactions, verifies a SHA-256 audit hash, and exports a shareable PNG receipt.',
        caption:
          'Scans live mainnet rent, measures fees burned on failed txs, verifies a SHA-256 proof hash & downloads as a shareable PNG receipt.',
      },
    ],
  },
  {
    id: '03_tx_autopsy',
    tag: 'MODULE 02 · LIVE FAILED-TX AUTOPSY',
    beats: [
      {
        key: 'v3_b3_1',
        speech:
          'Second, I built Failed Transaction Autopsy. Instead of staring at cryptic hex codes like zero-x-one-seven-seven-one, click Fetch Live Failed Mainnet Transaction or paste any signature.',
        caption:
          'Module 02 — Failed-Tx Autopsy: pull a real failed mainnet tx live (or paste any signature) to decode cryptic hex errors like 0x1771.',
      },
      {
        key: 'v3_b3_2',
        speech:
          'It reads live on-chain program logs and network priority fee percentiles, gives a plain-English diagnosis, and generates a copy-paste TypeScript fix.',
        caption:
          'Reads live on-chain logs + p75 priority fees, outputs a 1-sentence diagnosis, exact SOL burned & a copy-paste TypeScript fix.',
      },
    ],
  },
  {
    id: '04_rpc_chaos_lab',
    tag: 'BUILDER LESSON · BROWSER RPC CHAOS LAB',
    beats: [
      {
        key: 'v3_b4_1',
        speech:
          'Third, here is the biggest technical lesson I want to share with other Winter Challenge builders. In version one, our browser app silently broke on free public RPCs.',
        caption:
          'Key lesson for other Solana builders: in v1, our browser app silently broke on free public RPC endpoints.',
      },
      {
        key: 'v3_b4_2',
        speech:
          'Our live RPC Chaos Lab proves why in real time: the official mainnet endpoint returns HTTP four-zero-three in browsers, while PublicNode blocks getTokenAccountsByOwner and caps getMultipleAccounts to five keys.',
        caption:
          'RPC Chaos Lab proves it live: mainnet-beta returns HTTP 403 in browsers, while PublicNode blocks owner scans (-32602) & caps batches at 5 keys.',
      },
      {
        key: 'v3_b4_3',
        speech:
          'Any Solana builder can run this five-probe torture test on their own RPC and copy our open-source Hybrid PDA plus five-key chunking kit in one click.',
        caption:
          'Run this 5-probe torture test on your own RPC and 1-click copy our open-source Hybrid ATA PDA + 5-key chunking kit.',
      },
    ],
  },
  {
    id: '05_outro',
    tag: 'LIVE ON MAINNET · OPEN SOURCE',
    beats: [
      {
        key: 'v3_b5_1',
        speech:
          'SolReceipt version three is live, keyless, unit-tested, and open source on GitHub Pages. Print your own Solana waste receipt today!',
        caption:
          'SolReceipt // SolGuard v3 is live, keyless, unit-tested & open source at alimozafari.github.io/solguard — try it today!',
      },
    ],
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getAudioDurationSec(filePath) {
  const res = spawnSync(ffmpegPath, ['-i', filePath], { encoding: 'utf8' });
  const stderr = (res.stderr || '') + (res.stdout || '');
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/);
  if (!m) throw new Error(`Could not parse duration for ${filePath}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

async function synthesizeNeuralBeatStrict(text, key) {
  const cachedWav = path.join(CACHE_DIR, `${key}.wav`);
  if (fs.existsSync(cachedWav) && fs.statSync(cachedWav).size > 2000) {
    return cachedWav;
  }

  for (let attempt = 1; attempt <= 8; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(
        'en-US-AndrewMultilingualNeural',
        OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
      );
      const mp3Dir = path.join(TMP_DIR, `edge_${key}_try${attempt}`);
      fs.mkdirSync(mp3Dir, { recursive: true });
      const { audioFilePath } = await tts.toFile(mp3Dir, text);
      execFileSync(
        ffmpegPath,
        ['-y', '-i', audioFilePath, '-ar', '24000', '-ac', '1', cachedWav],
        { stdio: 'ignore' }
      );
      if (fs.existsSync(cachedWav) && fs.statSync(cachedWav).size > 2000) {
        console.log(`   [Neural OK] ${key} (attempt ${attempt})`);
        await sleep(300);
        return cachedWav;
      }
    } catch (err) {
      console.log(`   [Neural retry ${attempt}/8] ${key}: ${err.message.slice(0, 70)}`);
      await sleep(600 * attempt);
    }
  }
  throw new Error(`Neural TTS failed on ${key} after 8 attempts.`);
}

async function buildNeuralAudio() {
  console.log('1) Synthesizing natural Microsoft Neural voice (en-US-AndrewMultilingualNeural)...');
  const pauseSec = 0.25;
  const pauseWav = path.join(TMP_DIR, 'pause.wav');
  execFileSync(
    ffmpegPath,
    ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String(pauseSec), pauseWav],
    { stdio: 'ignore' }
  );

  const concatLines = [];
  const timedScenes = [];
  let cursorSec = 0;

  for (let i = 0; i < SCENES.length; i++) {
    const sceneStart = cursorSec;
    const timedBeats = [];
    for (const beat of SCENES[i].beats) {
      const rawWav = await synthesizeNeuralBeatStrict(beat.speech, beat.key);
      const pacedWav = path.join(TMP_DIR, `paced_${beat.key}.wav`);
      execFileSync(
        ffmpegPath,
        ['-y', '-i', rawWav, '-filter:a', 'atempo=1.10', '-ar', '24000', '-ac', '1', pacedWav],
        { stdio: 'ignore' }
      );
      const durSec = getAudioDurationSec(pacedWav);
      concatLines.push(`file '${pacedWav.replace(/\\/g, '/')}'`);
      concatLines.push(`file '${pauseWav.replace(/\\/g, '/')}'`);

      const beatStart = cursorSec;
      const beatEnd = cursorSec + durSec + pauseSec;
      timedBeats.push({ caption: beat.caption, startSec: beatStart, endSec: beatEnd });
      cursorSec = beatEnd;
    }
    console.log(`   Scene ${i + 1}/${SCENES.length}: ${(cursorSec - sceneStart).toFixed(2)}s`);
    timedScenes.push({
      id: SCENES[i].id,
      tag: SCENES[i].tag,
      startSec: sceneStart,
      endSec: cursorSec,
      beats: timedBeats,
    });
  }

  const concatListPath = path.join(TMP_DIR, 'concat_audio.txt');
  fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf8');

  const masterWav = path.join(TMP_DIR, 'master_v3.wav');
  execFileSync(
    ffmpegPath,
    ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', masterWav],
    { stdio: 'ignore' }
  );

  const totalSec = getAudioDurationSec(masterWav);
  console.log(`   Total Narration Duration: ${totalSec.toFixed(2)}s (limit <= 120s)`);
  if (totalSec > 118) {
    throw new Error(`Duration ${totalSec.toFixed(1)}s exceeds 2-minute Winter Challenge limit!`);
  }
  return { masterWav, timedScenes, totalSec };
}

async function startPreviewServer() {
  const proc = spawn('cmd', ['/c', 'npx vite preview --port 4173 --host 127.0.0.1 --strictPort'], {
    cwd: ROOT_DIR,
    stdio: 'ignore',
    windowsHide: true,
  });

  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch('http://127.0.0.1:4173/');
      if (res.ok) return proc;
    } catch {
      // wait
    }
    await sleep(400);
  }
  proc.kill();
  throw new Error('Vite preview server did not start on port 4173');
}

async function injectSubtitleOverlay(page) {
  await page.evaluate(() => {
    if (document.getElementById('race-hud-root')) return;
    const root = document.createElement('div');
    root.id = 'race-hud-root';
    root.style.cssText = `
      position: fixed;
      left: 0;
      right: 0;
      bottom: 24px;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: none;
      padding: 0 48px;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    `;
    root.innerHTML = `
      <div id="race-hud-tag" style="
        background: #f59e0b;
        color: #14171c;
        font-family: 'JetBrains Mono', monospace;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        padding: 4px 14px;
        border-radius: 999px;
        margin-bottom: 8px;
        box-shadow: 0 6px 20px rgba(0,0,0,0.55);
      ">RACE UPDATE #3 · HONEST REFLECTION</div>
      <div id="race-hud-caption" style="
        background: rgba(13, 17, 23, 0.94);
        color: #f8f4ea;
        font-size: 22px;
        font-weight: 700;
        line-height: 1.42;
        text-align: center;
        max-width: 1220px;
        padding: 14px 28px;
        border-radius: 14px;
        border: 1.5px solid rgba(245, 158, 11, 0.72);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.82);
      ">SolReceipt // SolGuard v3 — Winter Challenge Race Update #3</div>
    `;
    document.body.appendChild(root);
  });
}

async function setCaption(page, tag, text) {
  await page.evaluate(
    ({ t, c }) => {
      const tagEl = document.getElementById('race-hud-tag');
      const capEl = document.getElementById('race-hud-caption');
      if (tagEl) tagEl.textContent = t;
      if (capEl) capEl.textContent = c;
    },
    { t: tag, c: text }
  );
}

async function setHudVisible(page, visible) {
  await page.evaluate((v) => {
    const el = document.getElementById('race-hud-root');
    if (el) el.style.display = v ? 'flex' : 'none';
  }, visible);
}

async function runSceneAction(page, idx) {
  try {
    if (idx === 0) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await sleep(2500);
      await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'smooth' }));
    } else if (idx === 1) {
      // Click Verify Receipt Hash + switch to High-Traffic Routing Wallet for live failed txs
      await page.evaluate(() => window.scrollTo({ top: 380, behavior: 'smooth' }));
      await sleep(1200);
      const verifyBtn = page.locator('button', { hasText: 'Verify Receipt Hash' }).first();
      if (await verifyBtn.isVisible()) await verifyBtn.click();
      await sleep(2200);
      await setHudVisible(page, false);
      await page.screenshot({ path: path.join(SHOT_DIR, '01_v3_thermal_receipt.png') });
      await setHudVisible(page, true);
      await sleep(1500);
      await page.evaluate(() => window.scrollTo({ top: 140, behavior: 'smooth' }));
      const jupPreset = page.locator('button.preset-chip', { hasText: 'High-Traffic Routing' }).first();
      if (await jupPreset.isVisible()) await jupPreset.click();
      await sleep(5000);
      await page.evaluate(() => window.scrollTo({ top: 340, behavior: 'smooth' }));
    } else if (idx === 2) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await sleep(500);
      await page.locator('button.mode-tab', { hasText: '02 · Tx Autopsy' }).click();
      await sleep(700);
      const liveBtn = page.locator('button', { hasText: 'Fetch Live Failed Mainnet Tx' }).first();
      if (await liveBtn.isVisible()) await liveBtn.click();
      await page.waitForSelector('.autopsy-verdict-box', { timeout: 14000 }).catch(() => {});
      await sleep(1400);
      await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'smooth' }));
      await sleep(1000);
      await setHudVisible(page, false);
      await page.screenshot({ path: path.join(SHOT_DIR, '02_v3_tx_autopsy.png') });
      await setHudVisible(page, true);
      await sleep(2000);
      const logsBtn = page.locator('button', { hasText: 'Inspect Raw On-Chain Program Logs' }).first();
      if (await logsBtn.isVisible()) await logsBtn.click();
    } else if (idx === 3) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await sleep(500);
      await page.locator('button.mode-tab', { hasText: '03 · RPC Chaos Lab' }).click();
      await sleep(700);
      const runBtn = page.locator('button', { hasText: 'Run Live Browser RPC Torture Test' }).first();
      if (await runBtn.isVisible()) await runBtn.click();
      await page.waitForSelector('.chaos-grid', { timeout: 16000 }).catch(() => {});
      await sleep(1200);
      await page.evaluate(() => window.scrollTo({ top: 250, behavior: 'smooth' }));
      await sleep(1200);
      await setHudVisible(page, false);
      await page.screenshot({ path: path.join(SHOT_DIR, '03_v3_rpc_chaos_lab.png') });
      await setHudVisible(page, true);
      await sleep(3000);
      await page.evaluate(() => window.scrollTo({ top: 680, behavior: 'smooth' }));
    } else if (idx === 4) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await sleep(600);
      await page.locator('button.mode-tab', { hasText: '01 · Wallet Receipt' }).click();
      await sleep(1000);
      await page.evaluate(() => window.scrollTo({ top: 240, behavior: 'smooth' }));
    }
  } catch (err) {
    console.log(`[Action notice ${idx}]:`, err.message);
  }
}

async function main() {
  const { masterWav, timedScenes } = await buildNeuralAudio();

  console.log('2) Starting local Vite preview server on http://127.0.0.1:4173...');
  const serverProc = await startPreviewServer();

  try {
    console.log('3) Recording 1080p live walkthrough + capturing 3 crisp README screenshots...');
    const chromeExe = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
      ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
      : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

    const browser = await chromium.launch({
      executablePath: chromeExe,
      headless: true,
      args: ['--window-size=1920,1080', '--force-device-scale-factor=1'],
    });

    const videoTmpDir = path.join(TMP_DIR, 'pw_video');
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: videoTmpDir, size: { width: 1920, height: 1080 } },
    });

    const tVideoEpoch = Date.now();
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
    await page.waitForSelector('.thermal-paper', { timeout: 25000 }).catch(() => {});
    await injectSubtitleOverlay(page);
    await sleep(600);

    const tNarrationStart = Date.now();
    const trimStartSec = Math.max(0, (tNarrationStart - tVideoEpoch) / 1000);

    for (let i = 0; i < timedScenes.length; i++) {
      const sc = timedScenes[i];
      const sceneEndWall = tNarrationStart + sc.endSec * 1000;
      const actionPromise = runSceneAction(page, i);

      for (const beat of sc.beats) {
        const beatWall = tNarrationStart + beat.startSec * 1000;
        const waitMs = beatWall - Date.now();
        if (waitMs > 0) await sleep(waitMs);
        await setCaption(page, sc.tag, beat.caption);
      }

      await actionPromise;
      const remainingMs = sceneEndWall - Date.now();
      if (remainingMs > 0) await sleep(remainingMs);
    }

    await sleep(350);
    const videoObj = page.video();
    await context.close();
    await browser.close();

    const rawWebmPath = await videoObj.path();
    const finalMp4 = path.join(OUT_DIR, 'solreceipt_v3_race_update_3.mp4');
    console.log('4) Mastering final 1080p H.264 + Neural AAC MP4...');
    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-ss',
        trimStartSec.toFixed(3),
        '-i',
        rawWebmPath,
        '-i',
        masterWav,
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-r',
        '30',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        '-shortest',
        finalMp4,
      ],
      { stdio: 'inherit' }
    );

    fs.rmSync(TMP_DIR, { recursive: true, force: true });
    const finalDur = getAudioDurationSec(finalMp4);
    const sizeMb = (fs.statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`\nDONE! SolReceipt v3 Race Update #3 Video: ${finalMp4} (${finalDur.toFixed(1)}s, ${sizeMb} MB)`);
  } finally {
    try {
      spawnSync('taskkill', ['/pid', String(serverProc.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
