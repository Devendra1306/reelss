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

// @route   POST /api/reels/render/:name
// @desc    Execute render.mjs for a reel project (local/VPS only)
// @access  Private
router.post("/reels/render/:name", auth, (req, res) => {
  if (process.env.VERCEL) {
    return res.status(400).json({
      msg: "Headless Chrome + FFmpeg rendering cannot run inside Vercel Serverless. Run the backend locally or on a VPS."
    });
  }
  if (activeRender && activeRender.status === "Rendering") {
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
      activeRender.logs += `\n[SYSTEM] Render exited with code ${code}.`;
    }
  });

  return res.json({ msg: `Started rendering '${safeName}'.`, activeRender });
});

module.exports = router;
module.exports.getReelsDir = getReelsDir;
