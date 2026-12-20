import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { StudioCharId, StudioMood, StudioPose, StudioProp } from "./StudioCharacter";

export type PodtoonCharId = StudioCharId | "dimas";
export type PodtoonPose = StudioPose | "think" | "wave";
export type PodtoonReaction = "!" | "?" | "laugh" | "sweat" | "none";

interface PodtoonCharacterProps {
  character: PodtoonCharId;
  mood?: StudioMood;
  pose?: PodtoonPose;
  prevPose?: PodtoonPose;
  poseBlend?: number;
  prop?: StudioProp;
  isTalking?: boolean;
  isListener?: boolean;
  audioLevel?: number;
  hasHeadphones?: boolean;
  reaction?: PodtoonReaction;
  lookDir?: "center" | "left" | "right";
  scale?: number;
  isMirrored?: boolean;
  emphasisFrame?: number;
  rimColor?: string;
  activeWord?: string;
  wordProgress?: number;
}

const ANIME_PALETTES: Record<
  PodtoonCharId,
  { skin: string; skinShade: string; shirt: string; shirtShade: string; hair: string; hairHighlight: string; collar: string }
> = {
  // Raka: Royal Blue hoodie/jacket + Yellow collar accent + Signature Red Cap
  raka: {
    skin: "#FDE2C8",
    skinShade: "#E7BD9C",
    shirt: "#2563EB",
    shirtShade: "#1D4ED8",
    hair: "#111827",
    hairHighlight: "#374151",
    collar: "#FACC15",
  },
  // Dito: Emerald Green sweater/shirt + Amber accent + Round Glasses
  dito: {
    skin: "#FCE3CB",
    skinShade: "#E4BA98",
    shirt: "#10B981",
    shirtShade: "#047857",
    hair: "#1E293B",
    hairHighlight: "#475569",
    collar: "#F59E0B",
  },
  // Bang Kael: Deep Indigo coat + Purple hair + Dark Sunglasses
  kael: {
    skin: "#F8DEC6",
    skinShade: "#DFB796",
    shirt: "#1E1B4B",
    shirtShade: "#0F172A",
    hair: "#9333EA",
    hairHighlight: "#C084FC",
    collar: "#A855F7",
  },
  // Sari: Stylish Rose/Coral blazer + Chestnut wavy hair + Earrings (Special Guest)
  sari: {
    skin: "#FDE6D4",
    skinShade: "#E8C1A5",
    shirt: "#E11D48",
    shirtShade: "#9F1239",
    hair: "#451A03",
    hairHighlight: "#92400E",
    collar: "#FFF1F2",
  },
  // Dimas: Vibrant Emerald Tech hoodie (high contrast vs Raka's Royal Blue) + Dark textured modern hair
  dimas: {
    skin: "#FCE3CB",
    skinShade: "#E4BA98",
    shirt: "#059669",
    shirtShade: "#047857",
    hair: "#0F172A",
    hairHighlight: "#475569",
    collar: "#A7F3D0",
  },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Natural symmetric two-arm coordinates (shoulder L=(126,306), R=(294,306))
const ARM_POSES: Record<
  PodtoonPose,
  { lEx: number; lEy: number; lx: number; ly: number; rEx: number; rEy: number; rx: number; ry: number }
> = {
  idle:     { lEx: 102, lEy: 402, lx: 146, ly: 472, rEx: 318, rEy: 402, rx: 274, ry: 472 },
  talk:     { lEx: 100, lEy: 396, lx: 148, ly: 446, rEx: 322, rEy: 396, rx: 276, ry: 356 },
  point:    { lEx: 102, lEy: 402, lx: 146, ly: 472, rEx: 328, rEy: 380, rx: 358, ry: 336 },
  shrug:    { lEx: 94,  lEy: 392, lx: 78,  ly: 344, rEx: 326, rEy: 392, rx: 342, ry: 344 },
  facepalm: { lEx: 102, lEy: 402, lx: 146, ly: 472, rEx: 318, rEy: 345, rx: 262, ry: 258 },
  cheer:    { lEx: 92,  lEy: 365, lx: 102, ly: 298, rEx: 328, rEy: 365, rx: 318, ry: 298 },
  think:    { lEx: 102, lEy: 402, lx: 146, ly: 472, rEx: 316, rEy: 362, rx: 232, ry: 248 },
  wave:     { lEx: 102, lEy: 402, lx: 146, ly: 472, rEx: 342, rEy: 324, rx: 362, ry: 218 },
};

type HandGesture = "relaxed" | "open" | "point";

const AnimeHand: React.FC<{
  x: number;
  y: number;
  skin: string;
  skinShade: string;
  flip?: boolean;
  gesture?: HandGesture;
  angle?: number;
}> = ({ x, y, skin, skinShade, flip = false, gesture = "open", angle = 0 }) => {
  if (gesture === "point") {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${angle}) scale(${flip ? -1 : 1}, 1)`}>
        {/* Palm */}
        <path
          d="M -11,-8 C -13,2 -10,12 -2,14 C 6,15 12,10 12,1 C 12,-7 7,-12 -2,-12 C -6,-12 -9,-10 -11,-8 Z"
          fill={skin}
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Extended Index Finger */}
        <path
          d="M -4,-9 L -6,-29 C -6,-33 1,-33 2,-29 L 3,-8 Z"
          fill={skin}
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Thumb tucked */}
        <path
          d="M -10,-4 C -17,-6 -18,3 -10,6"
          fill={skinShade}
          stroke="#0F172A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Curled Middle, Ring, Pinky */}
        <rect x="2" y="-6" width="6.5" height="11" rx="3" fill={skinShade} stroke="#0F172A" strokeWidth="2.5" />
        <rect x="7.5" y="-3" width="6" height="10" rx="3" fill={skinShade} stroke="#0F172A" strokeWidth="2.5" />
      </g>
    );
  }

  const spread = gesture === "open" ? 1.18 : 0.92;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle}) scale(${flip ? -1 : 1}, 1)`}>
      {/* Thumb */}
      <path
        d={`M -9,2 C -19,${-2 * spread} -22,${-12 * spread} -14,${-15 * spread} C -10,${-16 * spread} -6,${-9 * spread} -6,-3`}
        fill={skin}
        stroke="#0F172A"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Index Finger */}
      <path
        d={`M -7,-8 L -9,${-25 * spread} C -9,${-29 * spread} -3,${-29 * spread} -3,${-25 * spread} L -2,-8`}
        fill={skin}
        stroke="#0F172A"
        strokeWidth="2.7"
        strokeLinejoin="round"
      />
      {/* Middle Finger */}
      <path
        d={`M -2,-9 L -2,${-28 * spread} C -2,${-32 * spread} 4,${-32 * spread} 4,${-28 * spread} L 4,-9`}
        fill={skin}
        stroke="#0F172A"
        strokeWidth="2.7"
        strokeLinejoin="round"
      />
      {/* Ring Finger */}
      <path
        d={`M 4,-8 L 6,${-25 * spread} C 6,${-29 * spread} 11,${-28 * spread} 11,${-24 * spread} L 9,-7`}
        fill={skin}
        stroke="#0F172A"
        strokeWidth="2.7"
        strokeLinejoin="round"
      />
      {/* Pinky Finger */}
      <path
        d={`M 9,-5 L 13,${-19 * spread} C 13,${-22 * spread} 18,${-21 * spread} 17,${-17 * spread} L 12,-2`}
        fill={skin}
        stroke="#0F172A"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Palm Base */}
      <path
        d="M -10,-7 C -12,4 -9,13 0,14 C 9,14 14,7 12,-4 C 6,-9 -4,-10 -10,-7 Z"
        fill={skin}
        stroke="#0F172A"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Subtle Palm Crease */}
      <path d="M -5,2 Q 2,-2 8,2" fill="none" stroke={skinShade} strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
};

