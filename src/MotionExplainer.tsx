import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
} from "remotion";
import { PodcastClipProps, Word } from "./types";

interface SceneTheme {
  tag: string;
  accent: string;
  bgRadial: string;
  bgBase: string;
  visual: "device" | "window" | "keycap" | "gears" | "cta" | "metric" | "checklist" | "neural" | "chart" | "layers";
}

const ACCENT_OVERRIDES: Record<string, { accent: string; bgRadial: string; bgBase: string }> = {
  cyan:    { accent: "#38BDF8", bgRadial: "rgba(56, 189, 248, 0.18)", bgBase: "#060B14" },
  emerald: { accent: "#34D399", bgRadial: "rgba(52, 211, 153, 0.18)", bgBase: "#04100C" },
  violet:  { accent: "#A78BFA", bgRadial: "rgba(167, 139, 250, 0.18)", bgBase: "#0A0716" },
  amber:   { accent: "#FBBF24", bgRadial: "rgba(251, 191, 36, 0.17)", bgBase: "#120D04" },
};

function pickAdaptiveVisual(
  sceneIdx: number,
  numScenes: number,
  sceneText: string,
  fallbackVisual: SceneTheme["visual"],
  prevVisual?: SceneTheme["visual"]
): SceneTheme["visual"] {
  if (sceneIdx === numScenes - 1 && numScenes >= 3) return "cta";
  const t = sceneText.toLowerCase();
  let chosen: SceneTheme["visual"] | null = null;
  if (/\b(pertama|kedua|ketiga|langkah|tips|cara)\b/.test(t)) chosen = "checklist";
  else if (/(\d+x|\d+%|juta|ribu|cepat|naik|efisien|produktivitas)/.test(t)) chosen = "chart";
  else if (/\b(ai|kecerdasan|agent|otak|otomatis|belajar|analisis)\b/.test(t)) chosen = "neural";
  else if (/\b(kode|code|script|terminal|bug|proyek|project)\b/.test(t)) chosen = "device";
  else if (/\b(sistem|arsitektur|struktur|komponen|lapisan)\b/.test(t)) chosen = "layers";

  const cycle: SceneTheme["visual"][] = ["neural", "checklist", "chart", "layers", "device"];
  if (!chosen || chosen === prevVisual) {
    const alt = cycle.find((v) => v !== prevVisual && v !== chosen) || fallbackVisual;
    return cycle[sceneIdx % cycle.length] === prevVisual ? alt : cycle[sceneIdx % cycle.length];
  }
  return chosen;
}

interface SentenceScene {
  startSec: number;
  endSec: number;
  text: string;
  bullets: string[];
}

