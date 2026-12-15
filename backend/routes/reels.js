const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const auth = require("../middleware/auth");

function getReelsDir() {
  const envDir = process.env.REELS_STORAGE_DIR;
  if (envDir) {
    if (!(process.platform !== "win32" && /^[a-zA-Z]:/.test(envDir))) {
      return path.resolve(envDir);
    }
  }
  if (process.platform === "win32" && fs.existsSync("K:\\reels")) {
    return "K:\\reels";
  }
  if (process.env.VERCEL) {
    return "/tmp/reels";
  }
  return path.join(__dirname, "..", "..", "reels");
}

function resolvePythonBin() {
  const pythonCwd = path.join(__dirname, "..", "..", "python-service");
  const venvBinLinux = path.join(pythonCwd, "venv", "bin", "python3");
  const venvBinWin = path.join(pythonCwd, "venv", "Scripts", "python.exe");
  if (fs.existsSync(venvBinLinux)) return venvBinLinux;
  if (fs.existsSync(venvBinWin)) return venvBinWin;
  if (process.env.PYTHON_PATH) {
    const pPath = process.env.PYTHON_PATH.trim();
    if (!(process.platform !== "win32" && /^[a-zA-Z]:/.test(pPath))) {
      return pPath;
    }
  }
  return process.platform === "win32" ? "python" : "python3";
}

function buildRenderMjs({ safeName, reelsDir, projDir, durationSec, hasVoice }) {
  const framesDir = path.join(projDir, "frames").replace(/\\/g, "/");
  const outDir = path.join(reelsDir, "out").replace(/\\/g, "/");
  const outMp4 = path.join(reelsDir, "out", `${safeName}.mp4`).replace(/\\/g, "/");
  const htmlUrl = `file:///${path.join(projDir, "index.html").replace(/\\/g, "/")}`;
  const voPath = path.join(projDir, "voiceover.wav").replace(/\\/g, "/");
  const pwPath = path.join(reelsDir, "node_modules", "playwright-core", "index.mjs").replace(/\\/g, "/");

  return `import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  const mod = await import(pathToFileURL(${JSON.stringify(pwPath)}).href);
  chromium = mod.chromium;
} catch {
  const mod = await import('playwright-core');
  chromium = mod.chromium;
}

const FPS = 30;
let DURATION = ${Number(durationSec || 10).toFixed(2)};
const FRAMES_DIR = ${JSON.stringify(framesDir)};
const OUT_DIR = ${JSON.stringify(outDir)};
const OUT_MP4 = ${JSON.stringify(outMp4)};
const VO_WAV = ${JSON.stringify(voPath)};
const HTML_URL = ${JSON.stringify(htmlUrl)};
const HAS_VOICE = ${hasVoice ? "true" : "false"} && fs.existsSync(VO_WAV);

if (HAS_VOICE) {
  try {
    const voDur = parseFloat(
      execSync(\`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "\${VO_WAV}"\`, { encoding: 'utf8' }).trim()
    );
    if (!isNaN(voDur) && voDur > 0) {
      DURATION = Math.max(DURATION, voDur + 0.5);
    }
  } catch (e) {
    console.warn('ffprobe voiceover duration warning:', e.message);
  }
}

const TOTAL_FRAMES = Math.max(30, Math.round(FPS * DURATION));
fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
  'C:\\\\Program Files (x86)\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
  'C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);

const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-gpu-sandbox']
});

const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(HTML_URL, { waitUntil: 'load' });
const stageSize = await page.evaluate(() => {
  const st = document.getElementById('stage');
  return st ? { w: st.offsetWidth || 1080, h: st.offsetHeight || 1920 } : { w: 1080, h: 1920 };
});
if (stageSize.w !== 1080 || stageSize.h !== 1920) {
  await page.setViewportSize({ width: stageSize.w, height: stageSize.h });
}

for (let i = 0; i < TOTAL_FRAMES; i++) {
  const t = i / FPS;
  await page.evaluate((sec) => window.__SET_TIME__ && window.__SET_TIME__(sec), t);
  const framePath = path.join(FRAMES_DIR, \`frame-\${String(i).padStart(5, '0')}.png\`);
  await page.screenshot({ path: framePath, type: 'png' });
}

await browser.close();

if (HAS_VOICE) {
  execSync(
    \`ffmpeg -y -framerate \${FPS} -i "\${path.join(FRAMES_DIR, 'frame-%05d.png')}" \` +
    \`-i "\${VO_WAV}" \` +
    \`-f lavfi -t \${DURATION} -i "aevalsrc='0.18*sin(2*PI*55*t)*exp(-6*mod(t,0.5))+0.12*sin(2*PI*220*t)*exp(-4*mod(t,0.5))|0.18*sin(2*PI*55*t)*exp(-6*mod(t,0.5))+0.12*sin(2*PI*220*t)*exp(-4*mod(t,0.5))':s=44100" \` +
    \`-filter_complex "[1:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.5[vo];[2:a]volume=0.08[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.0:LRA=7[aout]" \` +
    \`-map 0:v -map "[aout]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -t \${DURATION} "\${OUT_MP4}"\`,
    { stdio: 'inherit' }
  );
} else {
  execSync(
    \`ffmpeg -y -framerate \${FPS} -i "\${path.join(FRAMES_DIR, 'frame-%05d.png')}" \` +
    \`-f lavfi -t \${DURATION} -i "aevalsrc='0.18*sin(2*PI*55*t)*exp(-6*mod(t,0.5))+0.12*sin(2*PI*220*t)*exp(-4*mod(t,0.5))|0.18*sin(2*PI*55*t)*exp(-6*mod(t,0.5))+0.12*sin(2*PI*220*t)*exp(-4*mod(t,0.5))':s=44100" \` +
    \`-filter_complex "[1:a]volume=0.18,loudnorm=I=-16:TP=-1.0:LRA=7[aout]" \` +
    \`-map 0:v -map "[aout]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -t \${DURATION} "\${OUT_MP4}"\`,
    { stdio: 'inherit' }
  );
}

fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
console.log('RENDER_SUCCESS:', OUT_MP4);
`;
}

