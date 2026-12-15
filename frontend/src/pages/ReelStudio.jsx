import React, { useState, useEffect, useRef, useMemo } from "react";
import axios from "axios";
import {
  Clapperboard,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  Save,
  FolderOpen,
  Film,
  Monitor,
  Smartphone,
  RefreshCw,
  Terminal,
  Mic,
  Volume2,
  Loader2
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.port
    ? `${window.location.protocol}//${window.location.hostname}:5000/api`
    : "/api");

const MEDIA_BASE =
  import.meta.env.VITE_SOCKET_URL ||
  (window.location.port
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "");

const THEMES = {
  cream: { label: "Cream", bg: "#F3EFE7", ink: "#16161A", accent: "#FF4D2E", muted: "#7A746C", lightGrid: false },
  coral: { label: "Coral Punch", bg: "#FF4D2E", ink: "#FFFFFF", accent: "#FFE8A3", muted: "#FFE2DC", lightGrid: true },
  blue: { label: "Electric Blue", bg: "#2B3BFF", ink: "#FFFFFF", accent: "#FFE8A3", muted: "#D6DAFF", lightGrid: true },
  dark: { label: "Dark Terminal", bg: "#1E1C1A", ink: "#FFFFFF", accent: "#FF4D2E", muted: "#A19B93", lightGrid: true }
};

