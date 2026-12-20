import React from "react";
import { useCurrentFrame, useVideoConfig, spring } from "remotion";

export type StudioCharId = "raka" | "dito" | "kael" | "sari";
export type StudioMood = "normal" | "angry" | "panic" | "happy";
export type StudioProp = "none" | "money" | "phone" | "coffee" | "idea";
export type StudioPose = "idle" | "talk" | "point" | "shrug" | "facepalm" | "cheer";

interface ArmPoseCoords {
  lEx: number;
  lEy: number;
  lx: number;
  ly: number;
  rEx: number;
  rEy: number;
  rx: number;
  ry: number;
}

const POSE_COORDS: Record<StudioPose, ArmPoseCoords> = {
  idle:     { lEx: 82, lEy: 348, lx: 96, ly: 396, rEx: 298, rEy: 348, rx: 284, ry: 396 },
  talk:     { lEx: 82, lEy: 348, lx: 96, ly: 396, rEx: 308, rEy: 336, rx: 296, ry: 284 },
  point:    { lEx: 82, lEy: 348, lx: 96, ly: 396, rEx: 310, rEy: 305, rx: 346, ry: 272 },
  shrug:    { lEx: 66, lEy: 326, lx: 58, ly: 282, rEx: 314, rEy: 326, rx: 322, ry: 282 },
  facepalm: { lEx: 82, lEy: 348, lx: 96, ly: 396, rEx: 286, rEy: 232, rx: 216, ry: 162 },
  cheer:    { lEx: 68, lEy: 250, lx: 78, ly: 196, rEx: 312, rEy: 250, rx: 302, ry: 196 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface StudioCharacterProps {
  character: StudioCharId;
  mood?: StudioMood;
  prop?: StudioProp;
  pose?: StudioPose;
  prevPose?: StudioPose;
  poseBlend?: number;
  lookDir?: "center" | "left" | "right";
  reactionIcon?: "none" | "!" | "?" | "💢" | "💦";
  isTalking?: boolean;
  audioLevel?: number;
  activeWord?: string;
  wordProgress?: number;
  scale?: number;
  squashX?: number;
  squashY?: number;
  isMirrored?: boolean;
  sceneLocalFrame?: number;
  hasHeadphones?: boolean;
  is3D?: boolean;
}

export const StudioCharacter: React.FC<StudioCharacterProps> = ({
  character,
  mood = "normal",
  prop = "none",
  pose = "idle",
  prevPose,
  poseBlend = 1,
  lookDir = "center",
  reactionIcon = "none",
  isTalking = true,
  audioLevel,
  activeWord = "",
  wordProgress = 0,
  scale = 1,
  squashX = 1,
  squashY = 1,
  isMirrored = false,
  sceneLocalFrame = 15,
  hasHeadphones = false,
  is3D = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Desynchronized blinking per character + listener micro-nodding & eye saccades
  const blinkOffset = character === "dito" ? 29 : character === "kael" ? 53 : 0;
  const isBlinking = (frame + blinkOffset) % 88 >= 84;
  const breathY = Math.sin(frame * 0.08) * 0.018;
  const weightShiftX = Math.sin(frame * 0.055 + blinkOffset * 0.1) * (isTalking ? 2.5 : 1.5);
  const bodyLean = isTalking
    ? Math.sin(frame * 0.11) * (mood === "panic" ? 2.6 : 1.6)
    : Math.sin(frame * 0.05) * 0.6;
  const headTilt = isTalking
    ? Math.sin(frame * 0.14 - 0.5) * (mood === "panic" ? 3.8 : 2.4)
    : Math.sin(frame * 0.06) * 0.9;
  const listenerNodY = !isTalking && mood === "normal" ? Math.sin(frame * 0.16) * 2.4 : 0;
  const talkHeadY = isTalking ? Math.sin(frame * 0.32) * -2.4 : 0;
  const browBounce = isTalking ? Math.abs(Math.sin(frame * 0.22)) * -3 : 0;

  // Phoneme / vowel-synced viseme + audio-reactive mouth cycle
  const amp = audioLevel !== undefined ? Math.max(0, Math.min(1, audioLevel)) : isTalking ? 0.5 : 0;
  type VisemeType = "closed" | "A" | "IE" | "O" | "U" | "FV" | "MID";
  let viseme: VisemeType = "closed";
  if (isTalking) {
    const cleanW = (activeWord || "").toLowerCase().replace(/[^a-z]/g, "");
    if (cleanW.length > 0) {
      const chIdx = Math.min(cleanW.length - 1, Math.max(0, Math.floor(wordProgress * cleanW.length)));
      const ch = cleanW[chIdx];
      if ("mbp".includes(ch) && amp < 0.35) viseme = "closed";
      else if (ch === "a") viseme = "A";
      else if ("iecszy".includes(ch)) viseme = "IE";
      else if (ch === "o") viseme = "O";
      else if ("uw".includes(ch)) viseme = "U";
      else if ("fv".includes(ch)) viseme = "FV";
      else viseme = amp > 0.45 ? "A" : "MID";
    } else {
      const ph = audioLevel !== undefined
        ? (amp > 0.50 ? 1 : amp > 0.24 ? 2 : amp > 0.06 ? 3 : 0)
        : (Math.floor(frame / 2.5) % 4);
      viseme = ph === 1 ? "A" : ph === 2 ? "O" : ph === 3 ? "IE" : "closed";
    }
  }
  // Subtle, controlled beat gesture (no wild flailing)
  const idleDriftY = Math.sin(frame * 0.08) * 1.5;
  const talkBeatY = isTalking ? Math.sin(frame * 0.15) * (mood === "panic" ? 5.5 : 3.5) : idleDriftY;
  const talkBeatX = isTalking ? Math.cos(frame * 0.12) * 2.2 : 0;
  const sweatY = (frame * 1.6) % 26;

  // Eye saccades: listener briefly glances toward background/camera every ~3.5s
  const saccadeCycle = (frame + blinkOffset) % 105;
  const saccadeGlance = !isTalking && saccadeCycle >= 78 && saccadeCycle <= 92 ? -4 : 0;
  const baseLookX = lookDir === "left" ? -5 : lookDir === "right" ? 5 : 0;
  const pupilDx = baseLookX + saccadeGlance;

  // 2.5D head parallax shift for facial features
  const faceShiftX = (lookDir === "left" ? -4 : lookDir === "right" ? 4 : 0) + headTilt * 0.55;
  const faceShiftY = listenerNodY;

  const reactionPop =
    reactionIcon !== "none"
      ? spring({
          frame: Math.max(0, sceneLocalFrame),
          fps,
          config: { damping: 10, stiffness: 210, mass: 0.5 },
        })
      : 0;

  const isAngry = mood === "angry";
  const isPanic = mood === "panic";
  const isHappy = mood === "happy";

  const palette =
    character === "dito"
      ? { skin: "#FFF7ED", skinShadow: "#FDBA74", shirt: "#10B981", shirtDark: "#047857", shirtLight: "#6EE7B7", accent: "#F59E0B", hair: "#1E293B" }
      : character === "kael"
      ? { skin: "#F1F5F9", skinShadow: "#94A3B8", shirt: "#1E1B4B", shirtDark: "#0F172A", shirtLight: "#4338CA", accent: "#A855F7", hair: "#0F172A" }
      : character === "sari"
      ? { skin: "#FFF1E6", skinShadow: "#F5C29B", shirt: "#E11D48", shirtDark: "#9F1239", shirtLight: "#FB7185", accent: "#FFF1F2", hair: "#451A03" }
      : { skin: "#FFFFFF", skinShadow: "#CBD5E1", shirt: "#2563EB", shirtDark: "#1D4ED8", shirtLight: "#60A5FA", accent: "#FACC15", hair: "#111827" };
  const gid = `${character}_${isMirrored ? "R" : "L"}`;

  // Smoothly interpolate between prevPose and current pose
  const tPose = Math.max(0, Math.min(1, poseBlend));
  const fromCoords = POSE_COORDS[prevPose || pose] || POSE_COORDS.idle;
  const toCoords = POSE_COORDS[pose] || POSE_COORDS.idle;

  const hasHandProp = prop === "coffee" || prop === "phone" || prop === "money";

  // Left hand steadily holds prop at chest height when holding coffee/phone/money
  const targetLx = hasHandProp ? 76 : toCoords.lx;
  const targetLy = hasHandProp ? 304 : toCoords.ly;
  const targetLEx = hasHandProp ? 68 : toCoords.lEx;
  const targetLEy = hasHandProp ? 344 : toCoords.lEy;

  const fromLx = hasHandProp ? 76 : fromCoords.lx;
  const fromLy = hasHandProp ? 304 : fromCoords.ly;
  const fromLEx = hasHandProp ? 68 : fromCoords.lEx;
  const fromLEy = hasHandProp ? 344 : fromCoords.lEy;

  const leftHand = {
    x: lerp(fromLx, targetLx, tPose),
    y: lerp(fromLy, targetLy, tPose) + (hasHandProp ? idleDriftY * 0.6 : idleDriftY),
  };
  const leftElbow = {
    x: lerp(fromLEx, targetLEx, tPose),
    y: lerp(fromLEy, targetLEy, tPose) + idleDriftY * 0.4,
  };

  const rightHand = {
    x: lerp(fromCoords.rx, toCoords.rx, tPose) + (pose === "facepalm" ? 0 : talkBeatX),
    y: lerp(fromCoords.ry, toCoords.ry, tPose) + (pose === "facepalm" ? idleDriftY * 0.4 : talkBeatY),
  };
  const rightElbow = {
    x: lerp(fromCoords.rEx, toCoords.rEx, tPose) + talkBeatX * 0.4,
    y: lerp(fromCoords.rEy, toCoords.rEy, tPose) + talkBeatY * 0.4,
  };

  const leftArmD = `M 112,295 Q ${leftElbow.x},${leftElbow.y} ${leftHand.x},${leftHand.y}`;
  const rightArmD = `M 268,295 Q ${rightElbow.x},${rightElbow.y} ${rightHand.x},${rightHand.y}`;

  const effSx = squashX - breathY * 0.5;
  const effSy = squashY + breathY;

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <svg width={380 * scale} height={500 * scale} viewBox="0 0 380 500">
        {is3D && (
          <defs>
            <radialGradient id={`head3d_${gid}`} cx="36%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="58%" stopColor={palette.skin} />
              <stop offset="100%" stopColor={palette.skinShadow} />
            </radialGradient>
            <linearGradient id={`torso3d_${gid}`} x1="15%" y1="0%" x2="88%" y2="100%">
              <stop offset="0%" stopColor={palette.shirtLight} />
              <stop offset="48%" stopColor={palette.shirt} />
              <stop offset="100%" stopColor={palette.shirtDark} />
            </linearGradient>
            <radialGradient id={`cap3d_${gid}`} cx="35%" cy="25%" r="72%">
              <stop offset="0%" stopColor="#FCA5A5" />
              <stop offset="45%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
          </defs>
        )}
        {/* Ground Shadow */}
        <ellipse cx="190" cy="468" rx={95 * effSx} ry="18" fill="rgba(0,0,0,0.22)" />

        {/* Squash & Stretch + Torso Lean Group anchored at feet */}
        <g transform={`translate(${190 + weightShiftX}, 468) rotate(${bodyLean}) scale(${effSx}, ${effSy}) translate(-190, -468)`}>
          {/* Sari's Long Back Hair (Drawn BEHIND Torso & Head) */}
          {character === "sari" && (
            <path
              d="M 96,175 C 84,240 88,295 106,332 L 274,332 C 292,295 296,240 284,175 Z"
              fill={palette.hair}
              stroke="#0F172A"
              strokeWidth="6"
              strokeLinejoin="round"
            />
          )}

          {/* Pants & Sneakers */}
          <g>
            <rect x="132" y="425" width="44" height="44" rx="10" fill="#1E293B" stroke="#0F172A" strokeWidth="5" />
            <rect x="204" y="425" width="44" height="44" rx="10" fill="#1E293B" stroke="#0F172A" strokeWidth="5" />
            <ellipse cx="152" cy="468" rx="28" ry="11" fill="#F8FAFC" stroke="#0F172A" strokeWidth="4.5" />
            <ellipse cx="228" cy="468" rx="28" ry="11" fill="#F8FAFC" stroke="#0F172A" strokeWidth="4.5" />
          </g>

          {/* Torso / Hoodie with Shoulders & Cel-Shading */}
          <path
            d="M 106,276 Q 190,252 274,276 L 284,434 Q 190,446 96,434 Z"
            fill={is3D ? `url(#torso3d_${gid})` : palette.shirt}
            stroke="#0F172A"
            strokeWidth={is3D ? "5" : "7"}
            strokeLinejoin="round"
          />
          <path d="M 104,400 Q 190,414 276,400 L 278,430 Q 190,440 102,430 Z" fill={palette.shirtDark} opacity="0.45" />
          {/* Neck & Chin Shadow */}
          <path d="M 168,242 L 164,282 Q 190,296 216,282 L 212,242 Z" fill={palette.skin} stroke="#0F172A" strokeWidth="5" />
          <path d="M 168,246 Q 190,266 212,246 L 213,262 Q 190,276 167,262 Z" fill={palette.skinShadow} />
          <path d="M 152,272 Q 190,308 228,272" fill="none" stroke={palette.accent} strokeWidth="6" strokeLinecap="round" />
          {is3D && (
            <ellipse cx="190" cy="268" rx="54" ry="15" fill="rgba(0,0,0,0.32)" />
          )}
          <path d="M 135,380 L 245,380 L 255,435 L 125,435 Z" fill="rgba(0,0,0,0.14)" stroke="#0F172A" strokeWidth="5" strokeLinejoin="round" />
          <line x1="168" y1="275" x2="165" y2="330" stroke={palette.accent} strokeWidth="6" strokeLinecap="round" />
          <line x1="212" y1="275" x2="215" y2="330" stroke={palette.accent} strokeWidth="6" strokeLinecap="round" />

          {/* Left Arm & 5-Finger Hand */}
          <path d={leftArmD} fill="none" stroke="#0F172A" strokeWidth="18" strokeLinecap="round" />
          <path d={leftArmD} fill="none" stroke={palette.shirt} strokeWidth="10" strokeLinecap="round" />
          <g transform={`translate(${leftHand.x}, ${leftHand.y}) rotate(${pose === "shrug" ? -16 : 10})`}>
            <path d="M -8,1 C -17,-3 -19,-11 -12,-14 C -8,-15 -5,-9 -5,-3" fill={palette.skin} stroke="#0F172A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M -6,-7 L -8,-23 C -8,-26 -3,-26 -3,-23 L -2,-7" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M -2,-8 L -2,-26 C -2,-29 3,-29 3,-26 L 3,-8" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M 3,-7 L 5,-23 C 5,-26 10,-25 10,-22 L 8,-6" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M 8,-4 L 11,-17 C 11,-20 16,-19 15,-15 L 11,-2" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M -9,-6 C -11,4 -8,12 0,13 C 8,13 12,6 11,-3 C 5,-8 -4,-9 -9,-6 Z" fill={palette.skin} stroke="#0F172A" strokeWidth="3.2" strokeLinejoin="round" />
          </g>

          {/* Right Arm & 5-Finger Expressive Hand */}
          <path d={rightArmD} fill="none" stroke="#0F172A" strokeWidth="18" strokeLinecap="round" />
          <path d={rightArmD} fill="none" stroke={palette.shirt} strokeWidth="10" strokeLinecap="round" />
          {pose === "point" ? (
            <g transform={`translate(${rightHand.x}, ${rightHand.y}) rotate(22) scale(-1, 1)`}>
              <path d="M -10,-7 C -12,2 -9,11 -2,13 C 6,14 11,9 11,1 C 11,-6 6,-11 -2,-11 Z" fill={palette.skin} stroke="#0F172A" strokeWidth="3.2" strokeLinejoin="round" />
              <path d="M -4,-8 L -6,-27 C -6,-31 1,-31 2,-27 L 3,-7 Z" fill={palette.skin} stroke="#0F172A" strokeWidth="3.2" strokeLinejoin="round" />
              <path d="M -9,-3 C -15,-5 -16,3 -9,6" fill={palette.skinShadow} stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
              <rect x="2" y="-5" width="6" height="10" rx="3" fill={palette.skinShadow} stroke="#0F172A" strokeWidth="2.5" />
              <rect x="7" y="-2" width="5.5" height="9" rx="2.5" fill={palette.skinShadow} stroke="#0F172A" strokeWidth="2.5" />
            </g>
          ) : (
            <g transform={`translate(${rightHand.x}, ${rightHand.y}) rotate(${pose === "shrug" ? 18 : -14}) scale(-1, 1)`}>
              <path d="M -8,1 C -17,-3 -19,-11 -12,-14 C -8,-15 -5,-9 -5,-3" fill={palette.skin} stroke="#0F172A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M -6,-7 L -8,-24 C -8,-27 -3,-27 -3,-24 L -2,-7" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
              <path d="M -2,-8 L -2,-27 C -2,-30 3,-30 3,-27 L 3,-8" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
              <path d="M 3,-7 L 5,-24 C 5,-27 10,-26 10,-23 L 8,-6" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
              <path d="M 8,-4 L 11,-18 C 11,-21 16,-20 15,-16 L 11,-2" fill={palette.skin} stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
              <path d="M -9,-6 C -11,4 -8,12 0,13 C 8,13 12,6 11,-3 C 5,-8 -4,-9 -9,-6 Z" fill={palette.skin} stroke="#0F172A" strokeWidth="3.2" strokeLinejoin="round" />
            </g>
          )}

          {/* Contextual Props (held steadily in left hand so right hand can gesture freely) */}
          {prop === "phone" && (
            <g transform={`translate(${leftHand.x - 22}, ${leftHand.y - 60}) rotate(-8)`}>
              <rect x="0" y="0" width="44" height="72" rx="8" fill="#0F172A" stroke="#38BDF8" strokeWidth="4" />
              <rect x="6" y="8" width="32" height="50" rx="4" fill="#1E293B" />
              <circle cx="22" cy="64" r="3" fill="#38BDF8" />
            </g>
          )}
          {prop === "money" && (
            <g transform={`translate(${leftHand.x - 32}, ${leftHand.y - 38}) rotate(-10)`}>
              <rect x="0" y="0" width="66" height="36" rx="6" fill="#22C55E" stroke="#0F172A" strokeWidth="4" />
              <circle cx="33" cy="18" r="9" fill="#DCFCE7" />
            </g>
          )}
          {prop === "coffee" && (
            <g transform={`translate(${leftHand.x - 21}, ${leftHand.y - 40})`}>
              {/* Rising hot coffee steam */}
              {[0, 1].map((si) => {
                const sp = ((frame * 1.6 + si * 28 + blinkOffset) % 56) / 56;
                const sy = -4 - sp * 28;
                const sx = 16 + si * 10 + Math.sin(frame * 0.14 + si * 2) * 3;
                return <circle key={si} cx={sx} cy={sy} r={3.5 + sp * 3} fill="rgba(255,255,255,0.65)" opacity={(1 - sp) * 0.7} />;
              })}
              <rect x="0" y="10" width="42" height="46" rx="6" fill="#F8FAFC" stroke="#0F172A" strokeWidth="4" />
              <rect x="-4" y="2" width="50" height="12" rx="4" fill="#78350F" stroke="#0F172A" strokeWidth="4" />
            </g>
          )}

          {/* Expressive Tilting Head Group */}
          <g transform={`translate(0, ${talkHeadY}) rotate(${headTilt}, 190, 260)`}>
            {/* Ears */}
            <ellipse cx="102" cy="178" rx="12" ry="20" fill={palette.skinShadow} stroke="#0F172A" strokeWidth="5" />
            <ellipse cx="278" cy="178" rx="12" ry="20" fill={palette.skinShadow} stroke="#0F172A" strokeWidth="5" />
            <circle
              cx="190"
              cy="175"
              r="88"
              fill={is3D ? `url(#head3d_${gid})` : palette.skin}
              stroke="#0F172A"
              strokeWidth={is3D ? "5" : "7"}
            />
            {/* Cheek Cel-Shade & Soft Blush */}
            <path d="M 106,184 C 110,226 144,256 190,260 C 154,252 124,224 116,184 Z" fill={palette.skinShadow} opacity="0.4" />
            {(isHappy || isTalking) && (
              <>
                <ellipse cx="136" cy="198" rx="12" ry="5" fill="#FB7185" opacity="0.28" />
                <ellipse cx="244" cy="198" rx="12" ry="5" fill="#FB7185" opacity="0.28" />
              </>
            )}
            {is3D && (
              <ellipse cx="162" cy="130" rx="34" ry="16" fill="rgba(255,255,255,0.45)" transform="rotate(-18, 162, 130)" />
            )}

            {character === "raka" && (
              <g>
                <path d="M 105,152 C 110,75 270,75 275,152 Z" fill={is3D ? `url(#cap3d_${gid})` : "#EF4444"} stroke="#0F172A" strokeWidth={is3D ? "5" : "7"} />
                <path d="M 262,142 L 315,148 Q 320,162 270,160 Z" fill="#B91C1C" stroke="#0F172A" strokeWidth={is3D ? "4" : "6"} />
              </g>
            )}
            {character === "dito" && (
              <g>
                <path
                  d="M 105,148 C 102,92 142,66 190,66 C 238,66 278,92 275,148 C 266,124 250,112 234,126 C 222,108 206,104 190,128 C 174,104 158,108 146,126 C 130,112 114,124 105,148 Z"
                  fill={palette.hair}
                  stroke="#0F172A"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <path d="M 145,92 Q 190,78 235,92" fill="none" stroke="#475569" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
              </g>
            )}
            {character === "kael" && (
              <path d="M 96,175 C 96,65 284,65 284,175 L 270,130 Q 190,95 110,130 Z" fill={palette.accent} stroke="#0F172A" strokeWidth="7" />
            )}
            {character === "sari" && (
              <g>
                <path
                  d="M 96,178 C 96,65 284,65 284,178 L 268,136 Q 225,105 190,132 Q 155,105 112,136 Z"
                  fill={palette.hair}
                  stroke="#0F172A"
                  strokeWidth="6.5"
                  strokeLinejoin="round"
                />
                <circle cx="102" cy="196" r="5" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" />
                <circle cx="278" cy="196" r="5" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" />
              </g>
            )}

            {/* Studio Podcast Headphones */}
            {hasHeadphones && (
              <g>
                <path d="M 98,165 C 98,58 282,58 282,165" fill="none" stroke="#1E293B" strokeWidth="14" strokeLinecap="round" />
                <path d="M 98,165 C 98,58 282,58 282,165" fill="none" stroke="#00DFD8" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
                <rect x="86" y="148" width="24" height="48" rx="10" fill="#0F172A" stroke="#00DFD8" strokeWidth="4" />
                <rect x="270" y="148" width="24" height="48" rx="10" fill="#0F172A" stroke="#00DFD8" strokeWidth="4" />
              </g>
            )}

            {/* 2.5D Facial Features Group (shifts with head turn & listener nod) */}
            <g transform={`translate(${faceShiftX}, ${faceShiftY})`}>
            {/* Eyes with Cartoon Expressions & Eye-Tracking */}
            {isBlinking ? (
              <>
                <line x1="140" y1="168" x2="172" y2="168" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
                <line x1="208" y1="168" x2="240" y2="168" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              </>
            ) : pose === "facepalm" ? (
              /* Cringe / Panic >< Eyes */
              <g stroke="#0F172A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <path d="M 142,158 L 168,168 L 142,178" />
                <path d="M 238,158 L 212,168 L 238,178" />
              </g>
            ) : pose === "shrug" && !isPanic && !isAngry ? (
              /* Deadpan / Skeptical Half-Lidded Eyes */
              <>
                <circle cx="156" cy="168" r="17" fill="#FFFFFF" stroke="#0F172A" strokeWidth="5" />
                <circle cx="224" cy="168" r="17" fill="#FFFFFF" stroke="#0F172A" strokeWidth="5" />
                <circle cx={156 + pupilDx} cy="171" r="7" fill="#0F172A" />
                <circle cx={224 + pupilDx} cy="171" r="7" fill="#0F172A" />
                <rect x="134" y="148" width="44" height="17" fill={palette.skin} />
                <rect x="202" y="148" width="44" height="17" fill={palette.skin} />
                <line x1="136" y1="165" x2="176" y2="165" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
                <line x1="204" y1="165" x2="244" y2="165" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="156" cy="168" r={isPanic ? 21 : 17} fill="#FFFFFF" stroke="#0F172A" strokeWidth="5" />
                <circle cx="224" cy="168" r={isPanic ? 21 : 17} fill="#FFFFFF" stroke="#0F172A" strokeWidth="5" />
                <circle cx={156 + pupilDx} cy={168} r={isPanic ? 6 : 8} fill="#0F172A" />
                <circle cx={224 + pupilDx} cy={168} r={isPanic ? 6 : 8} fill="#0F172A" />
                {(isHappy || prop === "idea") && (
                  <>
                    <circle cx={152 + pupilDx} cy="162" r="4.5" fill="#FFFFFF" />
                    <circle cx={220 + pupilDx} cy="162" r="4.5" fill="#FFFFFF" />
                  </>
                )}
              </>
            )}

            {character === "dito" && (
              <g>
                <circle cx="156" cy="168" r="24" fill="none" stroke="#0F172A" strokeWidth="5" />
                <circle cx="224" cy="168" r="24" fill="none" stroke="#0F172A" strokeWidth="5" />
                <line x1="180" y1="168" x2="200" y2="168" stroke="#0F172A" strokeWidth="5" />
              </g>
            )}

            {character === "kael" && (
              <g opacity="0.88">
                <rect x="128" y="148" width="54" height="32" rx="8" fill="#0F172A" stroke="#E9D5FF" strokeWidth="3" />
                <rect x="198" y="148" width="54" height="32" rx="8" fill="#0F172A" stroke="#E9D5FF" strokeWidth="3" />
                <line x1="182" y1="162" x2="198" y2="162" stroke="#E9D5FF" strokeWidth="4" />
              </g>
            )}

            {/* Eyebrows with animated bounce */}
            <line
              x1="136" y1={(isAngry ? 136 : isPanic ? 128 : 138) + browBounce}
              x2="174" y2={(isAngry ? 148 : isPanic ? 134 : 138) + browBounce}
              stroke="#0F172A" strokeWidth="6" strokeLinecap="round"
            />
            <line
              x1="206" y1={(isAngry ? 148 : isPanic ? 134 : 138) + browBounce}
              x2="244" y2={(isAngry ? 136 : isPanic ? 128 : 138) + browBounce}
              stroke="#0F172A" strokeWidth="6" strokeLinecap="round"
            />

            {/* Phoneme-Synced Mouth with Teeth & Tongue */}
            {viseme === "A" ? (
              <g>
                <path
                  d={`M 168,210 Q 190,208 212,210 Q 214,${isPanic ? 238 : 233} 190,${isPanic ? 240 : 235} Q 166,${isPanic ? 238 : 233} 168,210 Z`}
                  fill="#7F1D1D"
                  stroke="#0F172A"
                  strokeWidth="4.5"
                  strokeLinejoin="round"
                />
                <path d="M 173,211 L 207,211 L 205,217 Q 190,218 175,217 Z" fill="#FFFFFF" />
                <ellipse cx="190" cy={isPanic ? 232 : 228} rx="11" ry="5" fill="#FB7185" />
              </g>
            ) : viseme === "IE" ? (
              <g>
                <rect x="167" y="210" width="46" height="15" rx="7" fill="#7F1D1D" stroke="#0F172A" strokeWidth="4.5" />
                <path d="M 171,212 L 209,212 L 207,217 L 173,217 Z" fill="#FFFFFF" />
                <path d="M 174,221 L 206,221 L 204,224 L 176,224 Z" fill="#F8FAFC" opacity="0.88" />
              </g>
            ) : viseme === "O" ? (
              <g>
                <ellipse cx="190" cy="219" rx="11.5" ry={isPanic ? 15 : 13} fill="#7F1D1D" stroke="#0F172A" strokeWidth="4.5" />
                <path d="M 183,209 Q 190,208 197,209 L 195,213 L 185,213 Z" fill="#FFFFFF" />
              </g>
            ) : viseme === "U" ? (
              <ellipse cx="190" cy="219" rx="8" ry="9.5" fill="#7F1D1D" stroke="#0F172A" strokeWidth="4.5" />
            ) : viseme === "FV" ? (
              <g>
                <rect x="172" y="212" width="36" height="10" rx="5" fill="#7F1D1D" stroke="#0F172A" strokeWidth="4" />
                <path d="M 175,213 L 205,213 L 203,218 L 177,218 Z" fill="#FFFFFF" />
              </g>
            ) : viseme === "MID" ? (
              <g>
                <ellipse cx="190" cy="218" rx="16" ry="10.5" fill="#7F1D1D" stroke="#0F172A" strokeWidth="4.5" />
                <path d="M 178,211 L 202,211 L 200,215 L 180,215 Z" fill="#FFFFFF" />
                <ellipse cx="190" cy="224" rx="8" ry="3.5" fill="#FB7185" />
              </g>
            ) : isHappy ? (
              <path d="M 168,214 Q 190,234 212,214" fill="none" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            ) : isAngry ? (
              <path d="M 170,224 Q 190,210 210,224" fill="none" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            ) : (
              <line x1="174" y1="218" x2="206" y2="218" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            )}
            </g>

            {isPanic && (
              <path
                d={`M 262,${120 + sweatY} Q 274,${140 + sweatY} 262,${150 + sweatY} Q 250,${140 + sweatY} 262,${120 + sweatY} Z`}
                fill="#38BDF8" stroke="#0F172A" strokeWidth="3"
              />
            )}

            {isAngry && (
              <g transform="translate(248, 102)" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" fill="none">
                <path d="M 0,10 Q 10,10 10,0" />
                <path d="M 22,0 Q 22,10 32,10" />
                <path d="M 0,22 Q 10,22 10,32" />
                <path d="M 22,32 Q 22,22 32,22" />
              </g>
            )}

            {prop === "idea" && (
              <g transform={`translate(170, ${22 + idleDriftY * 1.5})`}>
                <circle cx="20" cy="20" r="18" fill="#FDE047" stroke="#0F172A" strokeWidth="4" />
                <rect x="13" y="36" width="14" height="8" rx="3" fill="#94A3B8" stroke="#0F172A" strokeWidth="3" />
              </g>
            )}
          </g>
        </g>

        {/* Floating Comic Reaction Callout (Spring Pop-in) */}
        {reactionIcon !== "none" && (
          <g transform={`translate(315, ${78 + Math.sin(frame * 0.28) * 4}) scale(${reactionPop}) translate(-30, -30)`}>
            <circle cx="30" cy="30" r="28" fill="#FEF08A" stroke="#0F172A" strokeWidth="5" />
            <text
              x="30"
              y="42"
              textAnchor="middle"
              fontSize="34"
              fontWeight="900"
              fill="#DC2626"
              fontFamily="sans-serif"
              transform={isMirrored ? "translate(60, 0) scale(-1, 1)" : undefined}
            >
              {reactionIcon}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