let activeRender = null;

// @route   GET /api/reels
// @desc    List reel projects and rendered MP4 outputs from REELS_STORAGE_DIR (e.g. K:\reels)
// @access  Private
router.get("/reels", auth, (req, res) => {
  const reelsDir = getReelsDir();
  if (!fs.existsSync(reelsDir)) {
    return res.json({
      available: false,
      reelsDir,
      serverless: !!process.env.VERCEL,
      projects: [],
      outputs: [],
      activeRender
    });
  }

  try {
    const entries = fs.readdirSync(reelsDir, { withFileTypes: true });
    const projects = [];
    const outputs = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "out" || entry.name === "refrences") continue;
        const projPath = path.join(reelsDir, entry.name);
        const indexPath = path.join(projPath, "index.html");
        const renderPath = path.join(projPath, "render.mjs");
        if (fs.existsSync(indexPath)) {
          const stat = fs.statSync(indexPath);
          projects.push({
            name: entry.name,
            hasRenderScript: fs.existsSync(renderPath),
            previewUrl: `/reels-media/${encodeURIComponent(entry.name)}/index.html`,
            updatedAt: stat.mtime
          });
        }
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".mp4")) {
        const stat = fs.statSync(path.join(reelsDir, entry.name));
        outputs.push({
          name: entry.name,
          sizeBytes: stat.size,
          url: `/reels-media/${encodeURIComponent(entry.name)}`,
          updatedAt: stat.mtime
        });
      }
    }

    const outDir = path.join(reelsDir, "out");
    if (fs.existsSync(outDir)) {
      const outFiles = fs.readdirSync(outDir, { withFileTypes: true });
      for (const f of outFiles) {
        if (f.isFile() && f.name.toLowerCase().endsWith(".mp4")) {
          const stat = fs.statSync(path.join(outDir, f.name));
          outputs.push({
            name: f.name,
            folder: "out",
            sizeBytes: stat.size,
            url: `/reels-media/out/${encodeURIComponent(f.name)}`,
            updatedAt: stat.mtime
          });
        }
      }
    }

    outputs.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    projects.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    return res.json({
      available: true,
      reelsDir,
      serverless: !!process.env.VERCEL,
      projects,
      outputs,
      activeRender
    });
  } catch (err) {
    return res.status(500).json({ msg: `Failed to scan reels directory: ${err.message}` });
  }
});

// @route   GET /api/reels/render-status
// @desc    Poll active reel render job status & logs
// @access  Private
router.get("/reels/render-status", auth, (req, res) => {
  return res.json({ activeRender });
});