const PRESETS = {
  daily: {
    name: "daily-tech-reel",
    format: "9:16",
    language: "english",
    seriesTag: "TECH UPDATE",
    handle: "@manacontentbro",
    beats: [
      {
        id: 1,
        theme: "coral",
        eyebrow: "BREAKING AI NEWS",
        headline: "AI Video Studio Now Runs In Your Browser",
        punchWord: "Browser",
        subtext: "Deterministic 2.2s beat cadence with zero dead frames.",
        voiceText: "AI Video Studio now runs directly in your browser with zero dead frames.",
        duration: 3.0
      },
      {
        id: 2,
        theme: "cream",
        eyebrow: "PURE-TIME ENGINE",
        headline: "Every Frame Driven By Exact Time",
        punchWord: "Exact Time",
        subtext: "window.__SET_TIME__(t) syncs Chromium & FFmpeg cleanly.",
        voiceText: "Every frame is driven by exact time so Chromium and FFmpeg stay in sync.",
        duration: 3.0
      },
      {
        id: 3,
        theme: "blue",
        eyebrow: "BILINGUAL READY",
        headline: "Telugu, Tenglish & English Kinetic Type",
        punchWord: "Kinetic",
        subtext: "High-contrast safe zones built for Reels & Shorts.",
        voiceText: "Supports Telugu, Tenglish, and English kinetic typography with safe zones.",
        duration: 3.0
      },
      {
        id: 4,
        theme: "dark",
        eyebrow: "FOLLOW FOR MORE",
        headline: "Subscribe For Daily AI Drops",
        punchWord: "Daily",
        subtext: "Export standalone index.html or render MP4 locally.",
        voiceText: "Follow for daily AI drops and automated reel workflows.",
        duration: 3.0
      }
    ]
  },
  ancient: {
    name: "ancient-facts-reel",
    format: "9:16",
    language: "english",
    seriesTag: "ANCIENT FACTS",
    handle: "@manacontentbro",
    beats: [
      {
        id: 1,
        theme: "dark",
        eyebrow: "800 YEARS OLD",
        headline: "Floating Bricks Of Ramappa Temple",
        punchWord: "Floating",
        subtext: "Kakatiya engineers built stone that floats on water.",
        voiceText: "Eight hundred years ago, Kakatiya engineers built bricks that float on water.",
        duration: 3.2
      },
      {
        id: 2,
        theme: "cream",
        eyebrow: "SANDBOX FOUNDATION",
        headline: "Earthquake-Proof Engineering In 1213 AD",
        punchWord: "1213 AD",
        subtext: "A deep sand cushion absorbs seismic shockwaves.",
        voiceText: "A deep sand cushion foundation absorbs seismic shockwaves to protect the temple.",
        duration: 3.2
      },
      {
        id: 3,
        theme: "coral",
        eyebrow: "UNESCO HERITAGE",
        headline: "Carved From Hardest Black Dolerite",
        punchWord: "Dolerite",
        subtext: "Microscopic carvings sharper than modern CNC.",
        voiceText: "Carved from hard black dolerite with microscopic precision.",
        duration: 3.0
      }
    ]
  },
  explainer: {
    name: "youtube-explainer-16x9",
    format: "16:9",
    language: "english",
    seriesTag: "DEEP DIVE",
    handle: "@bytewire",
    beats: [
      {
        id: 1,
        theme: "blue",
        eyebrow: "ARCHITECTURE",
        headline: "How Deterministic Video Rendering Works",
        punchWord: "Deterministic",
        subtext: "No CSS timer drift — pure math from t = 0 to T_total.",
        voiceText: "Here is how deterministic video rendering works with zero timer drift.",
        duration: 3.2
      },
      {
        id: 2,
        theme: "cream",
        eyebrow: "PIPELINE",
        headline: "HTML5 Stage → Headless Chrome → FFmpeg MP4",
        punchWord: "FFmpeg",
        subtext: "Normalized to -14 LUFS with crisp 1080p h264 output.",
        voiceText: "Your HTML5 stage is captured frame by frame and mixed with voiceover in FFmpeg.",
        duration: 3.2
      }
    ]
  }
};

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildReelHtml({ format, seriesTag, handle, beats }) {
  const isWide = format === "16:9";
  const width = isWide ? 1920 : 1080;
  const height = isWide ? 1080 : 1920;

  let cursor = 0;
  const timeline = beats.map((b, idx) => {
    const start = cursor;
    const dur = Math.max(1.2, Number(b.duration) || 2.5);
    cursor += dur;
    return { ...b, index: idx, start, end: cursor, dur };
  });
  const totalDuration = Math.max(1, cursor);

  const beatsHtml = timeline
    .map((b) => {
      const th = THEMES[b.theme] || THEMES.cream;
      const safeHeadline = escapeHtml(b.headline);
      const safePunch = escapeHtml(b.punchWord || "").trim();
      const renderedHeadline =
        safePunch && safeHeadline.includes(safePunch)
          ? safeHeadline.replace(
              safePunch,
              `<span class="punch" style="color:${th.accent}">${safePunch}</span>`
            )
          : safeHeadline;

      return `
      <section class="beat" data-idx="${b.index}" data-start="${b.start.toFixed(3)}" data-end="${b.end.toFixed(3)}" style="background:${th.bg};color:${th.ink};">
        <div class="dot-grid ${th.lightGrid ? "light" : ""}"></div>
        <div class="safe-zone ${isWide ? "wide" : "tall"}">
          <div class="eyebrow" style="border-color:${th.accent};color:${th.accent}">${escapeHtml(b.eyebrow)}</div>
          <h1 class="headline">${renderedHeadline}</h1>
          <p class="subtext" style="color:${th.muted}">${escapeHtml(b.subtext)}</p>
        </div>
      </section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=${width}, height=${height}, initial-scale=1.0" />
  <title>${escapeHtml(seriesTag)} — Reel UI Studio</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #1E1C1A;
      font-family: 'Segoe UI', 'Nirmala UI', system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    #stage { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; }
    .beat {
      position: absolute; inset: 0;
      width: ${width}px; height: ${height}px;
      overflow: hidden;
      display: flex; align-items: center; justify-content: center;
      will-change: transform, clip-path, opacity;
    }
    .dot-grid {
      position: absolute; inset: -60px;
      background-image: radial-gradient(circle, rgba(22,22,26,0.12) 2.5px, transparent 2.5px);
      background-size: 36px 36px; pointer-events: none;
    }
    .dot-grid.light {
      background-image: radial-gradient(circle, rgba(255,255,255,0.14) 2.5px, transparent 2.5px);
    }
    #top-chrome {
      position: absolute;
      top: ${isWide ? 44 : 92}px;
      left: ${isWide ? 80 : 64}px;
      right: ${isWide ? 80 : 64}px;
      z-index: 50; pointer-events: none;
    }
    .top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .pill-tag {
      font-family: 'Consolas', monospace; font-size: ${isWide ? 22 : 26}px; font-weight: 800;
      letter-spacing: 0.08em; padding: 10px 22px; border-radius: 999px;
      background: rgba(22,22,26,0.85); color: #FFFFFF; border: 2px solid rgba(255,255,255,0.2);
    }
    .handle {
      font-family: 'Consolas', monospace; font-size: ${isWide ? 22 : 26}px; font-weight: 700;
      color: #FFFFFF; background: rgba(22,22,26,0.75); padding: 10px 20px; border-radius: 999px;
    }
    .prog-track { width: 100%; height: 8px; background: rgba(255,255,255,0.22); border-radius: 999px; overflow: hidden; }
    .prog-fill { height: 100%; width: 0%; background: #FFFFFF; border-radius: 999px; }
    .safe-zone {
      position: relative; z-index: 10;
      display: flex; flex-direction: column; justify-content: center;
    }
    .safe-zone.tall { width: 920px; padding: 48px; gap: 36px; }
    .safe-zone.wide { width: 1520px; padding: 48px; gap: 28px; }
    .eyebrow {
      align-self: flex-start;
      font-family: 'Consolas', monospace; font-size: ${isWide ? 24 : 28}px; font-weight: 800;
      letter-spacing: 0.12em; padding: 10px 22px; border: 3px solid; border-radius: 999px;
    }
    .headline {
      font-size: ${isWide ? 84 : 96}px; line-height: 1.04; font-weight: 900; letter-spacing: -0.02em;
    }
    .subtext {
      font-size: ${isWide ? 36 : 42}px; line-height: 1.35; font-weight: 600; max-width: 92%;
    }
  </style>
</head>
<body>
  <div id="stage">
    <div id="top-chrome">
      <div class="top-row">
        <div class="pill-tag">${escapeHtml(seriesTag)}</div>
        <div class="handle">${escapeHtml(handle)}</div>
      </div>
      <div class="prog-track"><div class="prog-fill" id="prog-fill"></div></div>
    </div>
    ${beatsHtml}
  </div>
  <script>
    const TOTAL = ${totalDuration.toFixed(3)};
    const beats = Array.from(document.querySelectorAll('.beat')).map((el) => ({
      el,
      grid: el.querySelector('.dot-grid'),
      zone: el.querySelector('.safe-zone'),
      start: parseFloat(el.dataset.start),
      end: parseFloat(el.dataset.end)
    }));
    const progFill = document.getElementById('prog-fill');
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

    window.__TOTAL_DURATION__ = TOTAL;
    window.__SET_TIME__ = function(t) {
      const sec = clamp(Number(t) || 0, 0, TOTAL);
      progFill.style.width = ((sec / TOTAL) * 100).toFixed(2) + '%';

      beats.forEach((b, i) => {
        const dur = Math.max(0.1, b.end - b.start);
        const local = sec - b.start;
        const active = sec >= b.start - 0.35 && sec <= b.end;
        if (!active && !(i === beats.length - 1 && sec >= b.end)) {
          b.el.style.opacity = '0';
          b.el.style.zIndex = '1';
          return;
        }
        b.el.style.opacity = '1';
        b.el.style.zIndex = String(10 + i);
        const enterK = i === 0 ? 1 : easeOut(clamp((sec - (b.start - 0.35)) / 0.35));
        b.el.style.clipPath = 'inset(' + ((1 - enterK) * 100).toFixed(2) + '% 0 0 0)';
        const drift = clamp(local / dur);
        const scale = 1 + 0.04 * drift;
        const bob = Math.sin(sec * 2.4 + i) * 8;
        b.zone.style.transform = 'scale(' + scale.toFixed(4) + ') translateY(' + bob.toFixed(1) + 'px)';
        if (b.grid) {
          b.grid.style.transform = 'translate(' + (Math.sin(sec * 0.5) * 16).toFixed(1) + 'px, ' + (Math.cos(sec * 0.4) * 16).toFixed(1) + 'px)';
        }
      });
    };
    window.__SET_TIME__(0);
  </script>
</body>
</html>`;
}

export default function ReelStudio() {
  const [activeTab, setActiveTab] = useState("studio"); // "studio" | "library"
  const [projectName, setProjectName] = useState(PRESETS.daily.name);
  const [format, setFormat] = useState(PRESETS.daily.format);
  const [language, setLanguage] = useState(PRESETS.daily.language);
  const [useVoice, setUseVoice] = useState(true);
  const [previewSpeech, setPreviewSpeech] = useState(true);
  const [seriesTag, setSeriesTag] = useState(PRESETS.daily.seriesTag);
  const [handle, setHandle] = useState(PRESETS.daily.handle);
  const [beats, setBeats] = useState(PRESETS.daily.beats);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [customLoadedHtml, setCustomLoadedHtml] = useState(null);
  const [customLoadedTitle, setCustomLoadedTitle] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Library & render state
  const [library, setLibrary] = useState({ available: false, projects: [], outputs: [], reelsDir: "" });
  const [loadingLib, setLoadingLib] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [activeRender, setActiveRender] = useState(null);

  const iframeRef = useRef(null);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);
  const spokenBeatRef = useRef(-1);

  const beatTimings = useMemo(() => {
    let cursor = 0;
    return beats.map((b, idx) => {
      const start = cursor;
      const dur = Math.max(1.2, Number(b.duration) || 2.5);
      cursor += dur;
      return { idx, start, end: cursor, text: (b.voiceText || `${b.headline}. ${b.subtext}`).trim() };
    });
  }, [beats]);

  const totalDuration = useMemo(() => {
    if (customLoadedHtml) return 22;
    return beatTimings.reduce((acc, b) => acc + (b.end - b.start), 0);
  }, [beatTimings, customLoadedHtml]);

  const combinedVoiceText = useMemo(() => {
    return beatTimings.map((b) => b.text).filter(Boolean).join(" ");
  }, [beatTimings]);

  const generatedHtml = useMemo(() => {
    return customLoadedHtml || buildReelHtml({ format, seriesTag, handle, beats });
  }, [customLoadedHtml, format, seriesTag, handle, beats]);

  const getHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });

  const fetchLibrary = async () => {
    setLoadingLib(true);
    try {
      const res = await axios.get(`${API_URL}/reels`, getHeaders());
      setLibrary(res.data);
      if (res.data.activeRender) {
        setActiveRender(res.data.activeRender);
      }
    } catch (err) {
      setStatusMsg(err.response?.data?.msg || "Could not reach /api/reels.");
    } finally {
      setLoadingLib(false);
    }
  };

  useEffect(() => {
    fetchLibrary();
  }, []);

  // Poll render status while rendering
  useEffect(() => {
    const isBusy =
      activeRender &&
      (activeRender.status === "Synthesizing Voice" || activeRender.status === "Rendering");
    if (!isBusy) return;

    const timer = setInterval(async () => {
      try {
        const res = await axios.get(`${API_URL}/reels/render-status`, getHeaders());
        const r = res.data.activeRender;
        if (r) {
          setActiveRender(r);
          if (r.status === "Completed") {
            setStatusMsg(`MP4 rendered with voice & animations: ${r.name}.mp4`);
            fetchLibrary();
            if (r.outputUrl) {
              setSelectedVideo({ name: `${r.name}.mp4`, url: r.outputUrl });
              setActiveTab("library");
            }
          } else if (r.status === "Failed") {
            setStatusMsg(`Render failed for '${r.name}'. Check render logs below.`);
          }
        }
      } catch (_) {}
    }, 2000);

    return () => clearInterval(timer);
  }, [activeRender?.status, activeRender?.name]);

  // Drive deterministic iframe time + optional browser speech preview
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (win && typeof win.__SET_TIME__ === "function") {
      win.__SET_TIME__(currentTime);
    }

    if (isPlaying && previewSpeech && !customLoadedHtml && typeof window.speechSynthesis !== "undefined") {
      const activeBeat = beatTimings.find((b) => currentTime >= b.start && currentTime < b.end);
      if (activeBeat && spokenBeatRef.current !== activeBeat.idx) {
        spokenBeatRef.current = activeBeat.idx;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(activeBeat.text);
        utter.lang = language === "telugu" ? "te-IN" : language === "hindi" ? "hi-IN" : "en-US";
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      }
    }
  }, [currentTime, generatedHtml, isPlaying, previewSpeech, customLoadedHtml, beatTimings, language]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      spokenBeatRef.current = -1;
      if (typeof window.speechSynthesis !== "undefined") {
        window.speechSynthesis.cancel();
      }
      return;
    }

    const tick = (now) => {
      if (lastFrameRef.current !== null) {
        const dt = (now - lastFrameRef.current) / 1000;
        setCurrentTime((prev) => {
          const maxDur = iframeRef.current?.contentWindow?.__TOTAL_DURATION__ || totalDuration;
          const next = prev + dt;
          if (next >= maxDur) {
            setIsPlaying(false);
            return maxDur;
          }
          return next;
        });
      }
      lastFrameRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalDuration]);

  const loadPreset = (key) => {
    const p = PRESETS[key];
    setCustomLoadedHtml(null);
    setCustomLoadedTitle("");
    setProjectName(p.name);
    setFormat(p.format);
    setLanguage(p.language || "english");
    setSeriesTag(p.seriesTag);
    setHandle(p.handle);
    setBeats(p.beats);
    setCurrentTime(0);
    setIsPlaying(false);
    setStatusMsg(`Loaded '${p.name}' preset.`);
  };

  const addBeat = () => {
    const themeKeys = Object.keys(THEMES);
    const nextTheme = themeKeys[beats.length % themeKeys.length];
    setCustomLoadedHtml(null);
    setBeats([
      ...beats,
      {
        id: Date.now(),
        theme: nextTheme,
        eyebrow: "NEW BEAT",
        headline: "Your Next Kinetic Headline",
        punchWord: "Kinetic",
        subtext: "Short, punchy supporting line.",
        voiceText: "Your next kinetic headline with a punchy supporting line.",
        duration: 2.8
      }
    ]);
  };

  const updateBeat = (idx, field, value) => {
    setCustomLoadedHtml(null);
    setBeats((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
  };

  const removeBeat = (idx) => {
    if (beats.length <= 1) return;
    setCustomLoadedHtml(null);
    setBeats((prev) => prev.filter((_, i) => i !== idx));
  };

  const downloadHtml = () => {
    const blob = new Blob([generatedHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName || "reel"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveToDisk = async () => {
    setStatusMsg("Saving to K:\\reels...");
    try {
      const res = await axios.post(
        `${API_URL}/reels/save`,
        { name: projectName, html: generatedHtml },
        getHeaders()
      );
      setStatusMsg(res.data.msg);
      fetchLibrary();
    } catch (err) {
      setStatusMsg(err.response?.data?.msg || "Failed to save to disk.");
    }
  };

  const generateFullMp4 = async () => {
    setStatusMsg(`Starting voiceover + Chromium/FFmpeg MP4 render for '${projectName}'...`);
    try {
      const res = await axios.post(
        `${API_URL}/reels/generate`,
        {
          name: projectName,
          html: generatedHtml,
          language,
          voiceText: combinedVoiceText,
          totalDuration,
          useVoice
        },
        getHeaders()
      );
      setActiveRender(res.data.activeRender);
      setStatusMsg(res.data.msg);
    } catch (err) {
      setStatusMsg(err.response?.data?.msg || "Failed to generate MP4.");
    }
  };

  const loadProjectFromDisk = async (name) => {
    setStatusMsg(`Loading '${name}' from K:\\reels...`);
    try {
      const res = await axios.get(`${API_URL}/reels/project/${encodeURIComponent(name)}/html`, getHeaders());
      setCustomLoadedHtml(res.data.html);
      setCustomLoadedTitle(name);
      setProjectName(name);
      setCurrentTime(0);
      setIsPlaying(false);
      setActiveTab("studio");
      setStatusMsg(`Loaded '${name}/index.html' into deterministic stage.`);
    } catch (err) {
      setStatusMsg(err.response?.data?.msg || "Failed to load project HTML.");
    }
  };

  const triggerRender = async (name) => {
    setStatusMsg(`Starting render.mjs for '${name}'...`);
    try {
      const res = await axios.post(`${API_URL}/reels/render/${encodeURIComponent(name)}`, {}, getHeaders());
      setActiveRender(res.data.activeRender);
      setStatusMsg(res.data.msg);
      fetchLibrary();
    } catch (err) {
      setStatusMsg(err.response?.data?.msg || "Failed to start render.");
    }
  };

  const isWide = format === "16:9";
  const stageScale = isWide ? 0.24 : 0.27;
  const stageW = isWide ? 1920 : 1080;
  const stageH = isWide ? 1080 : 1920;
  const isRendering =
    activeRender &&
    (activeRender.status === "Synthesizing Voice" || activeRender.status === "Rendering");

  return (
    <div className="space-y-6 pb-12">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <Clapperboard className="w-5 h-5 text-white" />
          <div>
            <h2 className="text-base font-bold text-white tracking-wider font-mono uppercase">
              Reel UI Studio
            </h2>
            <p className="text-xs text-zinc-400 font-mono">
              Voice-synced HTML5 motion reels &amp; K:\reels MP4 renderer ({totalDuration.toFixed(1)}s)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("studio")}
            className={`px-3.5 py-2 text-xs font-mono uppercase tracking-wider border cursor-pointer ${
              activeTab === "studio"
                ? "bg-white text-black border-white font-bold"
                : "bg-black text-zinc-400 border-zinc-800 hover:text-white"
            }`}
          >
            Studio Builder
          </button>
          <button
            onClick={() => {
              setActiveTab("library");
              fetchLibrary();
            }}
            className={`px-3.5 py-2 text-xs font-mono uppercase tracking-wider border cursor-pointer flex items-center gap-2 ${
              activeTab === "library"
                ? "bg-white text-black border-white font-bold"
                : "bg-black text-zinc-400 border-zinc-800 hover:text-white"
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>K:\reels ({library.projects.length})</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-200 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg("")} className="text-zinc-500 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {activeRender && (
        <div className="bg-zinc-950 border border-zinc-800 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-white font-bold flex items-center gap-2">
              {isRendering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              RENDER PIPELINE ({activeRender.name}): {activeRender.status.toUpperCase()}
            </span>
            {activeRender.outputUrl && (
              <button
                onClick={() => {
                  setSelectedVideo({ name: `${activeRender.name}.mp4`, url: activeRender.outputUrl });
                  setActiveTab("library");
                }}
                className="px-2.5 py-1 bg-white text-black text-[11px] font-bold cursor-pointer"
              >
                Watch MP4 →
              </button>
            )}
          </div>
          <pre className="text-[11px] font-mono text-zinc-400 bg-black border border-zinc-900 p-2.5 max-h-36 overflow-y-auto whitespace-pre-wrap">
            {activeRender.logs}
          </pre>
        </div>
      )}

      {activeTab === "studio" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: Editor */}
          <div className="lg:col-span-7 space-y-4">
            {/* Presets & Format */}
            <div className="bg-zinc-950 border border-zinc-800 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider">
                  Presets
                </span>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => loadPreset("daily")} className="px-2.5 py-1 text-[11px] font-mono border border-zinc-700 bg-black text-zinc-200 hover:border-white cursor-pointer">
                    Daily Tech (9:16)
                  </button>
                  <button onClick={() => loadPreset("ancient")} className="px-2.5 py-1 text-[11px] font-mono border border-zinc-700 bg-black text-zinc-200 hover:border-white cursor-pointer">
                    Ancient Facts (9:16)
                  </button>
                  <button onClick={() => loadPreset("explainer")} className="px-2.5 py-1 text-[11px] font-mono border border-zinc-700 bg-black text-zinc-200 hover:border-white cursor-pointer">
                    Explainer (16:9)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Project Slug</label>
                  <input
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Series Tag</label>
                  <input
                    value={seriesTag}
                    onChange={(e) => { setCustomLoadedHtml(null); setSeriesTag(e.target.value); }}
                    className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Handle</label>
                  <input
                    value={handle}
                    onChange={(e) => { setCustomLoadedHtml(null); setHandle(e.target.value); }}
                    className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Canvas</label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => { setCustomLoadedHtml(null); setFormat("9:16"); }}
                      className={`py-2 text-[11px] font-mono border flex items-center justify-center gap-1 cursor-pointer ${
                        format === "9:16" ? "bg-white text-black border-white font-bold" : "bg-black text-zinc-400 border-zinc-800"
                      }`}
                    >
                      <Smartphone className="w-3 h-3" /> 9:16
                    </button>
                    <button
                      onClick={() => { setCustomLoadedHtml(null); setFormat("16:9"); }}
                      className={`py-2 text-[11px] font-mono border flex items-center justify-center gap-1 cursor-pointer ${
                        format === "16:9" ? "bg-white text-black border-white font-bold" : "bg-black text-zinc-400 border-zinc-800"
                      }`}
                    >
                      <Monitor className="w-3 h-3" /> 16:9
                    </button>
                  </div>
                </div>
              </div>

              {/* Voiceover Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-900">
                <div>
                  <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Voice Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                  >
                    <option value="english">English (Piper TTS)</option>
                    <option value="telugu">Telugu (Edge/Piper TTS)</option>
                    <option value="hindi">Hindi (Piper TTS)</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={() => setUseVoice(!useVoice)}
                    className={`w-full py-2 px-3 text-xs font-mono border flex items-center justify-center gap-1.5 cursor-pointer ${
                      useVoice ? "bg-white text-black border-white font-bold" : "bg-black text-zinc-400 border-zinc-800"
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>{useVoice ? "AI Voice + Synth Bed" : "Synth Bed Only"}</span>
                  </button>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={() => setPreviewSpeech(!previewSpeech)}
                    className={`w-full py-2 px-3 text-xs font-mono border flex items-center justify-center gap-1.5 cursor-pointer ${
                      previewSpeech ? "bg-zinc-900 text-white border-zinc-600" : "bg-black text-zinc-500 border-zinc-800"
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{previewSpeech ? "Live Speech: ON" : "Live Speech: OFF"}</span>
                  </button>
                </div>
              </div>
            </div>

            {customLoadedHtml ? (
              <div className="bg-zinc-950 border border-zinc-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-white">
                    Viewing disk project: <span className="font-bold">{customLoadedTitle}/index.html</span>
                  </span>
                  <button
                    onClick={() => setCustomLoadedHtml(null)}
                    className="px-3 py-1.5 text-xs font-mono border border-zinc-700 bg-black text-white hover:bg-zinc-900 cursor-pointer"
                  >
                    Switch Back to Beat Editor
                  </button>
                </div>
                <p className="text-xs text-zinc-400 font-mono">
                  Use the player controls on the right to scrub `window.__SET_TIME__(t)` across this reel.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider">
                    Kinetic Beats ({beats.length})
                  </span>
                  <button
                    onClick={addBeat}
                    className="px-3 py-1.5 text-xs font-mono bg-white text-black font-bold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-200"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Beat
                  </button>
                </div>

                {beats.map((b, idx) => (
                  <div key={b.id} className="bg-zinc-950 border border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-zinc-400">BEAT #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={b.theme}
                          onChange={(e) => updateBeat(idx, "theme", e.target.value)}
                          className="px-2 py-1 bg-black border border-zinc-800 text-[11px] font-mono text-white"
                        >
                          {Object.entries(THEMES).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.1"
                          min="1.2"
                          max="10"
                          value={b.duration}
                          onChange={(e) => updateBeat(idx, "duration", e.target.value)}
                          className="w-16 px-2 py-1 bg-black border border-zinc-800 text-[11px] font-mono text-white"
                          title="Duration (seconds)"
                        />
                        <button
                          onClick={() => removeBeat(idx)}
                          className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                          title="Remove beat"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        value={b.eyebrow}
                        onChange={(e) => updateBeat(idx, "eyebrow", e.target.value)}
                        placeholder="Eyebrow pill"
                        className="px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                      />
                      <input
                        value={b.punchWord}
                        onChange={(e) => updateBeat(idx, "punchWord", e.target.value)}
                        placeholder="Highlighted punch word"
                        className="px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                      />
                    </div>
                    <input
                      value={b.headline}
                      onChange={(e) => updateBeat(idx, "headline", e.target.value)}
                      placeholder="Main headline"
                      className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-white font-mono"
                    />
                    <input
                      value={b.subtext}
                      onChange={(e) => updateBeat(idx, "subtext", e.target.value)}
                      placeholder="Supporting subtext"
                      className="w-full px-2.5 py-2 bg-black border border-zinc-800 text-xs text-zinc-300 font-mono"
                    />
                    <div className="flex items-center gap-2">
                      <Mic className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <input
                        value={b.voiceText || ""}
                        onChange={(e) => updateBeat(idx, "voiceText", e.target.value)}
                        placeholder="Voiceover narration line for this beat"
                        className="w-full px-2.5 py-1.5 bg-black border border-zinc-800 text-xs text-zinc-200 font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Live Deterministic Stage */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-zinc-950 border border-zinc-800 p-4 flex flex-col items-center gap-4">
              <div className="w-full flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>STAGE ({stageW}×{stageH})</span>
                <span>{currentTime.toFixed(2)}s / {totalDuration.toFixed(2)}s</span>
              </div>

              <div
                className="relative bg-black border border-zinc-800 overflow-hidden"
                style={{
                  width: `${Math.round(stageW * stageScale)}px`,
                  height: `${Math.round(stageH * stageScale)}px`
                }}
              >
                <iframe
                  ref={iframeRef}
                  title="Reel Stage Preview"
                  srcDoc={generatedHtml}
                  onLoad={() => {
                    const win = iframeRef.current?.contentWindow;
                    if (win && typeof win.__SET_TIME__ === "function") {
                      win.__SET_TIME__(currentTime);
                    }
                  }}
                  style={{
                    width: `${stageW}px`,
                    height: `${stageH}px`,
                    transform: `scale(${stageScale})`,
                    transformOrigin: "top left",
                    border: "none",
                    pointerEvents: "none"
                  }}
                />
              </div>

              {/* Timeline Scrubber */}
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.02}
                value={currentTime}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(parseFloat(e.target.value));
                }}
                className="w-full accent-white cursor-pointer"
              />

              {/* Transport & Export */}
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (currentTime >= totalDuration) setCurrentTime(0);
                      setIsPlaying(!isPlaying);
                    }}
                    className="px-3.5 py-2 bg-white text-black text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-200"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  <button
                    onClick={() => { setIsPlaying(false); setCurrentTime(0); }}
                    className="p-2 border border-zinc-800 bg-black text-zinc-300 hover:text-white cursor-pointer"
                    title="Reset to 0s"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={downloadHtml}
                    className="px-3 py-2 border border-zinc-700 bg-black text-xs font-mono text-white hover:border-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> HTML
                  </button>
                  <button
                    onClick={saveToDisk}
                    className="px-3 py-2 border border-zinc-700 bg-black text-xs font-mono text-white hover:border-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save
                  </button>
                </div>
              </div>

              <button
                onClick={generateFullMp4}
                disabled={isRendering}
                className="w-full py-2.5 bg-white text-black text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-zinc-200 disabled:opacity-50"
              >
                {isRendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
                <span>{isRendering ? "Rendering MP4..." : "Generate MP4 (Voice + Animations)"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* LIBRARY TAB */
        <div className="space-y-6">
          <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-4">
            <div className="text-xs font-mono text-zinc-300">
              Source Directory: <span className="text-white font-bold">{library.reelsDir || "Not detected"}</span>
              {library.serverless && (
                <span className="ml-2 text-amber-400">
                  (Vercel serverless cannot access local K:\reels disk; run backend locally for disk sync &amp; MP4 rendering)
                </span>
              )}
            </div>
            <button
              onClick={fetchLibrary}
              disabled={loadingLib}
              className="px-3 py-1.5 border border-zinc-700 bg-black text-xs font-mono text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLib ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>

          {/* Projects */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
              Reel Projects ({library.projects.length})
            </h3>
            {library.projects.length === 0 ? (
              <div className="p-6 bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-500">
                No local reel projects found. Use the Studio Builder tab to create and preview reels anywhere.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {library.projects.map((p) => (
                  <div key={p.name} className="bg-zinc-950 border border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono font-bold text-white">{p.name}</span>
                      {p.hasRenderScript && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 text-zinc-300">
                          render.mjs
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => loadProjectFromDisk(p.name)}
                        className="flex-1 py-2 bg-white text-black text-xs font-mono font-bold cursor-pointer hover:bg-zinc-200"
                      >
                        Load in Studio
                      </button>
                      {p.hasRenderScript && (
                        <button
                          onClick={() => triggerRender(p.name)}
                          className="px-3 py-2 border border-zinc-700 bg-black text-xs font-mono text-white hover:border-white cursor-pointer flex items-center gap-1"
                        >
                          <Terminal className="w-3.5 h-3.5" /> Render
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rendered Outputs */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
              Rendered MP4s ({library.outputs.length})
            </h3>
            {selectedVideo && (
              <div className="bg-zinc-950 border border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-white">
                  <span>Playing: {selectedVideo.name}</span>
                  <button onClick={() => setSelectedVideo(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                    Close ✕
                  </button>
                </div>
                <video
                  src={`${MEDIA_BASE}${selectedVideo.url}`}
                  controls
                  autoPlay
                  className="max-h-[480px] mx-auto border border-zinc-800 bg-black"
                />
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {library.outputs.map((o) => (
                <div key={o.url} className="bg-zinc-950 border border-zinc-800 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-white truncate flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{o.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 mt-1">
                      {(o.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedVideo(o)}
                    className="px-3 py-1.5 bg-white text-black text-xs font-mono font-bold cursor-pointer shrink-0"
                  >
                    Play
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