const ReactionBadge: React.FC<{ reaction: PodtoonReaction; frame: number; isMirrored: boolean }> = ({
  reaction,
  frame,
  isMirrored,
}) => {
  if (reaction === "none") return null;
  const pop = Math.sin(frame * 0.25) * 3.5;
  const flipText = isMirrored ? "scale(-1, 1)" : undefined;

  if (reaction === "sweat") {
    return (
      <g transform={`translate(284, ${98 + pop})`}>
        <path
          d="M 0,-14 C 10,0 12,12 0,16 C -12,12 -10,0 0,-14 Z"
          fill="#38BDF8"
          stroke="#0F172A"
          strokeWidth="2.8"
        />
        <circle cx="-2" cy="4" r="2.5" fill="#E0F2FE" />
      </g>
    );
  }

  const label = reaction === "laugh" ? "Haha!" : reaction;
  const bg = reaction === "!" ? "#EF4444" : reaction === "?" ? "#F59E0B" : "#10B981";
  return (
    <g transform={`translate(294, ${82 + pop})`}>
      <circle cx="0" cy="0" r={reaction === "laugh" ? 26 : 21} fill={bg} stroke="#0F172A" strokeWidth="3.5" />
      <text
        x="0"
        y="7"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={reaction === "laugh" ? 15 : 24}
        fontWeight="900"
        fontFamily="sans-serif"
        transform={flipText}
      >
        {label}
      </text>
    </g>
  );
};