// @route   GET /api/reels/project/:name/html
// @desc    Read a reel project's index.html source
// @access  Private
router.get("/reels/project/:name/html", auth, (req, res) => {
  const safeName = path.basename(req.params.name);
  const indexPath = path.join(getReelsDir(), safeName, "index.html");
  if (!fs.existsSync(indexPath)) {
    return res.status(404).json({ msg: "Reel project index.html not found." });
  }
  try {
    const html = fs.readFileSync(indexPath, "utf-8");
    return res.json({ name: safeName, html });
  } catch (err) {
    return res.status(500).json({ msg: `Failed to read reel HTML: ${err.message}` });
  }
});

// @route   POST /api/reels/save
// @desc    Save a Studio-generated index.html into REELS_STORAGE_DIR/<name>
// @access  Private
router.post("/reels/save", auth, (req, res) => {
  if (process.env.VERCEL) {
    return res.status(400).json({
      msg: "Saving to local K:\\reels disk is only available when running the backend locally or on a VPS."
    });
  }

  const { name, html } = req.body;
  if (!name || !html) {
    return res.status(400).json({ msg: "Project name and HTML are required." });
  }

  const safeName = name.toLowerCase().replace(/[^a-z0-9-_]/g, "-").replace(/-+/g, "-");
  const projDir = path.join(getReelsDir(), safeName);

  try {
    fs.mkdirSync(projDir, { recursive: true });
    fs.writeFileSync(path.join(projDir, "index.html"), html, "utf-8");
    return res.json({
      msg: `Saved reel project '${safeName}' to ${projDir}`,
      name: safeName
    });
  } catch (err) {
    return res.status(500).json({ msg: `Failed to save reel project: ${err.message}` });
  }
});

// @route   POST /api/reels/generate
// @desc    Generate voiceover (via piper_tts) + render animated MP4 (Chromium + FFmpeg)
// @access  Private
router.post("/reels/generate", auth, (req, res) => {
  if (process.env.VERCEL) {
    return res.status(400).json({
      msg: "MP4 video rendering (Chromium + FFmpeg + Piper TTS) cannot run inside Vercel Serverless. Run the backend locally or on a VPS."
    });
  }
  if (activeRender && (activeRender.status === "Synthesizing Voice" || activeRender.status === "Rendering")) {
    return res.status(409).json({ msg: `Another reel ('${activeRender.name}') is currently processing.` });
  }

  const { name, html, language = "english", voiceText = "", totalDuration = 10, useVoice = true } = req.body;
  if (!name || !html) {
    return res.status(400).json({ msg: "Project name and HTML are required." });
  }

  const safeName = name.toLowerCase().replace(/[^a-z0-9-_]/g, "-").replace(/-+/g, "-") || "studio-reel";
  const reelsDir = getReelsDir();
  const projDir = path.join(reelsDir, safeName);
  const voicePath = path.join(projDir, "voiceover.wav");
  const renderScript = path.join(projDir, "render.mjs");
  const shouldSynthesize = Boolean(useVoice && voiceText && voiceText.trim().length > 0);

  try {
    fs.mkdirSync(projDir, { recursive: true });
    fs.writeFileSync(path.join(projDir, "index.html"), html, "utf-8");
    fs.writeFileSync(
      renderScript,
      buildRenderMjs({
        safeName,
        reelsDir,
        projDir,
        durationSec: totalDuration,
        hasVoice: shouldSynthesize
      }),
      "utf-8"
    );
  } catch (err) {
    return res.status(500).json({ msg: `Failed to prepare reel project files: ${err.message}` });
  }

  activeRender = {
    name: safeName,
    status: shouldSynthesize ? "Synthesizing Voice" : "Rendering",
    logs: `[SYSTEM] Prepared '${safeName}' in ${projDir}\n`,
    outputUrl: null,
    startedAt: new Date().toISOString()
  };

  const startNodeRender = () => {
    if (!activeRender) return;
    activeRender.status = "Rendering";
    activeRender.logs += `[SYSTEM] Capturing deterministic frames via Chromium & encoding MP4 via FFmpeg...\n`;

    const nodeChild = spawn("node", [renderScript], { cwd: reelsDir });
    nodeChild.stdout.on("data", (d) => {
      if (activeRender) activeRender.logs += d.toString();
    });
    nodeChild.stderr.on("data", (d) => {
      if (activeRender) activeRender.logs += d.toString();
    });
    nodeChild.on("error", (err) => {
      if (activeRender) {
        activeRender.status = "Failed";
        activeRender.logs += `\n[ERROR] ${err.message}`;
      }
    });
    nodeChild.on("close", (code) => {
      if (activeRender) {
        activeRender.status = code === 0 ? "Completed" : "Failed";
        if (code === 0) {
          activeRender.outputUrl = `/reels-media/out/${encodeURIComponent(`${safeName}.mp4`)}`;
        }
        activeRender.logs += `\n[SYSTEM] Render exited with code ${code}.`;
      }
    });
  };

  if (shouldSynthesize) {
    const pythonBin = resolvePythonBin();
    const pythonServiceDir = path.join(__dirname, "..", "..", "python-service");
    const pyCode = [
      "import sys",
      `sys.path.insert(0, ${JSON.stringify(pythonServiceDir)})`,
      "import piper_tts",
      `piper_tts.generate_audio(${JSON.stringify(voiceText)}, ${JSON.stringify(voicePath)}, ${JSON.stringify(language)})`
    ].join("; ");

    activeRender.logs += `[SYSTEM] Generating ${language} AI voiceover via piper_tts...\n`;
    const pyChild = spawn(pythonBin, ["-c", pyCode], { cwd: pythonServiceDir });
    pyChild.stdout.on("data", (d) => {
      if (activeRender) activeRender.logs += d.toString();
    });
    pyChild.stderr.on("data", (d) => {
      if (activeRender) activeRender.logs += d.toString();
    });
    pyChild.on("error", (err) => {
      if (activeRender) {
        activeRender.logs += `\n[WARN] Voiceover skipped (${err.message}). Continuing with synth bed.\n`;
      }
      startNodeRender();
    });
    pyChild.on("close", (code) => {
      if (code !== 0 && activeRender) {
        activeRender.logs += `\n[WARN] Voiceover exited with code ${code}. Continuing with synth bed if no WAV.\n`;
      }
      startNodeRender();
    });
  } else {
    startNodeRender();
  }

  return res.json({ msg: `Started generating '${safeName}' MP4.`, activeRender });
});

