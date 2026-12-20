import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { PodtoonCharacter, PodtoonCharId, PodtoonPose, PodtoonReaction } from "./PodtoonCharacter";
import type { StudioMood, StudioProp } from "./StudioCharacter";

export type PodtoonStudioTheme = "warm" | "dark" | "neon" | "futuristic";

const STUDIO_THEMES: Record<
  PodtoonStudioTheme,
  {
    bg: string;
    wallGrad: string;
    curtain: string;
    curtainFold: string;
    plaque: string;
    plaqueStroke: string;
    deskTop: string;
    deskFront: string;
    spotColor: string;
    accent: string;
  }
> = {
  warm: {
    bg: "#D8C2C6",
    wallGrad: "linear-gradient(180deg, #C7B0B5 0%, #E2CFD2 55%, #C8B1B5 100%)",
    curtain: "#8C6D53",
    curtainFold: "#735740",
    plaque: "#6D4C41",
    plaqueStroke: "#4E342E",
    deskTop: "#6D4C41",
    deskFront: "#3E2723",
    spotColor: "#FEF3C7",
    accent: "#F59E0B",
  },
  dark: {
    bg: "#0F172A",
    wallGrad: "linear-gradient(180deg, #090D16 0%, #1E293B 55%, #0F172A 100%)",
    curtain: "#1C1917",
    curtainFold: "#0C0A09",
    plaque: "#451A03",
    plaqueStroke: "#78350F",
    deskTop: "#451A03",
    deskFront: "#1C1008",
    spotColor: "#F59E0B",
    accent: "#F59E0B",
  },
  neon: {
    bg: "#1E1B4B",
    wallGrad: "linear-gradient(180deg, #0F0720 0%, #2E1065 55%, #1E1B4B 100%)",
    curtain: "#1E1B4B",
    curtainFold: "#312E81",
    plaque: "#0F172A",
    plaqueStroke: "#00DFD8",
    deskTop: "#1E293B",
    deskFront: "#0F172A",
    spotColor: "#00DFD8",
    accent: "#00DFD8",
  },
  futuristic: {
    bg: "#070B16",
    wallGrad: "radial-gradient(circle at 50% 34%, rgba(251, 191, 36, 0.16) 0%, rgba(15, 23, 42, 0.92) 48%, #070B16 100%)",
    curtain: "#0B1120",
    curtainFold: "#1E293B",
    plaque: "#0F172A",
    plaqueStroke: "#38BDF8",
    deskTop: "#1E293B",
    deskFront: "#090D16",
    spotColor: "#FDBA74",
    accent: "#38BDF8",
  },
};

export interface PodtoonStudioProps {
  title: string;
  leftChar: PodtoonCharId;
  rightChar: PodtoonCharId | null;
  isLeftSpeaking: boolean;
  speakerMood: StudioMood;
  leftPose: PodtoonPose;
  prevLeftPose: PodtoonPose;
  leftPoseBlend: number;
  rightPose: PodtoonPose;
  prevRightPose: PodtoonPose;
  rightPoseBlend: number;
  isSpeakingNow: boolean;
  audioLevel?: number;
  activeWord?: string;
  wordProgress?: number;
  listenerReaction?: PodtoonReaction;
  speakerLookDir?: "center" | "left" | "right";
  bothLookCenter?: boolean;
  leftProp: StudioProp;
  rightProp: StudioProp;
  cameraMode: "medium" | "closeup" | "dramatic_zoom";
  studioTheme?: PodtoonStudioTheme;
  cleanMode?: boolean;
  isIntense?: boolean;
  channelName?: string;
  focusPanX: number;
  camScale: number;
  camY?: number;
  handheldX?: number;
  handheldY?: number;
  emphasisFrame?: number;
  spotlightAmount?: number;
  shakeX: number;
  shakeY: number;
}

const StudioChair: React.FC<{ x: number; y: number; scale?: number }> = ({ x, y, scale = 1 }) => (
  <svg
    width={280 * scale}
    height={420 * scale}
    viewBox="0 0 280 420"
    style={{ position: "absolute", left: x, top: y, transform: "translateX(-50%)", zIndex: 11 }}
  >
    <ellipse cx="140" cy="392" rx="115" ry="18" fill="rgba(2, 6, 23, 0.48)" />
    <path
      d="M 32,70 Q 32,20 140,20 Q 248,20 248,70 L 258,390 L 22,390 Z"
      fill="#736360"
      stroke="#3B312F"
      strokeWidth="6"
    />
    <path d="M 48,78 Q 48,36 140,36 Q 232,36 232,78 L 238,380 L 42,380 Z" fill="#82716E" opacity="0.55" />
  </svg>
);