export const PodtoonCharacter: React.FC<PodtoonCharacterProps> = ({
  character,
  mood = "normal",
  pose = "idle",
  prevPose,
  poseBlend = 1,
  prop = "none",
  isTalking = false,
  isListener = false,
  audioLevel,
  hasHeadphones = true,
  reaction = "none",
  lookDir = "center",
  scale = 1,
  isMirrored = false,
  emphasisFrame = 0,
  rimColor = "",
  activeWord = "",
  wordProgress = 0,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = rawFrame * (30 / fps);
  const pal = ANIME_PALETTES[character] || ANIME_PALETTES.raka;
  const blinkOffset = character === "dito" || character === "dimas" ? 31 : character === "kael" ? 57 : 0;
  // Natural eye-blink roughly every ±3 seconds
  const isBlinking = Math.floor(frame + blinkOffset) % 90 >= 86;

  const amp = audioLevel !== undefined ? Math.max(0, Math.min(1, audioLevel)) : isTalking ? 0.5 : 0;
  // Spring-driven emphasis pulse for organic head/shoulder/hand follow-through
  const emphSpring = spring({
    frame: Math.max(0, emphasisFrame),
    fps,
    config: { damping: 12, stiffness: 150, mass: 0.7 },
  });
  const emphKick = isTalking ? Math.sin(emphSpring * Math.PI) * (0.45 + amp * 0.75) : 0;

  const breathY = Math.sin(frame * 0.08 + blinkOffset) * 2.6 - emphKick * 2.8;
  const breathScaleY = 1 + Math.sin(frame * 0.08 + blinkOffset) * 0.012;
  const weightShiftX = Math.sin(frame * 0.055 + blinkOffset * 0.1) * (isTalking ? 3.2 : 1.8);
  // Listener periodic nodding + micro-engagement so non-speaking host never looks frozen
  const nodBurst = isListener ? Math.max(0, Math.sin(frame * 0.055 + blinkOffset)) : 0;
  const listenerNod = isListener ? Math.sin(frame * 0.24 + blinkOffset) * (1.4 + nodBurst * 3.8) : 0;
  const bodyLean = isTalking
    ? Math.sin(frame * 0.12) * (1.4 + amp * 1.6) + emphKick * 1.4
    : isListener
    ? Math.sin(frame * 0.07 + blinkOffset) * 1.3 + 0.9
    : Math.sin(frame * 0.05) * 0.6;
  const headTilt = isTalking
    ? Math.sin(frame * 0.15 - 0.5) * (2.0 + amp * 1.8) + emphKick * 2.6
    : Math.sin(frame * 0.065 + blinkOffset) * 1.1 + listenerNod * 0.85;
  const talkHeadY = isTalking ? -emphKick * 4.5 + Math.sin(frame * 0.28) * (-1.4 - amp * 1.4) : listenerNod * 0.65;
  const browBounce = isTalking ? -emphKick * 3.0 + Math.abs(Math.sin(frame * 0.22)) * (-1.4 - amp * 1.6) : 0;

  const talkBeatY = isTalking
    ? Math.sin(frame * 0.16) * (2.4 + amp * 3.8) - emphKick * 5.2
    : Math.sin(frame * 0.08 + blinkOffset) * 1.8;
  const talkBeatX = isTalking ? Math.cos(frame * 0.13) * (1.8 + amp * 2.2) + emphKick * 2.2 : 0;
  // Secondary motion lag for hoodie strings & cap/hair follow-through
  const secondaryLagX = Math.sin((frame - 3) * 0.13 + blinkOffset) * (isTalking ? 3.4 : 1.4) + bodyLean * 0.9;
  const secondaryHeadLagDeg = -headTilt * 0.18 + Math.sin((frame - 3) * 0.16) * (isTalking ? 1.1 : 0.4);

  // Vowel-synced + audio-reactive 4-stage mouth openness with frame fallback
  let mouthPhase = 0;
  let mouthWide = false;
  if (isTalking) {
    const cleanW = (activeWord || "").toLowerCase().replace(/[^a-z]/g, "");
    const ch = cleanW.length > 0 ? cleanW[Math.min(cleanW.length - 1, Math.floor(Math.max(0, Math.min(0.99, wordProgress)) * cleanW.length))] : "";
    if (ch === "a") {
      mouthPhase = amp < 0.05 ? 3 : 1;
      mouthWide = true;
    } else if (ch === "o" || ch === "u") {
      mouthPhase = amp < 0.05 ? 3 : 2;
    } else if (ch === "e" || ch === "i") {
      mouthPhase = amp > 0.45 ? 1 : 3;
      mouthWide = true;
    } else if (audioLevel !== undefined) {
      mouthPhase = amp > 0.50 ? 1 : amp > 0.24 ? 2 : amp > 0.06 ? 3 : 0;
    } else {
      mouthPhase = Math.floor(frame / 2.5) % 4;
    }
  }

  // Natural eye saccades for listener + 2.5D facial parallax
  const saccadeCycle = (frame + blinkOffset) % 105;
  const saccadeGlance = isListener && saccadeCycle >= 76 && saccadeCycle <= 92 ? -3.5 : 0;
  const baseLookX = lookDir === "left" ? -3.5 : lookDir === "right" ? 3.5 : 0;
  const pupilDx = baseLookX + saccadeGlance;
  const faceShiftX = (lookDir === "left" ? -2.5 : lookDir === "right" ? 2.5 : 0) + headTilt * 0.45;
  const faceShiftY = listenerNod * 0.8;

  const isPanic = mood === "panic";
  const isAngry = mood === "angry";
  const isHappy = mood === "happy";
  const isDeadpan = pose === "shrug" && !isPanic && !isAngry;

  const t = Math.max(0, Math.min(1, poseBlend));
  const fromA = ARM_POSES[prevPose || pose] || ARM_POSES.idle;
  const toA = ARM_POSES[pose] || ARM_POSES.idle;

  const hasHandProp = prop === "phone" || prop === "money";
  const lTarget = hasHandProp ? { ex: 108, ey: 400, x: 162, y: 356 } : { ex: toA.lEx, ey: toA.lEy, x: toA.lx, y: toA.ly };
  const lFrom = hasHandProp ? { ex: 108, ey: 400, x: 162, y: 356 } : { ex: fromA.lEx, ey: fromA.lEy, x: fromA.lx, y: fromA.ly };

  const leftElbow = { x: lerp(lFrom.ex, lTarget.ex, t) - talkBeatX * 0.2, y: lerp(lFrom.ey, lTarget.ey, t) - talkBeatY * 0.25 };
  const leftHand = { x: lerp(lFrom.x, lTarget.x, t) - talkBeatX * 0.35, y: lerp(lFrom.y, lTarget.y, t) - talkBeatY * 0.45 };

  const waveSwing = pose === "wave" ? Math.sin(frame * 0.34) * 20 : 0;
  const rightElbow = {
    x: lerp(fromA.rEx, toA.rEx, t) + talkBeatX * 0.4,
    y: lerp(fromA.rEy, toA.rEy, t) + (pose === "wave" ? 0 : talkBeatY * 0.4),
  };
  const rightHand = {
    x: lerp(fromA.rx, toA.rx, t) + (pose === "facepalm" ? 0 : pose === "wave" ? waveSwing : talkBeatX),
    y: lerp(fromA.ry, toA.ry, t) + (pose === "facepalm" ? 0 : pose === "wave" ? Math.abs(waveSwing) * 0.25 : talkBeatY),
  };

  return (
    <svg
      width={420 * scale}
      height={580 * scale}
      viewBox="0 0 420 580"
      style={{
        overflow: "visible",
        filter: rimColor ? `drop-shadow(0 0 12px ${rimColor})` : undefined,
      }}
    >
      <g transform={`translate(${weightShiftX}, ${breathY}) translate(210, 560) rotate(${bodyLean}) scale(1, ${breathScaleY.toFixed(4)}) translate(-210, -560)`}>
        {/* Pants / Lower Body */}
        <path d="M 142,485 L 278,485 L 288,575 L 132,575 Z" fill="#1E293B" stroke="#0F172A" strokeWidth="4" />

        {/* Anime Torso / Hoodie or Sweater with Smooth Shading & Folds */}
        <path
          d="M 128,294 Q 210,268 292,294 L 298,498 Q 210,510 122,498 Z"
          fill={pal.shirt}
          stroke="#0F172A"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <path d="M 134,448 Q 210,464 286,448 L 288,492 Q 210,504 132,492 Z" fill={pal.shirtShade} opacity="0.55" />
        <path d="M 154,348 Q 174,376 168,412" fill="none" stroke="#0F172A" strokeWidth="2.4" opacity="0.4" strokeLinecap="round" />
        <path d="M 266,348 Q 246,376 252,412" fill="none" stroke="#0F172A" strokeWidth="2.4" opacity="0.4" strokeLinecap="round" />

        {/* Raka's Hoodie Zipper & Strings / Signature Collar (with secondary follow-through) */}
        {character === "raka" && (
          <>
            <line x1="210" y1="322" x2="210" y2="495" stroke="#1E3A8A" strokeWidth="3.5" opacity="0.7" />
            <line x1="192" y1="312" x2={188 + secondaryLagX} y2="364" stroke="#FACC15" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="228" y1="312" x2={232 + secondaryLagX} y2="364" stroke="#FACC15" strokeWidth="3.5" strokeLinecap="round" />
          </>
        )}

        {/* V-Neck / Collar */}
        <path d="M 176,282 L 210,320 L 244,282 Z" fill={pal.skin} stroke="#0F172A" strokeWidth="3.8" strokeLinejoin="round" />
        <path d="M 172,282 Q 210,330 248,282" fill="none" stroke={pal.collar} strokeWidth="6.5" strokeLinecap="round" />

        {/* Left Arm (In Front of Torso) */}
        <g>
          <path d={`M 132,296 Q 108,342 ${leftElbow.x},${leftElbow.y}`} fill="none" stroke="#0F172A" strokeWidth="36" strokeLinecap="round" />
          <path d={`M 132,296 Q 108,342 ${leftElbow.x},${leftElbow.y}`} fill="none" stroke={pal.shirt} strokeWidth="28" strokeLinecap="round" />
          <path d={`M ${leftElbow.x},${leftElbow.y} Q ${(leftElbow.x + leftHand.x) / 2 - 4},${(leftElbow.y + leftHand.y) / 2 + 6} ${leftHand.x},${leftHand.y}`} fill="none" stroke="#0F172A" strokeWidth="30" strokeLinecap="round" />
          <path d={`M ${leftElbow.x},${leftElbow.y} Q ${(leftElbow.x + leftHand.x) / 2 - 4},${(leftElbow.y + leftHand.y) / 2 + 6} ${leftHand.x},${leftHand.y}`} fill="none" stroke={pal.skin} strokeWidth="23" strokeLinecap="round" />
          <AnimeHand
            x={leftHand.x}
            y={leftHand.y}
            skin={pal.skin}
            skinShade={pal.skinShade}
            gesture={pose === "idle" ? "relaxed" : "open"}
            angle={pose === "shrug" ? -18 : pose === "cheer" ? -10 : 12}
          />
        </g>

        {/* Right Arm (In Front of Torso) */}
        <g>
          <path d={`M 288,296 Q 312,342 ${rightElbow.x},${rightElbow.y}`} fill="none" stroke="#0F172A" strokeWidth="36" strokeLinecap="round" />
          <path d={`M 288,296 Q 312,342 ${rightElbow.x},${rightElbow.y}`} fill="none" stroke={pal.shirt} strokeWidth="28" strokeLinecap="round" />
          <path d={`M ${rightElbow.x},${rightElbow.y} Q ${(rightElbow.x + rightHand.x) / 2 + 4},${(rightElbow.y + rightHand.y) / 2 + 6} ${rightHand.x},${rightHand.y}`} fill="none" stroke="#0F172A" strokeWidth="30" strokeLinecap="round" />
          <path d={`M ${rightElbow.x},${rightElbow.y} Q ${(rightElbow.x + rightHand.x) / 2 + 4},${(rightElbow.y + rightHand.y) / 2 + 6} ${rightHand.x},${rightHand.y}`} fill="none" stroke={pal.skin} strokeWidth="23" strokeLinecap="round" />
          <AnimeHand
            x={rightHand.x}
            y={rightHand.y}
            skin={pal.skin}
            skinShade={pal.skinShade}
            flip={true}
            gesture={pose === "point" ? "point" : pose === "idle" ? "relaxed" : "open"}
            angle={pose === "wave" ? -20 + waveSwing * 1.15 : pose === "point" ? 28 : pose === "shrug" ? 18 : pose === "talk" ? -16 : -10}
          />
        </g>

        {/* Contextual Phone Prop */}
        {prop === "phone" && (
          <g transform={`translate(${leftHand.x - 16}, ${leftHand.y - 52}) rotate(-6)`}>
            <rect x="0" y="0" width="40" height="68" rx="8" fill="#1E293B" stroke="#0F172A" strokeWidth="3.5" />
            <rect x="5" y="7" width="30" height="52" rx="4" fill="#38BDF8" opacity="0.25" />
            <circle cx="11" cy="11" r="3" fill="#0F172A" />
            <circle cx="19" cy="11" r="3" fill="#0F172A" />
          </g>
        )}

        {/* Sari's Long Wavy Back Hair (Behind Neck & Shoulders) */}
        {character === "sari" && (
          <path
            d="M 136,130 C 118,195 112,268 124,332 Q 165,310 210,315 Q 255,310 296,332 C 308,268 302,195 284,130 Z"
            fill={pal.hair}
            stroke="#0F172A"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
        )}

        {/* Neck */}
        <path d="M 188,232 L 184,292 L 236,292 L 232,232 Z" fill={pal.skin} stroke="#0F172A" strokeWidth="4" />
        <path d="M 188,236 Q 210,256 232,236 L 233,254 Q 210,268 187,254 Z" fill={pal.skinShade} />

        {/* Expressive Smooth Anime Head Group */}
        <g transform={`translate(0, ${talkHeadY}) rotate(${headTilt}, 210, 265)`}>
          {/* Ears */}
          <ellipse cx="146" cy="176" rx="11" ry="18" fill={pal.skinShade} stroke="#0F172A" strokeWidth="3.5" />
          <ellipse cx="274" cy="176" rx="11" ry="18" fill={pal.skinShade} stroke="#0F172A" strokeWidth="3.5" />

          {/* Tapered Anime Jaw & Face */}
          <path
            d="M 150,145 C 148,195 168,234 210,244 C 252,234 272,195 270,145 C 270,84 150,84 150,145 Z"
            fill={pal.skin}
            stroke="#0F172A"
            strokeWidth="4"
          />
          {/* Cheek/Jaw Cel-Shade */}
          <path
            d="M 154,175 C 156,208 175,232 210,240 C 185,232 168,208 162,175 Z"
            fill={pal.skinShade}
            opacity="0.45"
          />

          {/* 2.5D Shifting Facial Features */}
          <g transform={`translate(${faceShiftX}, ${faceShiftY})`}>
            {/* Subtle Blush on Happy/Talking */}
            {(isHappy || isTalking) && (
              <>
                <ellipse cx="170" cy="192" rx="10" ry="4.5" fill="#FB7185" opacity="0.28" />
                <ellipse cx="250" cy="192" rx="10" ry="4.5" fill="#FB7185" opacity="0.28" />
              </>
            )}

            {/* Anime Eyes */}
            {isBlinking ? (
              <>
                <path d="M 168,168 Q 182,174 196,168" fill="none" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
                <path d="M 224,168 Q 238,174 252,168" fill="none" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : pose === "facepalm" ? (
              <g stroke="#0F172A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <path d="M 168,160 L 194,168 L 168,176" />
                <path d="M 252,160 L 226,168 L 252,176" />
              </g>
            ) : isHappy && reaction === "laugh" ? (
              <>
                <path d="M 168,170 Q 182,158 196,170" fill="none" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
                <path d="M 224,170 Q 238,158 252,170" fill="none" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="182" cy="166" rx="16" ry={isPanic ? 15 : 12} fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
                <ellipse cx="238" cy="166" rx="16" ry={isPanic ? 15 : 12} fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
                <circle cx={182 + pupilDx} cy="167" r={isPanic ? 5 : 6.5} fill="#0F172A" />
                <circle cx={238 + pupilDx} cy="167" r={isPanic ? 5 : 6.5} fill="#0F172A" />
                <circle cx={180 + pupilDx} cy="164" r="2.2" fill="#FFFFFF" />
                <circle cx={236 + pupilDx} cy="164" r="2.2" fill="#FFFFFF" />
                {(isDeadpan || (!isTalking && !isPanic && !isHappy)) && (
                  <>
                    <path d="M 164,154 L 200,154 L 200,164 L 164,164 Z" fill={pal.skin} />
                    <path d="M 220,154 L 256,154 L 256,164 L 220,164 Z" fill={pal.skin} />
                    <line x1="165" y1="164" x2="199" y2="164" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="221" y1="164" x2="255" y2="164" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
                  </>
                )}
              </>
            )}

            {/* Sari's Subtle Eyelashes */}
            {character === "sari" && !isBlinking && (
              <g stroke="#0F172A" strokeWidth="3" strokeLinecap="round">
                <line x1="166" y1="160" x2="158" y2="155" />
                <line x1="254" y1="160" x2="262" y2="155" />
              </g>
            )}

            {/* Dito's Authentic Round Glasses */}
            {character === "dito" && (
              <g stroke="#0F172A" strokeWidth="3.2" fill="none">
                <circle cx="182" cy="166" r="20" />
                <circle cx="238" cy="166" r="20" />
                <line x1="202" y1="166" x2="218" y2="166" />
              </g>
            )}

            {/* Bang Kael's Authentic Dark Sunglasses */}
            {character === "kael" && (
              <g opacity="0.9">
                <rect x="160" y="152" width="44" height="26" rx="7" fill="#0F172A" stroke="#E9D5FF" strokeWidth="2.5" />
                <rect x="216" y="152" width="44" height="26" rx="7" fill="#0F172A" stroke="#E9D5FF" strokeWidth="2.5" />
                <line x1="204" y1="164" x2="216" y2="164" stroke="#E9D5FF" strokeWidth="3" />
              </g>
            )}

            {/* Expressive Eyebrows with Speech Bounce */}
            <g transform={`translate(0, ${browBounce})`}>
              <path
                d={isAngry ? "M 166,144 L 198,152" : isPanic ? "M 166,148 L 198,142" : "M 166,146 Q 182,141 198,146"}
                fill="none"
                stroke="#0F172A"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d={isAngry ? "M 254,144 L 222,152" : isPanic ? "M 254,148 L 222,142" : "M 222,146 Q 238,141 254,146"}
                fill="none"
                stroke="#0F172A"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>

            {/* Subtle Anime Nose */}
            <path d="M 208,176 L 204,191 L 213,193" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

            {/* Vowel & Audio-Reactive Lip-Synced Anime Mouth with Tongue Detail */}
            {mouthPhase === 1 ? (
              <g>
                <ellipse cx="210" cy="214" rx={mouthWide ? 16 : 13} ry={mouthWide ? 11.5 : 10} fill="#7F1D1D" stroke="#0F172A" strokeWidth="3" />
                <ellipse cx="210" cy="220" rx="8" ry="4" fill="#FB7185" />
              </g>
            ) : mouthPhase === 2 ? (
              <circle cx="210" cy="214" r="8" fill="#7F1D1D" stroke="#0F172A" strokeWidth="3" />
            ) : mouthPhase === 3 ? (
              <ellipse cx="210" cy="214" rx={mouthWide ? 13 : 10} ry={mouthWide ? 5.5 : 4.5} fill="#7F1D1D" stroke="#0F172A" strokeWidth="3" />
            ) : isHappy ? (
              <path d="M 194,212 Q 210,225 226,212" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
            ) : (
              <path d="M 196,214 Q 210,217 224,213" fill="none" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
            )}
          </g>

          {/* Authentic Character Hair & Headgear (subtle secondary lag) */}
          <g transform={`rotate(${secondaryHeadLagDeg}, 210, 130)`}>
          {character === "raka" && (
            <g>
              {/* Dark Hair Bangs Peeking Under Red Cap */}
              <path
                d="M 148,154 C 154,132 172,126 184,142 C 194,124 206,126 212,144 C 222,124 236,126 244,142 C 254,128 266,134 272,154 Z"
                fill={pal.hair}
                stroke="#0F172A"
                strokeWidth="3.4"
                strokeLinejoin="round"
              />
              {/* Raka's Signature Red Baseball Cap */}
              <path
                d="M 142,136 C 144,68 276,68 278,136 Z"
                fill="#EF4444"
                stroke="#0F172A"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path d="M 176,82 Q 210,72 244,82" fill="none" stroke="#FCA5A5" strokeWidth="3.5" strokeLinecap="round" opacity="0.6" />
              {/* Cap Visor */}
              <path
                d="M 264,128 L 310,136 Q 314,148 268,144 Z"
                fill="#B91C1C"
                stroke="#0F172A"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>
          )}
          {(character === "dito" || character === "dimas") && (
            <g>
              <path
                d="M 145,156 C 136,108 164,68 214,66 C 262,64 286,104 275,154 C 268,132 256,118 242,134 C 234,116 220,112 208,136 C 196,112 182,116 172,136 C 162,124 152,136 145,156 Z"
                fill={pal.hair}
                stroke="#0F172A"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path d="M 176,92 Q 214,80 250,94" fill="none" stroke={pal.hairHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
            </g>
          )}
          {character === "kael" && (
            <g>
              <path
                d="M 142,195 C 134,115 162,68 210,68 C 258,68 286,115 278,195 C 272,148 256,120 236,130 C 222,120 210,136 198,124 C 176,116 154,148 142,195 Z"
                fill={pal.hair}
                stroke="#0F172A"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path d="M 172,92 Q 210,80 248,92" fill="none" stroke={pal.hairHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
            </g>
          )}
          {character === "sari" && (
            <g>
              {/* Wavy Side-Part Bangs */}
              <path
                d="M 142,188 C 132,110 164,65 210,65 C 256,65 288,110 278,188 C 272,144 252,116 226,126 C 214,136 202,118 184,128 C 164,138 152,158 142,188 Z"
                fill={pal.hair}
                stroke="#0F172A"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path d="M 170,92 Q 210,78 250,94" fill="none" stroke={pal.hairHighlight} strokeWidth="4" strokeLinecap="round" opacity="0.65" />
              {/* Gold Stud Earrings */}
              <circle cx="145" cy="192" r="4.5" fill="#FACC15" stroke="#0F172A" strokeWidth="2" />
              <circle cx="275" cy="192" r="4.5" fill="#FACC15" stroke="#0F172A" strokeWidth="2" />
            </g>
          )}
          </g>

          {/* Over-Ear Studio Headphones */}
          {hasHeadphones && (
            <g>
              <path
                d="M 139,165 C 136,80 166,52 210,52 C 254,52 284,80 281,165"
                fill="none"
                stroke="#1E293B"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <path
                d="M 148,118 C 164,60 256,60 272,118"
                fill="none"
                stroke="#475569"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <rect x="128" y="148" width="22" height="52" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="3" />
              <rect x="132" y="160" width="8" height="28" rx="4" fill="#F59E0B" opacity="0.85" />
              <rect x="270" y="148" width="22" height="52" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="3" />
              <rect x="280" y="160" width="8" height="28" rx="4" fill="#F59E0B" opacity="0.85" />
            </g>
          )}

          {/* Listener / Speaker Anime Reaction Badge */}
          <ReactionBadge reaction={reaction} frame={frame} isMirrored={isMirrored} />
        </g>
      </g>
    </svg>
  );
};