function buildSentenceScenes(words: Word[], totalSec: number): SentenceScene[] {
  if (!words || words.length === 0) {
    return Array.from({ length: 5 }, (_, i) => ({
      startSec: (i / 5) * totalSec,
      endSec: ((i + 1) / 5) * totalSec,
      text: "",
      bullets: ["01 ANALISIS", "02 OTOMATIS", "03 HASIL"],
    }));
  }

  const groups: Word[][] = [];
  let cur: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    cur.push(w);
    const next = words[i + 1];
    const hasPunct = /[.!?]$/.test(w.text.trim());
    const hasCommaBreak = /[,;]$/.test(w.text.trim()) && cur.length >= 6;
    const hasPause = next ? next.start - w.end > 0.30 : true;
    if ((hasPunct || hasCommaBreak || (hasPause && cur.length >= 4) || cur.length >= 11) && cur.length > 0) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) groups.push(cur);

  // If single long sentence, split into 3 balanced chunks for visual variety
  if (groups.length === 1 && words.length >= 9) {
    const third = Math.ceil(words.length / 3);
    groups.length = 0;
    for (let i = 0; i < words.length; i += third) {
      groups.push(words.slice(i, i + third));
    }
  }

  // Merge excess groups if > 5 so pacing stays clean
  while (groups.length > 5) {
    let minIdx = 0;
    let minLen = Infinity;
    for (let i = 0; i < groups.length - 1; i++) {
      const comb = groups[i].length + groups[i + 1].length;
      if (comb < minLen) {
        minLen = comb;
        minIdx = i;
      }
    }
    groups.splice(minIdx, 2, [...groups[minIdx], ...groups[minIdx + 1]]);
  }

  return groups.map((g, gi) => {
    const startSec = gi === 0 ? 0 : g[0].start;
    const endSec = gi === groups.length - 1 ? totalSec : groups[gi + 1][0].start;
    const text = g.map((w) => w.text).join(" ");
    const cleanWords = g
      .map((w) => w.text.replace(/[.,!?;:'"()]/g, "").trim())
      .filter((t) => t.length > 2);
    const b1 = cleanWords.slice(0, 2).join(" ").toUpperCase() || "TAHAP 1";
    const b2 = cleanWords.slice(2, 4).join(" ").toUpperCase() || "PROSES AI";
    const b3 = cleanWords.slice(-2).join(" ").toUpperCase() || "SELESAI";
    return { startSec, endSec, text, bullets: [b1, b2, b3] };
  });
}

function extractKineticKeyword(chunk?: Word[]): string {
  if (!chunk || chunk.length === 0) return "";
  const stop = new Set(["yang", "dan", "di", "ke", "dari", "ini", "itu", "untuk", "dengan", "pada", "atau", "kamu", "akan", "bisa", "juga", "agar", "lalu", "secara"]);
  let best = "";
  for (const w of chunk) {
    const clean = w.text.replace(/[.,!?;:'"()]/g, "");
    if (!clean) continue;
    if (/\d/.test(clean)) return clean.toUpperCase();
    if (!stop.has(clean.toLowerCase()) && clean.length > best.length) {
      best = clean;
    }
  }
  return (best || chunk[0].text.replace(/[.,!?;:'"]/g, "")).toUpperCase();
}

const SCENE_THEMES: SceneTheme[] = [
  {
    tag: "INTRO",
    accent: "#38BDF8",
    bgRadial: "rgba(56, 189, 248, 0.16)",
    bgBase: "#060B14",
    visual: "device",
  },
  {
    tag: "PRO",
    accent: "#34D399",
    bgRadial: "rgba(52, 211, 153, 0.16)",
    bgBase: "#04100C",
    visual: "window",
  },
  {
    tag: "KEY",
    accent: "#FBBF24",
    bgRadial: "rgba(251, 191, 36, 0.15)",
    bgBase: "#120D04",
    visual: "keycap",
  },
  {
    tag: "AI",
    accent: "#A78BFA",
    bgRadial: "rgba(167, 139, 250, 0.16)",
    bgBase: "#0A0716",
    visual: "gears",
  },
  {
    tag: "CTA",
    accent: "#F472B6",
    bgRadial: "rgba(244, 114, 182, 0.16)",
    bgBase: "#130612",
    visual: "cta",
  },
];

const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 193 + 47) % 100,
  y: (i * 137 + 23) % 100,
  size: (i % 3) * 2 + 3,
  speed: 0.35 + (i % 4) * 0.15,
}));

export const MotionExplainer: React.FC<PodcastClipProps> = ({
  videoSrc,
  title,
  words,
  waveform = [],
  showVideoWindow = false,
  bgmMode = "lofi",
  accentTheme = "auto",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentTime = frame / fps;
  const totalSec = Math.max(1, durationInFrames / fps);
  const resolvedSrc = videoSrc.startsWith("http") ? videoSrc : staticFile(videoSrc);

  // Build scenes synced to actual sentence boundaries
  const sentenceScenes = buildSentenceScenes(words, totalSec);
  const numScenes = sentenceScenes.length;
  const rawIdx = sentenceScenes.findIndex(
    (s) => currentTime >= s.startSec && currentTime < s.endSec
  );
  const sceneIdx = rawIdx >= 0 ? rawIdx : numScenes - 1;
  const activeSent = sentenceScenes[sceneIdx];
  const baseTheme = SCENE_THEMES[sceneIdx % SCENE_THEMES.length];
  const themeOverride = accentTheme !== "auto" ? ACCENT_OVERRIDES[accentTheme] : undefined;
  const sceneStartFrame = Math.floor(activeSent.startSec * fps);
  const sceneEndFrame = Math.floor(activeSent.endSec * fps);
  const localFrame = Math.max(0, frame - sceneStartFrame);
  const framesLeft = Math.max(0, sceneEndFrame - frame);

  const prevVisual =
    sceneIdx > 0
      ? pickAdaptiveVisual(
          sceneIdx - 1,
          numScenes,
          sentenceScenes[sceneIdx - 1].text,
          SCENE_THEMES[(sceneIdx - 1) % SCENE_THEMES.length].visual
        )
      : undefined;
  const activeVisual = pickAdaptiveVisual(sceneIdx, numScenes, activeSent.text, baseTheme.visual, prevVisual);
  const theme: SceneTheme = {
    ...baseTheme,
    ...(themeOverride || {}),
    visual: activeVisual,
  };

  const sceneEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 120, mass: 0.7 },
  });
  const sceneExit = sceneIdx < numScenes - 1 ? interpolate(framesLeft, [0, 8], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const sceneSpan = Math.max(15, sceneEndFrame - sceneStartFrame);
  const camPush = interpolate(localFrame, [0, sceneSpan], [1.0, 1.07], { extrapolateRight: "clamp" });
  const heroScale = interpolate(sceneEnter, [0, 1], [0.84, 1.12]) * interpolate(sceneExit, [0, 1], [0.92, 1]) * camPush;
  const heroOpacity = interpolate(sceneEnter, [0, 0.5, 1], [0, 0.85, 1]) * sceneExit;
  const lightSweepX = interpolate(localFrame, [0, 20], [-120, 220], { extrapolateRight: "clamp" });
  const floatY = Math.sin(frame * 0.065) * 11;
  const floatRot = Math.sin(frame * 0.045) * 1.4;
  const voiceAmp = waveform.length > 0 ? waveform[Math.min(frame, waveform.length - 1)] : 0.45;

  // Top-right 11-bar compact audio visualizer
  const rawLevel = waveform.length > 0 ? waveform[Math.min(frame, waveform.length - 1)] : 0.4;
  const bars = Array.from({ length: 11 }, (_, i) => {
    const wave = Math.abs(Math.sin(frame * 0.25 + i * 0.65));
    return Math.max(10, Math.min(34, 10 + (rawLevel * 0.6 + wave * 0.4) * 24));
  });

  // Chunk words into 5-word clean editorial phrases with zero overlap and zero blink gaps
  const CHUNK_SIZE = 5;
  const chunks: Word[][] = [];
  for (let i = 0; i < words.length; i += CHUNK_SIZE) {
    chunks.push(words.slice(i, i + CHUNK_SIZE));
  }
  const activeChunkIdx = chunks.findIndex((c, ci) => {
    const s = ci === 0 ? 0 : c[0].start;
    const nextStart = ci + 1 < chunks.length ? chunks[ci + 1][0].start : c[c.length - 1].end + 0.5;
    return currentTime >= s && currentTime < nextStart;
  });
  const activeChunk = activeChunkIdx >= 0 ? chunks[activeChunkIdx] : undefined;
  let activeWordIdx = -1;
  if (activeChunk) {
    for (let wi = 0; wi < activeChunk.length; wi++) {
      if (currentTime >= activeChunk[wi].start) {
        activeWordIdx = wi;
      }
    }
    if (activeWordIdx < 0) activeWordIdx = 0;
  }

  const shortTitle = (title || "MOTION EXPLAINER").toUpperCase().slice(0, 22);
  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);
  const kineticKeyword = extractKineticKeyword(activeChunk);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bgBase, overflow: "hidden" }}>
      <Audio src={resolvedSrc} volume={1.0} />
      {bgmMode === "hype" ? (
        <Audio src={staticFile("music/hype_beat.wav")} volume={0.14} />
      ) : bgmMode !== "none" ? (
        <Audio src={staticFile("music/ambient_lofi.wav")} volume={0.16} />
      ) : null}

      {/* Subtle pop SFX synced to actual sentence scene transitions */}
      {sentenceScenes.slice(1).map((sc, sIdx) => (
        <Sequence key={sIdx} from={Math.max(1, Math.floor(sc.startSec * fps))} durationInFrames={14}>
          <Audio src={staticFile("sfx/pop.wav")} volume={0.15} />
        </Sequence>
      ))}

      {/* 1. Drifting Kinetic Architectural Grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)`,
          backgroundSize: "72px 72px",
          backgroundPosition: `${frame * 0.55}px ${frame * 0.55}px`,
        }}
      />

      {/* 2. Breathing Radial Spotlight Glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% ${42 + Math.sin(frame * 0.04) * 3}%, ${theme.bgRadial} 0%, transparent 64%)`,
        }}
      />

      {/* 2B. Subtle Vignette & HUD Corner Brackets */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: "radial-gradient(circle at 50% 45%, transparent 55%, rgba(0,0,0,0.52) 100%)",
          zIndex: 5,
        }}
      />
      <div style={{ position: "absolute", top: 320, left: 95, width: 32, height: 32, borderTop: `2.5px solid ${theme.accent}66`, borderLeft: `2.5px solid ${theme.accent}66`, zIndex: 12 }} />
      <div style={{ position: "absolute", top: 320, right: 95, width: 32, height: 32, borderTop: `2.5px solid ${theme.accent}66`, borderRight: `2.5px solid ${theme.accent}66`, zIndex: 12 }} />
      <div style={{ position: "absolute", top: 960, left: 95, width: 32, height: 32, borderBottom: `2.5px solid ${theme.accent}66`, borderLeft: `2.5px solid ${theme.accent}66`, zIndex: 12 }} />
      <div style={{ position: "absolute", top: 960, right: 95, width: 32, height: 32, borderBottom: `2.5px solid ${theme.accent}66`, borderRight: `2.5px solid ${theme.accent}66`, zIndex: 12 }} />

      {/* 2C. Voice-Reactive Centered Wave Aura + Floating Telemetry Chips */}
      <div
        style={{
          position: "absolute",
          top: 635,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 10,
          height: 110,
          opacity: 0.22 + voiceAmp * 0.25,
          zIndex: 6,
          pointerEvents: "none",
        }}
      >
        {Array.from({ length: 24 }, (_, wi) => {
          const distCenter = 1 - Math.abs(wi - 11.5) / 12;
          const h = 14 + (voiceAmp * 0.65 + Math.abs(Math.sin(frame * 0.22 + wi * 0.5)) * 0.35) * 90 * distCenter;
          return (
            <div
              key={wi}
              style={{
                width: 6,
                height: h,
                borderRadius: 4,
                backgroundColor: theme.accent,
              }}
            />
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          top: 295 + Math.sin(frame * 0.05) * 8,
          left: 72,
          padding: "6px 14px",
          borderRadius: 10,
          background: "rgba(15, 23, 42, 0.72)",
          border: `1px solid ${theme.accent}44`,
          color: "#94A3B8",
          fontFamily: "'Consolas', monospace",
          fontSize: 13,
          fontWeight: 700,
          zIndex: 13,
        }}
      >
        ● SYNC: {Math.round(88 + Math.sin(frame * 0.1) * 11)}%
      </div>
      <div
        style={{
          position: "absolute",
          top: 970 + Math.cos(frame * 0.05) * 8,
          right: 72,
          padding: "6px 14px",
          borderRadius: 10,
          background: "rgba(15, 23, 42, 0.72)",
          border: `1px solid ${theme.accent}44`,
          color: theme.accent,
          fontFamily: "'Consolas', monospace",
          fontSize: 13,
          fontWeight: 700,
          zIndex: 13,
        }}
      >
        {theme.visual.toUpperCase()} // LIVE
      </div>

      {/* 3. Drifting Minimalist Particles */}
      {PARTICLES.map((p, i) => {
        const py = (((p.y - frame * p.speed * 0.15) % 100) + 100) % 100;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${p.x}%`,
              top: `${py}%`,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: theme.accent,
              opacity: 0.45,
              boxShadow: `0 0 8px ${theme.accent}`,
            }}
          />
        );
      })}

      {/* 4. Top Progress Bar */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 6, background: "rgba(255,255,255,0.06)", zIndex: 30 }}>
        <div
          style={{
            width: `${progressPct}%`,
            height: "100%",
            backgroundColor: theme.accent,
            boxShadow: `0 0 14px ${theme.accent}`,
          }}
        />
      </div>

      {/* 5. Top Bar: Scene Pill (Left) + Compact Visualizer (Right) */}
      <div
        style={{
          position: "absolute",
          top: 52,
          left: 48,
          right: 48,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          zIndex: 25,
        }}
      >
        <div
          style={{
            padding: "8px 20px",
            borderRadius: 999,
            border: "1.5px solid rgba(255,255,255,0.16)",
            background: "rgba(255,255,255,0.04)",
            color: "#CBD5E1",
            fontFamily: "'Consolas', 'Courier New', monospace",
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: 2,
          }}
        >
          {`0${sceneIdx + 1}/0${numScenes} • ${theme.tag}`}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, height: 36 }}>
          {bars.map((h, idx) => (
            <div
              key={idx}
              style={{
                width: 6,
                height: h,
                borderRadius: 4,
                backgroundColor: theme.accent,
                opacity: 0.85,
              }}
            />
          ))}
        </div>
      </div>

      {/* 5B. Kinetic Topic Header Pill */}
      <div
        style={{
          position: "absolute",
          top: 180,
          left: 48,
          right: 48,
          display: "flex",
          justifyContent: "center",
          zIndex: 24,
          opacity: heroOpacity,
          transform: `translateY(${interpolate(sceneEnter, [0, 1], [14, 0])}px)`,
        }}
      >
        <div
          style={{
            padding: "10px 26px",
            borderRadius: 999,
            border: `1.5px solid ${theme.accent}66`,
            background: "rgba(10, 15, 28, 0.72)",
            backdropFilter: "blur(12px)",
            color: "#F8FAFC",
            fontFamily: "'Inter', 'Segoe UI', sans-serif",
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 1.5,
            boxShadow: `0 0 24px ${theme.accent}22`,
          }}
        >
          ⚡ {shortTitle}
        </div>
      </div>

      {/* 6. Center Hero Motion Graphic (or Sleek Glowing Video Window for YouTube Clipper) */}
      <div
        style={{
          position: "absolute",
          top: 340,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: 640,
          transform: `translateY(${floatY}px) rotate(${floatRot}deg) scale(${heroScale})`,
          opacity: heroOpacity,
          zIndex: 15,
        }}
      >
        {showVideoWindow ? (
          <div
            style={{
              width: 960,
              height: 540,
              borderRadius: 24,
              border: `3px solid ${theme.accent}`,
              background: "#050A14",
              boxShadow: `0 0 45px ${theme.accent}44`,
              overflow: "hidden",
              position: "relative",
            }}
          >
            <OffthreadVideo
              src={resolvedSrc}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        ) : (
        <>
        {theme.visual === "device" && (
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              style={{
                position: "absolute",
                width: 520 + Math.sin(frame * 0.08) * 20,
                height: 520 + Math.sin(frame * 0.08) * 20,
                borderRadius: "50%",
                border: `1.5px solid ${theme.accent}44`,
              }}
            />
            <div
              style={{
                position: "absolute",
                width: 400 + Math.cos(frame * 0.08) * 16,
                height: 400 + Math.cos(frame * 0.08) * 16,
                borderRadius: "50%",
                border: `1px dashed ${theme.accent}33`,
                transform: `rotate(${frame * 0.5}deg)`,
              }}
            />
            {/* Orbiting Tech Badges */}
            <div
              style={{
                position: "absolute",
                transform: `translate(${Math.cos(frame * 0.045) * 220}px, ${Math.sin(frame * 0.045) * 140}px)`,
                padding: "10px 16px",
                borderRadius: 14,
                background: "#0B1220",
                border: `2px solid ${theme.accent}`,
                color: theme.accent,
                fontFamily: "'Consolas', monospace",
                fontSize: 22,
                fontWeight: 900,
                boxShadow: `0 0 20px ${theme.accent}44`,
              }}
            >
              {"{ }"}
            </div>
            <div
              style={{
                position: "absolute",
                transform: `translate(${Math.cos(frame * 0.045 + Math.PI) * 220}px, ${Math.sin(frame * 0.045 + Math.PI) * 140}px)`,
                padding: "10px 16px",
                borderRadius: 14,
                background: "#0B1220",
                border: `2px solid #A78BFA`,
                color: "#A78BFA",
                fontFamily: "'Consolas', monospace",
                fontSize: 22,
                fontWeight: 900,
                boxShadow: "0 0 20px rgba(167, 139, 250, 0.4)",
              }}
            >
              ⚡ AI
            </div>
            <div
              style={{
                width: 310,
                height: 480,
                borderRadius: 36,
                border: `4px solid ${theme.accent}`,
                background: "#070C16",
                boxShadow: `0 0 55px ${theme.accent}44`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 22,
                padding: 24,
              }}
            >
              <div
                style={{
                  width: 120,
                  height: 100,
                  borderRadius: 20,
                  border: `3px solid ${theme.accent}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "'Consolas', monospace",
                  fontSize: 44,
                  fontWeight: 800,
                  color: theme.accent,
                  boxShadow: `0 0 20px ${theme.accent}33`,
                }}
              >
                &gt;_
              </div>
              {/* Real Typewriter Code Lines */}
              <div
                style={{
                  width: "100%",
                  background: "rgba(2, 6, 23, 0.85)",
                  borderRadius: 12,
                  padding: "12px 14px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  fontFamily: "'Consolas', monospace",
                  fontSize: 15,
                  lineHeight: 1.55,
                  color: "#E2E8F0",
                  textAlign: "left",
                }}
              >
                {(() => {
                  const l1 = `$ ${shortTitle.toLowerCase().slice(0, 14)}`;
                  const l2 = `> ${activeSent.bullets[0] || "INIT"}`;
                  const l3 = `✓ ${activeSent.bullets[1] || "DONE"}`;
                  const c1 = Math.min(l1.length, Math.floor(localFrame * 0.8));
                  const c2 = Math.min(l2.length, Math.max(0, Math.floor((localFrame - 18) * 0.8)));
                  const c3 = Math.min(l3.length, Math.max(0, Math.floor((localFrame - 36) * 0.8)));
                  const blink = frame % 18 < 9 ? "_" : " ";
                  return (
                    <>
                      <div style={{ color: theme.accent }}>{l1.slice(0, c1)}{c1 < l1.length ? blink : ""}</div>
                      <div style={{ color: "#94A3B8" }}>{l2.slice(0, c2)}{c1 >= l1.length && c2 < l2.length ? blink : ""}</div>
                      <div style={{ color: "#34D399" }}>{l3.slice(0, c3)}{c2 >= l2.length ? blink : ""}</div>
                    </>
                  );
                })()}
              </div>
              <div
                style={{
                  padding: "6px 18px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.08)",
                  color: "#E2E8F0",
                  fontFamily: "'Consolas', monospace",
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 1.5,
                }}
              >
                {shortTitle}
              </div>
            </div>
          </div>
        )}

        {theme.visual === "window" && (
          <div
            style={{
              width: 680,
              height: 400,
              borderRadius: 22,
              border: `3px solid ${theme.accent}`,
              background: "#091311",
              boxShadow: `0 0 50px ${theme.accent}30`,
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div
              style={{
                height: 52,
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                display: "flex",
                alignItems: "center",
                padding: "0 20px",
                gap: 10,
              }}
            >
              <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#EF4444" }} />
              <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#FBBF24" }} />
              <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#22C55E" }} />
              <span style={{ marginLeft: "auto", marginRight: "auto", fontFamily: "'Consolas', monospace", color: "#94A3B8", fontSize: 18 }}>
                processing...
              </span>
            </div>
            <div style={{ padding: "44px 48px", display: "flex", flexDirection: "column", gap: 22 }}>
              {["#38BDF8", "#34D399", "#FBBF24", "#A78BFA", "#F472B6"].map((c, idx) => {
                const wPct = 55 + Math.sin(frame * 0.09 + idx * 1.1) * 32;
                return (
                  <div
                    key={idx}
                    style={{
                      height: 22,
                      width: `${wPct}%`,
                      borderRadius: 11,
                      backgroundColor: c,
                      boxShadow: `0 0 14px ${c}66`,
                    }}
                  />
                );
              })}
            </div>
            {/* Smooth Oscillating Vertical Scanner Beam */}
            <div
              style={{
                position: "absolute",
                top: 64,
                bottom: 20,
                left: `${50 + Math.sin(frame * 0.06) * 36}%`,
                width: 4,
                backgroundColor: theme.accent,
                boxShadow: `0 0 18px ${theme.accent}`,
              }}
            />
          </div>
        )}

        {theme.visual === "keycap" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 42 }}>
            <div
              style={{
                padding: "28px 64px",
                borderRadius: 22,
                backgroundColor: theme.accent,
                color: "#0A0A0A",
                fontFamily: "'Inter', 'Segoe UI', sans-serif",
                fontSize: 42,
                fontWeight: 900,
                letterSpacing: 2,
                boxShadow: `0 ${Math.sin(frame * 0.18) > 0 ? 6 : 14}px 0 #92400E, 0 20px 45px ${theme.accent}44`,
                transform: `translateY(${Math.sin(frame * 0.18) > 0 ? 6 : 0}px)`,
              }}
            >
              ENTER ↵
            </div>
            <div style={{ width: 560 }}>
              <div style={{ height: 28, borderRadius: 14, border: `2.5px solid ${theme.accent}`, padding: 4 }}>
                <div
                  style={{
                    height: "100%",
                    width: `${Math.min(99, 20 + localFrame * 1.6)}%`,
                    borderRadius: 10,
                    backgroundColor: "#34D399",
                  }}
                />
              </div>
              <div style={{ textAlign: "center", marginTop: 14, fontFamily: "'Consolas', monospace", color: "#CBD5E1", fontSize: 19, letterSpacing: 2 }}>
                OPTIMIZING MOTION... {Math.min(99, Math.floor(20 + localFrame * 1.6))}%
              </div>
            </div>
          </div>
        )}

        {theme.visual === "gears" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
            <div
              style={{
                padding: "8px 24px",
                borderRadius: 999,
                border: `1.5px solid ${theme.accent}66`,
                color: theme.accent,
                fontFamily: "'Consolas', monospace",
                fontSize: 18,
                letterSpacing: 2,
              }}
            >
              AUTO-SYNC ENGINE
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <svg width="200" height="200" viewBox="0 0 100 100" style={{ transform: `rotate(${frame * 2}deg)` }}>
                <circle cx="50" cy="50" r="30" fill="none" stroke="#38BDF8" strokeWidth="14" strokeDasharray="16 8" />
                <circle cx="50" cy="50" r="14" fill="#0A0716" stroke="#38BDF8" strokeWidth="4" />
              </svg>
              <svg width="150" height="150" viewBox="0 0 100 100" style={{ transform: `rotate(${-frame * 2.6}deg)`, marginTop: 40 }}>
                <circle cx="50" cy="50" r="28" fill="none" stroke="#A78BFA" strokeWidth="14" strokeDasharray="14 8" />
                <circle cx="50" cy="50" r="12" fill="#0A0716" stroke="#A78BFA" strokeWidth="4" />
              </svg>
            </div>
          </div>
        )}

        {theme.visual === "metric" && (
          <div
            style={{
              width: 560,
              padding: "36px 40px",
              borderRadius: 28,
              border: `3.5px solid ${theme.accent}`,
              background: "#070D19",
              boxShadow: `0 0 55px ${theme.accent}44`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div style={{ fontFamily: "'Consolas', monospace", fontSize: 18, color: "#94A3B8", letterSpacing: 2 }}>
              PERFORMANCE BOOST
            </div>
            <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 96, fontWeight: 900, color: theme.accent, lineHeight: 1 }}>
              {Math.min(10, Math.max(1, Math.floor(1 + localFrame * 0.25)))}X
            </div>
            <div style={{ width: "100%", height: 18, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min(98, 22 + localFrame * 2.2)}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${theme.accent}, #34D399)`,
                  boxShadow: `0 0 18px ${theme.accent}`,
                }}
              />
            </div>
          </div>
        )}

        {theme.visual === "checklist" && (
          <div style={{ position: "relative", width: 620, height: 390, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="620" height="390" viewBox="0 0 620 390" style={{ overflow: "visible" }}>
              {/* Vertical Energy Spine + Traveling Pulse */}
              <line x1="90" y1="65" x2="90" y2="325" stroke={theme.accent} strokeWidth="4" opacity="0.35" />
              <circle
                cx="90"
                cy={65 + ((frame * 4.5) % 260)}
                r="7"
                fill="#FFFFFF"
                opacity="0.95"
              />
              {activeSent.bullets.map((label, ci) => {
                const ny = 65 + ci * 130;
                const active = localFrame > ci * 10;
                const pulse = active ? 1 + Math.sin(frame * 0.14 + ci) * 0.06 : 0.9;
                return (
                  <g key={ci}>
                    {/* Step Node */}
                    <g transform={`translate(90, ${ny}) scale(${pulse})`}>
                      <circle cx="0" cy="0" r="38" fill={theme.accent} opacity={active ? 0.18 : 0.05} />
                      <circle cx="0" cy="0" r="28" fill="#071018" stroke={active ? theme.accent : "#475569"} strokeWidth="3.5" />
                      <text x="0" y="6" textAnchor="middle" fill={active ? theme.accent : "#64748B"} fontSize="18" fontWeight="900" fontFamily="monospace">
                        0{ci + 1}
                      </text>
                    </g>
                    {/* Connector Beam */}
                    <line x1="120" y1={ny} x2="165" y2={ny} stroke={active ? theme.accent : "#334155"} strokeWidth="3" strokeDasharray="6 4" />
                    {/* Glass Pill Card */}
                    <rect
                      x="165"
                      y={ny - 34}
                      width="420"
                      height="68"
                      rx="18"
                      fill={active ? "rgba(15, 23, 42, 0.88)" : "rgba(15, 23, 42, 0.45)"}
                      stroke={active ? theme.accent : "rgba(255,255,255,0.12)"}
                      strokeWidth="2.5"
                    />
                    <text x="195" y={ny + 7} fill="#F8FAFC" fontSize="21" fontWeight="800" fontFamily="monospace">
                      {label}
                    </text>
                    <text x="550" y={ny + 8} textAnchor="middle" fill={active ? "#34D399" : "#64748B"} fontSize="22" fontWeight="900">
                      {active ? "✓" : "•••"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {theme.visual === "neural" && (
          <div style={{ position: "relative", width: 620, height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="620" height="420" viewBox="0 0 620 420" style={{ overflow: "visible" }}>
              {[
                [100, 120, 310, 80], [100, 120, 310, 210], [100, 300, 310, 210], [100, 300, 310, 340],
                [310, 80, 520, 150], [310, 210, 520, 150], [310, 210, 520, 270], [310, 340, 520, 270],
              ].map(([x1, y1, x2, y2], ei) => {
                const t = ((frame * 0.025 + ei * 0.18) % 1);
                const px = x1 + (x2 - x1) * t;
                const py = y1 + (y2 - y1) * t;
                return (
                  <g key={ei}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={theme.accent} strokeWidth="2.5" opacity="0.35" />
                    <circle cx={px} cy={py} r="6" fill="#FFFFFF" opacity="0.9" />
                  </g>
                );
              })}
              {[
                { x: 100, y: 120, r: 24, lbl: "IN" },
                { x: 100, y: 300, r: 24, lbl: "CTX" },
                { x: 310, y: 80, r: 28, lbl: "AI" },
                { x: 310, y: 210, r: 36, lbl: "CORE" },
                { x: 310, y: 340, r: 28, lbl: "NET" },
                { x: 520, y: 150, r: 26, lbl: "OUT" },
                { x: 520, y: 270, r: 26, lbl: "ACT" },
              ].map((nd, ni) => {
                const pulse = 1 + Math.sin(frame * 0.12 + ni) * 0.08;
                return (
                  <g key={ni} transform={`translate(${nd.x}, ${nd.y}) scale(${pulse})`}>
                    <circle cx="0" cy="0" r={nd.r + 10} fill={theme.accent} opacity="0.14" />
                    <circle cx="0" cy="0" r={nd.r} fill="#070D19" stroke={theme.accent} strokeWidth="3.5" />
                    <text x="0" y="6" textAnchor="middle" fill="#F8FAFC" fontSize="14" fontWeight="900" fontFamily="monospace">{nd.lbl}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {theme.visual === "chart" && (
          <div
            style={{
              width: 600,
              padding: "28px 34px",
              borderRadius: 26,
              border: `3px solid ${theme.accent}`,
              background: "#070D19",
              boxShadow: `0 0 55px ${theme.accent}33`,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: "'Consolas', monospace", fontSize: 16, color: "#94A3B8" }}>LIVE GROWTH METRIC</span>
              <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 34, fontWeight: 900, color: "#34D399" }}>
                +{Math.min(999, Math.floor(40 + localFrame * 14))}%
              </span>
            </div>
            <svg width="530" height="220" viewBox="0 0 530 220">
              <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme.accent} stopOpacity="0.45" />
                  <stop offset="100%" stopColor={theme.accent} stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {[50, 110, 170].map((gy) => (
                <line key={gy} x1="0" y1={gy} x2="530" y2={gy} stroke="rgba(255,255,255,0.08)" strokeDasharray="6 6" />
              ))}
              <path
                d="M 10,190 Q 120,175 190,130 T 360,80 T 520,24 L 520,210 L 10,210 Z"
                fill="url(#chartGrad)"
                opacity={interpolate(localFrame, [0, 24], [0, 1], { extrapolateRight: "clamp" })}
              />
              <path
                d="M 10,190 Q 120,175 190,130 T 360,80 T 520,24"
                fill="none"
                stroke={theme.accent}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="650"
                strokeDashoffset={interpolate(localFrame, [0, 32], [650, 0], { extrapolateRight: "clamp" })}
              />
              <circle cx="520" cy="24" r={8 + Math.sin(frame * 0.25) * 3} fill="#FFFFFF" stroke={theme.accent} strokeWidth="4" opacity={localFrame > 28 ? 1 : 0} />
            </svg>
          </div>
        )}

        {theme.visual === "layers" && (
          <div style={{ position: "relative", width: 620, height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="620" height="420" viewBox="0 0 620 420" style={{ overflow: "visible" }}>
              {/* Concentric Rotating Tech Rings */}
              <circle cx="310" cy="210" r="175" fill="none" stroke={theme.accent} strokeWidth="2" strokeDasharray="14 10" opacity="0.35" transform={`rotate(${frame * 0.9}, 310, 210)`} />
              <circle cx="310" cy="210" r="125" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="8 12" opacity="0.25" transform={`rotate(${-frame * 1.3}, 310, 210)`} />
              {/* 4 Orbiting Satellite Nodes + Pulse Beams */}
              {[0, 1, 2, 3].map((si) => {
                const ang = (si * Math.PI) / 2 + frame * 0.025;
                const sx = 310 + Math.cos(ang) * 165;
                const sy = 210 + Math.sin(ang) * 125;
                const pt = (frame * 0.03 + si * 0.25) % 1;
                const px = 310 + (sx - 310) * pt;
                const py = 210 + (sy - 210) * pt;
                const lbl = (activeSent.bullets[si % activeSent.bullets.length] || `MOD ${si + 1}`).slice(0, 8);
                return (
                  <g key={si}>
                    <line x1="310" y1="210" x2={sx} y2={sy} stroke={theme.accent} strokeWidth="2.5" opacity="0.4" />
                    <circle cx={px} cy={py} r="5" fill="#FFFFFF" />
                    <circle cx={sx} cy={sy} r="32" fill="#070D19" stroke={theme.accent} strokeWidth="3" />
                    <text x={sx} y={sy + 5} textAnchor="middle" fill="#F8FAFC" fontSize="12" fontWeight="900" fontFamily="monospace">{lbl}</text>
                  </g>
                );
              })}
              {/* Central Pulsing Core */}
              <g transform={`translate(310, 210) scale(${1 + Math.sin(frame * 0.14) * 0.07})`}>
                <circle cx="0" cy="0" r="58" fill={theme.accent} opacity="0.18" />
                <circle cx="0" cy="0" r="44" fill="#070D19" stroke={theme.accent} strokeWidth="4" />
                <text x="0" y="7" textAnchor="middle" fill={theme.accent} fontSize="18" fontWeight="900" fontFamily="monospace">{theme.tag}</text>
              </g>
            </svg>
          </div>
        )}

        {theme.visual === "cta" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
            <div
              style={{
                width: 340,
                height: 190,
                borderRadius: 28,
                border: `4px solid ${theme.accent}`,
                background: "#1A0B1C",
                boxShadow: `0 0 45px ${theme.accent}44`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 22,
              }}
            >
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#F472B6" }} />
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#FBBF24" }} />
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#F472B6" }} />
            </div>
            <div
              style={{
                fontSize: 44,
                color: "#FBBF24",
                transform: `translateY(${Math.sin(frame * 0.2) * 10}px)`,
                lineHeight: 0.7,
                textAlign: "center",
              }}
            >
              ⌄<br />⌄<br />⌄
            </div>
          </div>
        )}
        </>
        )}
        {/* After Effects Light Sweep Overlay */}
        {localFrame < 22 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              overflow: "hidden",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 140,
                height: "100%",
                background: "linear-gradient(105deg, transparent, rgba(255,255,255,0.16), transparent)",
                transform: `translateX(${lightSweepX}%) skewX(-20deg)`,
              }}
            />
          </div>
        )}
      </div>

      {/* 6B. Kinetic Keyword Callout Synced to Speech */}
      {kineticKeyword && (
        <div
          style={{
            position: "absolute",
            top: 1055,
            left: 48,
            right: 48,
            display: "flex",
            justifyContent: "center",
            zIndex: 24,
            opacity: heroOpacity,
          }}
        >
          <div
            style={{
              padding: "8px 24px",
              borderRadius: 12,
              background: `${theme.accent}22`,
              border: `1.5px solid ${theme.accent}88`,
              color: theme.accent,
              fontFamily: "'Consolas', monospace",
              fontSize: 22,
              fontWeight: 900,
              letterSpacing: 3,
              boxShadow: `0 0 22px ${theme.accent}33`,
            }}
          >
            ◆ {kineticKeyword} ◆
          </div>
        </div>
      )}

      {/* 7. Editorial Clean Subtitles with Highlight Pill */}
      {activeChunk && (
        <div
          style={{
            position: "absolute",
            top: 1260,
            left: 56,
            right: 56,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "12px 6px",
            zIndex: 30,
          }}
        >
          {activeChunk.map((w, idx) => {
            const isHighlighted = idx === activeWordIdx;
            return (
              <span
                key={idx}
                style={{
                  fontFamily: "'Inter', 'Poppins', 'Segoe UI', sans-serif",
                  fontSize: 46,
                  fontWeight: 800,
                  lineHeight: 1.25,
                  padding: "6px 14px",
                  borderRadius: 14,
                  backgroundColor: isHighlighted ? theme.accent : "transparent",
                  color: isHighlighted ? "#050A14" : "#F8FAFC",
                  boxShadow: isHighlighted ? `0 0 22px ${theme.accent}66` : "none",
                  transform: isHighlighted ? "scale(1.06)" : "scale(1)",
                  display: "inline-block",
                }}
              >
                {w.text.charAt(0) + w.text.slice(1).toLowerCase()}
              </span>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