const ShureMicForeground: React.FC<{ side: "left" | "right"; isLandscape: boolean; isSplitScreen?: boolean }> = ({
  side,
  isLandscape,
  isSplitScreen = false,
}) => {
  const isLeft = side === "left";
  const w = isLandscape ? 1920 : 1080;
  const h = isLandscape ? 1080 : 1920;
  const splitPull = isSplitScreen ? 52 : 0;

  // Coordinates tailored per aspect ratio so mics frame the edges without covering faces/arms
  const ax1 = isLeft ? -20 : w + 20;
  const ay1 = isLandscape ? 600 : 980;
  const ax2 = isLeft ? (isLandscape ? 320 : 225) - splitPull : (isLandscape ? w - 320 : w - 225) + splitPull;
  const ay2 = isLandscape ? 700 : 1135;
  const micX = isLeft ? (isLandscape ? 375 : 265) - splitPull : (isLandscape ? w - 375 : w - 265) + splitPull;
  const micY = isLandscape ? 775 : 1215;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 22 }}
    >
      <g>
        <line x1={ax1} y1={ay1} x2={ax2} y2={ay2} stroke="#1E293B" strokeWidth="18" strokeLinecap="round" />
        <line x1={ax1} y1={ay1} x2={ax2} y2={ay2} stroke="#475569" strokeWidth="5" strokeLinecap="round" />
        <line x1={ax1} y1={ay1 + 50} x2={ax2} y2={ay2 + 15} stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
        <circle cx={ax2} cy={ay2 + 7} r="18" fill="#0F172A" stroke="#475569" strokeWidth="4" />
        <g transform={`translate(${micX}, ${micY}) rotate(${isLeft ? -32 : 32})`}>
          <rect x="-12" y="-70" width="24" height="40" fill="#1E293B" rx="4" />
          <rect x="-34" y="-34" width="68" height="105" rx="18" fill="#0F172A" stroke="#020617" strokeWidth="4" />
          <rect x="-34" y="25" width="68" height="58" rx="22" fill="#1E293B" stroke="#020617" strokeWidth="4" />
        </g>
      </g>
    </svg>
  );
};

const PodcastDeskForeground: React.FC<{
  isLandscape: boolean;
  frame: number;
  audioLevel: number;
  isSpeakingNow: boolean;
  deskTop: string;
  deskFront: string;
}> = ({ isLandscape, frame, audioLevel, isSpeakingNow, deskTop, deskFront }) => {
  const w = isLandscape ? 1920 : 1080;
  const h = isLandscape ? 1080 : 1920;
  const deskY = isLandscape ? 830 : 1390;
  const barCount = isLandscape ? 24 : 16;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 20 }}
    >
      {/* Desk Shadow */}
      <rect x="0" y={deskY - 12} width={w} height="22" fill="rgba(0,0,0,0.28)" />

      {/* Warm Wooden Tabletop */}
      <rect x="0" y={deskY} width={w} height="48" fill={deskTop} stroke="#1E1B18" strokeWidth="4" />
      <rect x="0" y={deskY + 6} width={w} height="10" fill="#FFFFFF" opacity="0.16" />

      {/* Desk Front Panel */}
      <rect x="0" y={deskY + 48} width={w} height={h - (deskY + 48)} fill={deskFront} />
      <rect x="0" y={deskY + 48} width={w} height="14" fill="#000000" opacity="0.28" />

      {/* Left Coffee Mug on Desk (Safe from character chest) */}
      <g transform={`translate(${isLandscape ? 210 : 120}, ${deskY - 52})`}>
        <ellipse cx="22" cy="51" rx="24" ry="5" fill="rgba(2,6,23,0.45)" />
        <path d="M 38,14 C 52,14 52,38 38,38" fill="none" stroke="#E2E8F0" strokeWidth="6" strokeLinecap="round" />
        <rect x="0" y="0" width="40" height="50" rx="6" fill="#F8FAFC" stroke="#1E293B" strokeWidth="3.5" />
        <rect x="4" y="14" width="32" height="10" fill="#B91C1C" opacity="0.85" />
        {/* Gentle Steam */}
        <path
          d={`M 14,-6 Q ${10 + Math.sin(frame * 0.12) * 4},-18 16,-30`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d={`M 26,-8 Q ${30 - Math.sin(frame * 0.12) * 4},-20 24,-32`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.4"
        />
      </g>

      {/* Right Coffee Mug / Tumbler on Desk */}
      <g transform={`translate(${isLandscape ? w - 260 : w - 170}, ${deskY - 56})`}>
        <ellipse cx="18" cy="56" rx="22" ry="5" fill="rgba(2,6,23,0.45)" />
        <rect x="0" y="6" width="36" height="50" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="3.5" />
        <rect x="-2" y="0" width="40" height="10" rx="4" fill="#475569" stroke="#1E293B" strokeWidth="2.5" />
        <rect x="6" y="22" width="24" height="14" rx="3" fill="#F59E0B" opacity="0.85" />
      </g>

      {/* Host Laptop / Show Notes */}
      <g transform={`translate(${w / 2 - 90}, ${deskY - 46})`}>
        <ellipse cx="90" cy="48" rx="98" ry="6" fill="rgba(2,6,23,0.52)" />
        <polygon points="10,42 170,42 185,48 -5,48" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
        <rect x="14" y="0" width="152" height="44" rx="5" fill="#334155" stroke="#0F172A" strokeWidth="3.5" />
        <circle cx="90" cy="22" r="5" fill="#38BDF8" opacity="0.85" />
      </g>

      {/* Audio-Reactive Equalizer / Waveform Console */}
      <g transform={`translate(${w / 2 - (barCount * 14) / 2}, ${deskY + 14})`}>
        <rect x="-14" y="-6" width={barCount * 14 + 28} height="28" rx="14" fill="#0F172A" opacity="0.88" stroke="#475569" strokeWidth="2" />
        {Array.from({ length: barCount }).map((_, i) => {
          const wave = isSpeakingNow
            ? 0.25 + Math.abs(Math.sin(frame * 0.35 + i * 0.65)) * (0.35 + audioLevel * 0.65)
            : 0.14;
          const bh = Math.max(4, Math.min(18, wave * 18));
          const by = 8 - bh / 2;
          return (
            <rect
              key={i}
              x={i * 14 + 3}
              y={by}
              width="7"
              height={bh}
              rx="3.5"
              fill={i % 3 === 0 ? "#F59E0B" : "#38BDF8"}
            />
          );
        })}
      </g>
    </svg>
  );
};