// @route   POST /api/reels/render/:name
// @desc    Execute existing render.mjs for a reel project (local/VPS only)
// @access  Private
router.post("/reels/render/:name", auth, (req, res) => {
  if (process.env.VERCEL) {
    return res.status(400).json({
      msg: "Headless Chrome + FFmpeg rendering cannot run inside Vercel Serverless. Run the backend locally or on a VPS."
    });
  }
  if (activeRender && (activeRender.status === "Synthesizing Voice" || activeRender.status === "Rendering")) {
    return res.status(409).json({ msg: `Another reel ('${activeRender.name}') is currently rendering.` });
  }

  const safeName = path.basename(req.params.name);
  const reelsDir = getReelsDir();
  const renderScript = path.join(reelsDir, safeName, "render.mjs");
  if (!fs.existsSync(renderScript)) {
    return res.status(404).json({ msg: `render.mjs not found for '${safeName}'.` });
  }

  activeRender = {
    name: safeName,
    status: "Rendering",
    logs: `[SYSTEM] Starting render.mjs for '${safeName}'...\n`,
    outputUrl: null,
    startedAt: new Date().toISOString()
  };

  const child = spawn("node", [renderScript], { cwd: reelsDir });

  child.stdout.on("data", (d) => {
    if (activeRender) activeRender.logs += d.toString();
  });
  child.stderr.on("data", (d) => {
    if (activeRender) activeRender.logs += d.toString();
  });
  child.on("error", (err) => {
    if (activeRender) {
      activeRender.status = "Failed";
      activeRender.logs += `\n[ERROR] ${err.message}`;
    }
  });
  child.on("close", (code) => {
    if (activeRender) {
      activeRender.status = code === 0 ? "Completed" : "Failed";
      if (code === 0) {
        activeRender.outputUrl = `/reels-media/out/${encodeURIComponent(`${safeName}.mp4`)}`;
      }
      activeRender.logs += `\n[SYSTEM] Render exited with code ${code}.`;
    }
  });

  return res.json({ msg: `Started rendering '${safeName}'.`, activeRender });
});

module.exports = router;
module.exports.getReelsDir = getReelsDir;