const BOKEH_MOTES = [
  { x: 0.14, y: 0.24, r: 5, speed: 0.03 },
  { x: 0.28, y: 0.42, r: 4, speed: 0.04 },
  { x: 0.45, y: 0.18, r: 6, speed: 0.025 },
  { x: 0.66, y: 0.33, r: 4.5, speed: 0.035 },
  { x: 0.82, y: 0.26, r: 5.5, speed: 0.028 },
  { x: 0.74, y: 0.52, r: 3.5, speed: 0.045 },
];

const getCharAuraRgb = (charId?: string): string => {
  switch (charId) {
    case "dimas":
    case "dito":
      return "16,185,129";
    case "kael":
      return "245,158,11";
    case "sari":
      return "20,184,166";
    case "raka":
    default:
      return "56,189,248";
  }
};

export const PodtoonStudio: React.FC<PodtoonStudioProps> = ({
  leftChar,
  rightChar,
  isLeftSpeaking,
  speakerMood,
  leftPose,
  prevLeftPose,
  leftPoseBlend,
  rightPose,
  prevRightPose,
  rightPoseBlend,
  isSpeakingNow,
  audioLevel = 0,
  activeWord = "",
  wordProgress = 0,
  listenerReaction = "none",
  speakerLookDir = "right",
  bothLookCenter = false,
  leftProp,
  rightProp,
  cameraMode,
  studioTheme = "warm",
  cleanMode = false,
  isIntense = false,
  channelName = "PODKABAR",
  focusPanX,
  camScale = 1.0,
  camY = 0,
  handheldX = 0,
  handheldY = 0,
  emphasisFrame = 0,
  spotlightAmount = 0,
  shakeX,
  shakeY,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const frame = rawFrame * (30 / fps);
  const isLandscape = width > height;
  const isFuturistic = studioTheme === "futuristic";
  const theme = STUDIO_THEMES[studioTheme] || STUDIO_THEMES.warm;
  // Shallow Depth of Field: softly blur background wall & LED strips during close-up speaker shots
  const bgBlur = interpolate(camScale, [1.06, 1.38], [0, 1.55], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // Spotlight Dimming when Hero Bento Widget is active (brightness 1 -> 0.45, blur 0 -> 5px)
  const spotBright = interpolate(spotlightAmount, [0, 1], [1, 0.45], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const spotBlur = interpolate(spotlightAmount, [0, 1], [0, 5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const continuousStage = isFuturistic || cleanMode;
  const isSplitScreen = !continuousStage && isIntense && Boolean(rightChar) && cameraMode !== "closeup";
  const isSingleShot = !rightChar || (!continuousStage && !isSplitScreen && (cameraMode === "closeup" || cameraMode === "dramatic_zoom"));
  const activeChar = isLeftSpeaking ? leftChar : rightChar || leftChar;
  const activeMood = speakerMood;
  const activePose = isLeftSpeaking ? leftPose : rightPose;
  const activePrevPose = isLeftSpeaking ? prevLeftPose : prevRightPose;
  const activePoseBlend = isLeftSpeaking ? leftPoseBlend : rightPoseBlend;
  const activeProp = isLeftSpeaking ? leftProp : rightProp;
  const displayChannel = (channelName || "PODKABAR").trim().toUpperCase().slice(0, 18) || "PODKABAR";
  const farParallax = -focusPanX * 0.35;
  const neonPulse = 0.82 + Math.sin(frame * 0.12) * 0.18;

  const w = isLandscape ? 1920 : 1080;
  const h = isLandscape ? 1080 : 1920;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bg,
        overflow: "hidden",
        filter:
          spotlightAmount > 0.01
            ? `brightness(${spotBright.toFixed(3)}) blur(${spotBlur.toFixed(2)}px)`
            : undefined,
      }}
    >
      {/* Studio Wall */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: theme.wallGrad,
        }}
      />

      {/* Far Wall Layer: Drapes, ON AIR Neon, PODCAST RAKA Wood Plaque, Posters & Depth-of-Field */}
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateX(${farParallax}px) scale(1.24)`,
          filter: isSingleShot
            ? "blur(1.4px)"
            : bgBlur > 0.1
            ? `blur(${bgBlur.toFixed(2)}px)`
            : "none",
        }}
      >
        {/* Overhead Warm Cinematic Spotlight + Blue/Purple Futuristic LED Accents */}
        <defs>
          <radialGradient id="studioSpot" cx="50%" cy="28%" r="68%">
            <stop offset="0%" stopColor={theme.spotColor} stopOpacity={isFuturistic ? "0.34" : "0.42"} />
            <stop offset="100%" stopColor={theme.spotColor} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ledBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="ledPurple" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C084FC" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="spotBeam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isFuturistic ? "#38BDF8" : "#FDE68A"} stopOpacity="0.22" />
            <stop offset="100%" stopColor={isFuturistic ? "#38BDF8" : "#FDE68A"} stopOpacity="0" />
          </linearGradient>
          <filter id="neonGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width={w} height={h} fill="url(#studioSpot)" />

        {/* Full-Width Vertical Acoustic Wood/Slate Wall Slats so Center Wall Never Looks Bare */}
        {Array.from({ length: isLandscape ? 32 : 20 }).map((_, si) => {
          const step = w / (isLandscape ? 32 : 20);
          return (
            <rect
              key={`center-slat-${si}`}
              x={si * step + 6}
              y={0}
              width={step - 12}
              height={h}
              rx="4"
              fill={isFuturistic ? "rgba(148, 163, 184, 0.045)" : "rgba(15, 23, 42, 0.09)"}
            />
          );
        })}

        {/* Studio Track Ceiling Lights & Soft Cones */}
        <g opacity="0.9">
          <rect x={w / 2 - (isLandscape ? 340 : 250)} y={isLandscape ? 32 : 475} width={isLandscape ? 680 : 500} height="8" rx="4" fill="#1E293B" />
          {(isLandscape ? [-240, 0, 240] : [-175, 0, 175]).map((lx, li) => (
            <g key={`lamp-${li}`} transform={`translate(${w / 2 + lx}, ${isLandscape ? 38 : 480})`}>
              <polygon points="-28,12 28,12 115,380 -115,380" fill="url(#spotBeam)" />
              <rect x="-12" y="0" width="24" height="14" rx="4" fill="#334155" stroke="#475569" strokeWidth="2" />
              <ellipse cx="0" cy="14" rx="10" ry="3.5" fill={li === 1 ? "#FDE68A" : theme.accent} />
            </g>
          ))}
        </g>

        {isFuturistic ? (
          <>
            {/* Modern Futuristic Acoustic Slat Panels + Blue & Purple LED Light Strips */}
            <rect x="0" y="0" width={isLandscape ? 270 : 180} height={h} fill="#090F1E" />
            <rect x={w - (isLandscape ? 270 : 180)} y="0" width={isLandscape ? 270 : 180} height={h} fill="#0F0A1E" />
            {(isLandscape ? [40, 88, 136, 184, 232] : [26, 62, 98, 134]).map((sx, si) => (
              <rect key={`ls-${si}`} x={sx} y="0" width="14" height={h} fill="#162038" opacity="0.7" />
            ))}
            {(isLandscape ? [w - 54, w - 102, w - 150, w - 198, w - 246] : [w - 40, w - 76, w - 112, w - 148]).map((sx, si) => (
              <rect key={`rs-${si}`} x={sx} y="0" width="14" height={h} fill="#23163D" opacity="0.7" />
            ))}
            {/* Glowing Blue LED Strips (Left) & Purple LED Strips (Right) */}
            <rect x={isLandscape ? 260 : 172} y="60" width="8" height={h - 280} rx="4" fill="url(#ledBlue)" />
            <rect x={isLandscape ? 110 : 68} y="140" width="5" height={h - 420} rx="3" fill="#38BDF8" opacity="0.55" />
            <rect x={w - (isLandscape ? 268 : 180)} y="60" width="8" height={h - 280} rx="4" fill="url(#ledPurple)" />
            <rect x={w - (isLandscape ? 115 : 73)} y="140" width="5" height={h - 420} rx="3" fill="#A855F7" opacity="0.55" />
            {/* Futuristic Architectural Feature Wall Recess Behind Hosts */}
            <rect
              x={w / 2 - (isLandscape ? 430 : 320)}
              y={isLandscape ? 105 : 515}
              width={isLandscape ? 860 : 640}
              height={isLandscape ? 540 : 690}
              rx="28"
              fill="rgba(15, 23, 42, 0.42)"
              stroke="rgba(56, 189, 248, 0.34)"
              strokeWidth="3.5"
            />
            <rect
              x={w / 2 - (isLandscape ? 410 : 302)}
              y={isLandscape ? 123 : 533}
              width={isLandscape ? 820 : 604}
              height={isLandscape ? 504 : 654}
              rx="22"
              fill="none"
              stroke="rgba(245, 158, 11, 0.24)"
              strokeWidth="2"
            />
          </>
        ) : (
          <>
            {/* Left Draped Curtain */}
            <rect x="0" y="0" width={isLandscape ? 240 : 165} height={h} fill={theme.curtain} />
            {(isLandscape ? [35, 90, 150, 205] : [25, 65, 110, 145]).map((cx, ci) => (
              <rect key={ci} x={cx} y="0" width="20" height={h} fill={theme.curtainFold} opacity="0.65" />
            ))}
            {/* Right Draped Curtain */}
            <rect x={w - (isLandscape ? 240 : 165)} y="0" width={isLandscape ? 240 : 165} height={h} fill={theme.curtain} />
            {(isLandscape ? [w - 210, w - 155, w - 95, w - 40] : [935, 975, 1015, 1048]).map((cx, ci) => (
              <rect key={ci} x={cx} y="0" width="20" height={h} fill={theme.curtainFold} opacity="0.65" />
            ))}
          </>
        )}

        {/* Hexagonal Acoustic Foam Tiles Flanking Center Wall (Visible on Wide & Close-Up Shots) */}
        {[
          { cx: isLandscape ? 350 : 245, cy: isLandscape ? 225 : 645 },
          { cx: isLandscape ? 415 : 305, cy: isLandscape ? 265 : 682 },
          { cx: isLandscape ? 350 : 245, cy: isLandscape ? 305 : 719 },
          { cx: isLandscape ? w - 350 : w - 245, cy: isLandscape ? 225 : 645 },
          { cx: isLandscape ? w - 415 : w - 305, cy: isLandscape ? 265 : 682 },
          { cx: isLandscape ? w - 350 : w - 245, cy: isLandscape ? 305 : 719 },
        ].map((hx, hi) => (
          <g key={`hex-${hi}`} transform={`translate(${hx.cx}, ${hx.cy})`} opacity={isFuturistic ? 0.55 : 0.35}>
            <polygon
              points="0,-34 30,-17 30,17 0,34 -30,17 -30,-17"
              fill={isFuturistic ? "#111A2E" : "#1E293B"}
              stroke={hi < 3 ? "#38BDF8" : "#F59E0B"}
              strokeWidth="2.2"
            />
            <polygon points="0,-20 17,-10 17,10 0,20 -17,10 -17,-10" fill="rgba(255,255,255,0.03)" />
          </g>
        ))}

        {/* Main Center Glowing ON AIR + Channel Neon Sign (ALWAYS Rendered as Studio Set Anchor) */}
        <g transform={`translate(${w / 2 - 220}, ${isLandscape ? 128 : 618})`}>
          <rect x="6" y="8" width="440" height="114" rx="16" fill="rgba(2,6,23,0.78)" />
          <rect
            x="0"
            y="0"
            width="440"
            height="114"
            rx="16"
            fill={isFuturistic ? "#0B1224" : theme.plaque}
            stroke={isFuturistic ? "#38BDF8" : theme.plaqueStroke}
            strokeWidth="4"
            filter="url(#neonGlow)"
          />
          <rect
            x="10"
            y="10"
            width="420"
            height="94"
            rx="11"
            fill="none"
            stroke={isFuturistic ? "rgba(245,158,11,0.55)" : "rgba(255,255,255,0.22)"}
            strokeWidth="1.8"
          />
          <circle cx="34" cy="28" r="6" fill="#EF4444" opacity={neonPulse} />
          <text x="48" y="33" fill="#FCA5A5" fontSize="15" fontWeight="900" fontFamily="monospace" letterSpacing="2">
            ON AIR
          </text>
          <text x="414" y="33" textAnchor="end" fill="#38BDF8" fontSize="14.5" fontWeight="800" fontFamily="monospace" letterSpacing="1.5">
            STUDIO LIVE
          </text>
          <text
            x="220"
            y="78"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize={displayChannel.length > 13 ? 34 : 44}
            fontWeight="900"
            fontFamily="sans-serif"
            letterSpacing="4"
            filter="url(#neonGlow)"
          >
            {displayChannel}
          </text>
          <text x="220" y="99" textAnchor="middle" fill="#CBD5E1" fontSize="13" fontWeight="800" fontFamily="monospace" letterSpacing="2">
            PODCAST • ANALISIS &amp; FAKTA
          </text>
        </g>

        {/* Left Studio Wing Decor: Floating Shelf + Mini Plant + Branded Acoustic Frame (Visible in Left Close-Up) */}
        <g transform={`translate(${isLandscape ? 300 : 196}, ${isLandscape ? 330 : 760})`}>
          <rect x="4" y="6" width="168" height="128" rx="12" fill="rgba(2,6,23,0.45)" />
          <rect x="0" y="0" width="168" height="128" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="3" />
          <rect x="10" y="10" width="148" height="28" rx="6" fill="#1E293B" />
          <text x="84" y="29" textAnchor="middle" fill="#38BDF8" fontSize="16" fontWeight="900" fontFamily="sans-serif" letterSpacing="1.5">
            {displayChannel}
          </text>
          {/* Floating Shelf */}
          <rect x="14" y="96" width="140" height="12" rx="4" fill="#78350F" stroke="#451A03" strokeWidth="2" />
          {/* Books on Shelf */}
          <rect x="24" y="56" width="14" height="40" rx="2" fill="#EF4444" opacity="0.88" />
          <rect x="40" y="62" width="14" height="34" rx="2" fill="#38BDF8" opacity="0.88" />
          <rect x="56" y="52" width="16" height="44" rx="2" fill="#F59E0B" opacity="0.88" />
          {/* Mini Potted Studio Plant */}
          <polygon points="104,96 132,96 128,74 108,74" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          <path d="M 118,74 Q 102,54 112,42 Q 120,56 118,74" fill="#10B981" />
          <path d="M 118,74 Q 134,54 126,40 Q 116,56 118,74" fill="#34D399" />
          <path d="M 118,74 Q 118,48 118,36" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Right Studio Wing Decor: Live Spectrum Monitor + PODKABAR Badge (Visible in Right Close-Up) */}
        <g transform={`translate(${isLandscape ? w - 470 : 716}, ${isLandscape ? 330 : 760})`}>
          <rect x="4" y="6" width="168" height="128" rx="12" fill="rgba(2,6,23,0.45)" />
          <rect x="0" y="0" width="168" height="128" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="3" />
          <rect x="10" y="10" width="148" height="28" rx="6" fill="#1E293B" />
          <circle cx="22" cy="24" r="4.5" fill="#EF4444" opacity={neonPulse} />
          <text x="90" y="29" textAnchor="middle" fill="#FDE68A" fontSize="15.5" fontWeight="900" fontFamily="sans-serif" letterSpacing="1.2">
            {displayChannel}
          </text>
          {[0, 1, 2, 3, 4, 5].map((bi) => {
            const bh = 18 + Math.round(Math.abs(Math.sin(frame * 0.08 + bi * 0.9)) * 34);
            return (
              <rect
                key={`mon-${bi}`}
                x={20 + bi * 22}
                y={96 - bh}
                width="14"
                height={bh}
                rx="3"
                fill={bi === 3 ? "#EF4444" : bi % 2 === 0 ? "#38BDF8" : "#F59E0B"}
                opacity="0.9"
              />
            );
          })}
          <rect x="14" y="102" width="140" height="16" rx="4" fill="#DC2626" opacity="0.92" />
          <text x="84" y="114" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="sans-serif" letterSpacing="1">
            DATA &amp; FAKTA LIVE
          </text>
        </g>

        {/* Floating Studio Bokeh Dust Particles */}
        {BOKEH_MOTES.map((m, idx) => (
          <circle
            key={idx}
            cx={m.x * w + Math.sin(frame * m.speed + idx) * 18}
            cy={m.y * h + Math.cos(frame * m.speed + idx) * 14}
            r={m.r}
            fill="#FEF3C7"
            opacity="0.32"
          />
        ))}
      </svg>

      {/* Camera Stage */}
      <AbsoluteFill
        style={{
          transform: continuousStage
            ? `translate(${shakeX + focusPanX + handheldX}px, ${shakeY + camY + handheldY}px) scale(${Math.max(1.0, Math.min(1.55, camScale))})`
            : `translate(${shakeX + focusPanX * 0.45 + handheldX}px, ${shakeY + handheldY}px) scale(${Math.max(1.0, Math.min(1.5, camScale))})`,
          transformOrigin: "center 58%",
        }}
      >
        {isSingleShot ? (
          <>
            {/* Warm Rim Glow Behind Active Speaker */}
            <div
              style={{
                position: "absolute",
                left: "50%",
                bottom: isLandscape ? 190 : 480,
                width: 480,
                height: 480,
                transform: "translateX(-50%)",
                borderRadius: "50%",
                background: isFuturistic ? `radial-gradient(circle, rgba(${getCharAuraRgb(activeChar)},0.34) 0%, transparent 70%)` : "radial-gradient(circle, rgba(251,191,36,0.28) 0%, transparent 70%)",
                pointerEvents: "none",
                zIndex: 10,
              }}
            />
            <StudioChair x={w / 2} y={isLandscape ? 330 : 890} scale={isLandscape ? 1.25 : 1.35} />
            <div
              style={{
                position: "absolute",
                bottom: isLandscape ? 150 : 430,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 16,
              }}
            >
              <PodtoonCharacter
                character={activeChar}
                mood={activeMood}
                pose={activePose}
                prevPose={activePrevPose}
                poseBlend={activePoseBlend}
                prop={activeProp === "coffee" ? "none" : activeProp}
                isTalking={isSpeakingNow}
                audioLevel={audioLevel}
                activeWord={activeWord}
                wordProgress={wordProgress}
                hasHeadphones={true}
                lookDir="center"
                scale={isLandscape ? 1.18 : 1.32}
                emphasisFrame={emphasisFrame}
                rimColor={isFuturistic ? `rgba(${getCharAuraRgb(activeChar)},0.52)` : ""}
              />
            </div>
            <PodcastDeskForeground
              isLandscape={isLandscape}
              frame={frame}
              audioLevel={audioLevel}
              isSpeakingNow={isSpeakingNow}
              deskTop={theme.deskTop}
              deskFront={theme.deskFront}
            />
            <ShureMicForeground side={isLeftSpeaking ? "left" : "right"} isLandscape={isLandscape} />
          </>
        ) : (
          <>
            {isSplitScreen && (
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 0,
                  bottom: 0,
                  width: 6,
                  transform: "translateX(-50%)",
                  background: `linear-gradient(180deg, transparent, ${theme.accent}, #EF4444, transparent)`,
                  boxShadow: `0 0 18px ${theme.accent}`,
                  zIndex: 18,
                  pointerEvents: "none",
                }}
              />
            )}
            <StudioChair
              x={isLandscape ? w * 0.30 : 335}
              y={isLandscape ? 375 : 960}
              scale={isLandscape ? 1.08 : 1.12}
            />
            <StudioChair
              x={isLandscape ? w * 0.70 : 745}
              y={isLandscape ? 375 : 960}
              scale={isLandscape ? 1.08 : 1.12}
            />
            {/* Neon Rim Light Halos Behind Hosts (Depth Separation from Studio Wall) */}
            <div
              style={{
                position: "absolute",
                left: isLandscape ? "30%" : "31%",
                bottom: isLandscape ? 185 : 460,
                width: 410,
                height: 440,
                transform: "translateX(-50%)",
                borderRadius: "50%",
                background: isFuturistic
                  ? `radial-gradient(circle, rgba(${getCharAuraRgb(leftChar)},${isLeftSpeaking ? 0.34 : 0.14}) 0%, transparent 70%)`
                  : `radial-gradient(circle, rgba(251,191,36,${isLeftSpeaking ? 0.28 : 0.10}) 0%, transparent 70%)`,
                pointerEvents: "none",
                zIndex: 12,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: isLandscape ? "70%" : "69%",
                bottom: isLandscape ? 185 : 460,
                width: 410,
                height: 440,
                transform: "translateX(-50%)",
                borderRadius: "50%",
                background: isFuturistic
                  ? `radial-gradient(circle, rgba(${getCharAuraRgb(rightChar || "dito")},${!isLeftSpeaking ? 0.34 : 0.14}) 0%, transparent 70%)`
                  : `radial-gradient(circle, rgba(56,189,248,${!isLeftSpeaking ? 0.28 : 0.10}) 0%, transparent 70%)`,
                pointerEvents: "none",
                zIndex: 12,
              }}
            />
            {/* Left Host */}
            <div
              style={{
                position: "absolute",
                bottom: isLandscape ? 155 : 440,
                left: isSplitScreen ? (isLandscape ? "27%" : "26%") : isLandscape ? "30%" : "31%",
                transform: "translateX(-50%)",
                zIndex: isLeftSpeaking ? 16 : 14,
              }}
            >
              <PodtoonCharacter
                character={leftChar}
                mood={isLeftSpeaking ? speakerMood : isSplitScreen ? "panic" : "normal"}
                pose={leftPose}
                prevPose={prevLeftPose}
                poseBlend={leftPoseBlend}
                prop={leftProp === "coffee" ? "none" : leftProp}
                isTalking={isLeftSpeaking && isSpeakingNow}
                isListener={!isLeftSpeaking}
                audioLevel={isLeftSpeaking ? audioLevel : 0}
                activeWord={isLeftSpeaking ? activeWord : ""}
                wordProgress={isLeftSpeaking ? wordProgress : 0}
                hasHeadphones={true}
                reaction={!isLeftSpeaking ? listenerReaction : "none"}
                lookDir={bothLookCenter ? "center" : isLeftSpeaking ? speakerLookDir : "right"}
                scale={isSplitScreen ? (isLandscape ? 1.14 : 1.18) : isLandscape ? 1.02 : 1.06}
                emphasisFrame={isLeftSpeaking ? emphasisFrame : 0}
                rimColor={isFuturistic ? `rgba(${getCharAuraRgb(leftChar)},${isLeftSpeaking ? 0.52 : 0.18})` : ""}
              />
            </div>
            {/* Right Host */}
            <div
              style={{
                position: "absolute",
                bottom: isLandscape ? 155 : 440,
                left: isSplitScreen ? (isLandscape ? "73%" : "74%") : isLandscape ? "70%" : "69%",
                transform: "translateX(-50%) scaleX(-1)",
                zIndex: !isLeftSpeaking ? 16 : 14,
              }}
            >
              <PodtoonCharacter
                character={rightChar || "dito"}
                mood={!isLeftSpeaking ? speakerMood : isSplitScreen ? "panic" : "normal"}
                pose={rightPose}
                prevPose={prevRightPose}
                poseBlend={rightPoseBlend}
                prop={rightProp === "coffee" ? "none" : rightProp}
                isTalking={!isLeftSpeaking && isSpeakingNow}
                isListener={isLeftSpeaking}
                audioLevel={!isLeftSpeaking ? audioLevel : 0}
                activeWord={!isLeftSpeaking ? activeWord : ""}
                wordProgress={!isLeftSpeaking ? wordProgress : 0}
                hasHeadphones={true}
                reaction={isLeftSpeaking ? listenerReaction : "none"}
                lookDir={bothLookCenter ? "center" : !isLeftSpeaking ? speakerLookDir : "right"}
                scale={isSplitScreen ? (isLandscape ? 1.14 : 1.18) : isLandscape ? 1.02 : 1.06}
                isMirrored={true}
                emphasisFrame={!isLeftSpeaking ? emphasisFrame : 0}
                rimColor={isFuturistic ? `rgba(${getCharAuraRgb(rightChar || "dito")},${!isLeftSpeaking ? 0.52 : 0.18})` : ""}
              />
            </div>
            <PodcastDeskForeground
              isLandscape={isLandscape}
              frame={frame}
              audioLevel={audioLevel}
              isSpeakingNow={isSpeakingNow}
              deskTop={theme.deskTop}
              deskFront={theme.deskFront}
            />
            {/* Both Professional Condenser Microphones Permanently Mounted */}
            <ShureMicForeground side="left" isLandscape={isLandscape} isSplitScreen={isSplitScreen} />
            <ShureMicForeground side="right" isLandscape={isLandscape} isSplitScreen={isSplitScreen} />
          </>
        )}
      </AbsoluteFill>

      {/* Live Breaking News Ticker Bar at Bottom (Hidden in Clean / Futuristic Cinematic Mode) */}
      {!cleanMode && !isFuturistic && (
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: isLandscape ? 42 : 52,
          background: "#0F172A",
          borderTop: "3px solid #EF4444",
          display: "flex",
          alignItems: "center",
          zIndex: 28,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            background: "#DC2626",
            color: "#FFFFFF",
            fontWeight: 900,
            fontSize: isLandscape ? 16 : 18,
            fontFamily: "'Inter', sans-serif",
            padding: isLandscape ? "0 18px" : "0 16px",
            height: "100%",
            display: "flex",
            alignItems: "center",
            letterSpacing: 1,
            flexShrink: 0,
            zIndex: 2,
          }}
        >
          🔴 BREAKING NEWS
        </div>
        <div
          style={{
            color: "#F8FAFC",
            fontWeight: 800,
            fontSize: isLandscape ? 17 : 20,
            fontFamily: "'Inter', sans-serif",
            whiteSpace: "nowrap",
            transform: `translateX(${w - ((frame * 4.5) % (w + 1100))}px)`,
          }}
        >
          {(channelName || "PODKABAR").toUpperCase()} MEDIA BERITA • ANALISIS FAKTA &amp; DATA TERKINI • SIMAK SAMPAI SELESAI &amp; TULIS OPINI ANDA DI KOLOM KOMENTAR •
        </div>
      </div>
      )}
    </AbsoluteFill>
  );
};
