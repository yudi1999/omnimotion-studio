import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { PodtoonCharId, PodtoonPose, PodtoonReaction } from "./PodtoonCharacter";
import type { StudioMood } from "./StudioCharacter";

interface PodtoonCharacterV2Props {
  character: PodtoonCharId;
  mood?: StudioMood;
  pose?: PodtoonPose;
  isTalking?: boolean;
  isListener?: boolean;
  audioLevel?: number;
  hasHeadphones?: boolean;
  reaction?: PodtoonReaction;
  lookDir?: "center" | "left" | "right";
  scale?: number;
  isMirrored?: boolean;
  emphasisFrame?: number;
  activeWord?: string;
  wordProgress?: number;
}

const V2_PALETTES: Record<
  PodtoonCharId,
  {
    skin: string;
    skinShade: string;
    shirt: string;
    shirtShade: string;
    collar: string;
    hair: string;
    capColor?: string;
    capVisor?: string;
    glasses?: boolean;
    headphoneAccent: string;
  }
> = {
  raka: {
    skin: "#FFCC80",
    skinShade: "#E8A85C",
    shirt: "#1E88E5",
    shirtShade: "#1565C0",
    collar: "#FFD54F",
    hair: "#1E293B",
    capColor: "#D32F2F",
    capVisor: "#B71C1C",
    headphoneAccent: "#FF5252",
  },
  dimas: {
    skin: "#FFD18C",
    skinShade: "#E6AD60",
    shirt: "#43A047",
    shirtShade: "#2E7D32",
    collar: "#A5D6A7",
    hair: "#0F172A",
    headphoneAccent: "#00E5FF",
  },
  dito: {
    skin: "#FFD18C",
    skinShade: "#E6AD60",
    shirt: "#00ACC1",
    shirtShade: "#00838F",
    collar: "#FFF59D",
    hair: "#1E293B",
    glasses: true,
    headphoneAccent: "#FFD700",
  },
  kael: {
    skin: "#F5C696",
    skinShade: "#D69E68",
    shirt: "#3949AB",
    shirtShade: "#283593",
    collar: "#CE93D8",
    hair: "#7B1FA2",
    glasses: true,
    headphoneAccent: "#E040FB",
  },
  sari: {
    skin: "#FFE0B2",
    skinShade: "#E6B87A",
    shirt: "#E91E63",
    shirtShade: "#AD1457",
    collar: "#FCE4EC",
    hair: "#4E342E",
    headphoneAccent: "#FF80AB",
  },
};

export const PodtoonCharacterV2: React.FC<PodtoonCharacterV2Props> = ({
  character,
  mood = "normal",
  pose = "idle",
  isTalking = false,
  isListener = false,
  audioLevel = 0,
  hasHeadphones = true,
  reaction = "none",
  lookDir = "center",
  scale = 1,
  isMirrored = false,
  emphasisFrame = 0,
  activeWord = "",
  wordProgress = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pal = V2_PALETTES[character] || V2_PALETTES.raka;
  const f30 = frame * (30 / fps);

  const talkEnergy = isTalking ? Math.max(0.25, Math.min(1, audioLevel * 1.45)) : 0;
  const cleanW = (activeWord || "").toLowerCase().replace(/[^a-z]/g, "");
  const vChar = cleanW.length > 0 ? cleanW[Math.min(cleanW.length - 1, Math.floor(Math.max(0, Math.min(0.99, wordProgress)) * cleanW.length))] : "";
  const vowelOpenMult = vChar === "a" ? 1.25 : vChar === "o" || vChar === "u" ? 0.95 : vChar === "e" || vChar === "i" ? 0.65 : 1.0;
  const mouthCycle = isTalking ? Math.abs(Math.sin(f30 * 0.65)) * (0.45 + talkEnergy * 0.55) : 0;
  const mouthOpen = isTalking ? (4 + mouthCycle * 18) * vowelOpenMult : mood === "panic" ? 12 : mood === "happy" ? 6 : 0;

  const blinkCycle = Math.floor(f30) % 105;
  const isBlinking = blinkCycle >= 100 && blinkCycle <= 103 && mood !== "panic";

  const headBobY = isTalking
    ? Math.sin(f30 * 0.42) * (2.5 + talkEnergy * 3.5)
    : Math.sin(f30 * 0.09) * 1.8;
  const headTilt = isTalking
    ? Math.sin(f30 * 0.25) * (isMirrored ? -3.5 : 3.5)
    : isListener
      ? Math.sin(f30 * 0.14) * 2.2
      : 0;

  const gestureSpring = spring({
    frame: Math.max(0, emphasisFrame),
    fps,
    config: { damping: 12, stiffness: 180 },
  });
  const armWave = isTalking
    ? Math.sin(f30 * 0.36) * 11 + (gestureSpring - 1) * 8
    : Math.sin(f30 * 0.08) * 2;

  const pupilOffsetX = lookDir === "left" ? -4 : lookDir === "right" ? 4 : 0;
  const outline = "#0F172A";
  const sw = 5;

  const browTilt = mood === "angry" ? 8 : mood === "panic" ? -7 : mood === "happy" ? -4 : 0;
  const isPointing = pose === "point" || character === "dimas" || character === "dito";

  return (
    <div
      style={{
        width: 340,
        height: 440,
        transform: `scale(${scale})`,
        transformOrigin: "bottom center",
        position: "relative",
        pointerEvents: "none",
      }}
    >
      <svg width="340" height="440" viewBox="0 0 340 440" overflow="visible">
        {/* Torso & Shoulders */}
        <g transform={`translate(0, ${headBobY * 0.35})`}>
          <path
            d="M 64,435 L 78,286 Q 92,248 170,248 Q 248,248 262,286 L 276,435 Z"
            fill={pal.shirt}
            stroke={outline}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M 212,256 Q 248,266 260,295 L 272,435 L 226,435 L 216,305 Z"
            fill={pal.shirtShade}
          />
          <path
            d="M 118,252 Q 170,288 222,252 Q 204,236 170,236 Q 136,236 118,252 Z"
            fill={pal.collar}
            stroke={outline}
            strokeWidth={sw - 0.5}
            strokeLinejoin="round"
          />
          {(character === "raka" || character === "dimas") && (
            <g stroke={outline} strokeWidth="3.5" strokeLinecap="round" fill="none">
              <path d="M 148,274 L 144,322" />
              <path d="M 192,274 L 196,322" />
              <circle cx="144" cy="325" r="4" fill={pal.collar} />
              <circle cx="196" cy="325" r="4" fill={pal.collar} />
            </g>
          )}
        </g>

        {/* Expressive Gesture Arm */}
        <g
          transform={`translate(${isMirrored ? 92 : 248}, 306) rotate(${isTalking ? armWave : 4})`}
        >
          <path
            d="M -18,12 L 18,-48 L 44,-36 L 14,28 Z"
            fill={pal.shirt}
            stroke={outline}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {isPointing ? (
            <g transform="translate(30, -52)">
              <path
                d="M -12,18 Q -18,4 -10,-6 L -4,-34 Q 2,-42 8,-34 L 10,-6 Q 24,-2 22,14 Q 18,28 2,28 Q -10,28 -12,18 Z"
                fill={pal.skin}
                stroke={outline}
                strokeWidth={sw - 0.5}
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g transform="translate(32, -52)">
              <path
                d="M -14,20 L -22,-14 Q -24,-22 -16,-22 L -10,-2 L -10,-28 Q -10,-36 -2,-36 L 2,-4 L 6,-30 Q 8,-38 15,-34 L 14,-2 L 22,-20 Q 28,-24 30,-16 L 20,18 Q 10,32 -6,30 Z"
                fill={pal.skin}
                stroke={outline}
                strokeWidth={sw - 0.5}
                strokeLinejoin="round"
              />
            </g>
          )}
        </g>

        {/* Neck */}
        <rect
          x="148"
          y="214"
          width="44"
          height="42"
          rx="14"
          fill={pal.skinShade}
          stroke={outline}
          strokeWidth={sw}
        />

        {/* Head Group */}
        <g transform={`translate(170, 146) rotate(${headTilt}) translate(0, ${headBobY})`}>
          <circle cx="-74" cy="10" r="18" fill={pal.skinShade} stroke={outline} strokeWidth={sw} />
          <circle cx="74" cy="10" r="18" fill={pal.skinShade} stroke={outline} strokeWidth={sw} />

          <path
            d="M -72,-28 Q -76,-88 0,-88 Q 76,-88 72,-28 Q 74,42 42,68 Q 18,84 0,84 Q -18,84 -42,68 Q -74,42 -72,-28 Z"
            fill={pal.skin}
            stroke={outline}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M -40,66 Q 0,88 40,66 Q 16,78 0,78 Q -16,78 -40,66 Z"
            fill={pal.skinShade}
          />

          {!pal.capColor ? (
            <path
              d="M -76,-22 Q -82,-96 0,-102 Q 82,-96 76,-22 Q 62,-56 36,-48 Q 10,-68 -18,-48 Q -48,-62 -76,-22 Z"
              fill={pal.hair}
              stroke={outline}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          ) : (
            <g>
              <path
                d="M -76,-24 Q -76,-98 0,-98 Q 76,-98 76,-24 Z"
                fill={pal.capColor}
                stroke={outline}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              <path d="M 0,-98 Q 16,-62 12,-28" fill="none" stroke={pal.capVisor} strokeWidth="4" />
              <path
                d="M -74,-26 Q 0,-42 96,-18 Q 102,-10 88,-6 Q 10,-22 -74,-18 Z"
                fill={pal.capVisor}
                stroke={outline}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            </g>
          )}

          <g transform="translate(0, -4)">
            {isBlinking ? (
              <g stroke={outline} strokeWidth="5" strokeLinecap="round" fill="none">
                <path d="M -42,0 Q -28,8 -14,0" />
                <path d="M 14,0 Q 28,8 42,0" />
              </g>
            ) : (
              <g>
                <ellipse cx="-28" cy="0" rx="15" ry="18" fill="#FFFFFF" stroke={outline} strokeWidth="4" />
                <circle cx={-28 + pupilOffsetX} cy="1" r="8.5" fill="#0F172A" />
                <circle cx={-31 + pupilOffsetX} cy="-3" r="3.2" fill="#FFFFFF" />
                <ellipse cx="28" cy="0" rx="15" ry="18" fill="#FFFFFF" stroke={outline} strokeWidth="4" />
                <circle cx={28 + pupilOffsetX} cy="1" r="8.5" fill="#0F172A" />
                <circle cx={25 + pupilOffsetX} cy="-3" r="3.2" fill="#FFFFFF" />
              </g>
            )}

            <path
              d="M -46,-26 Q -28,-32 -12,-24"
              fill="none"
              stroke={outline}
              strokeWidth="5.5"
              strokeLinecap="round"
              transform={`rotate(${browTilt}, -28, -26)`}
            />
            <path
              d="M 12,-24 Q 28,-32 46,-26"
              fill="none"
              stroke={outline}
              strokeWidth="5.5"
              strokeLinecap="round"
              transform={`rotate(${-browTilt}, 28, -26)`}
            />

            {pal.glasses && (
              <g fill="none" stroke="#0F172A" strokeWidth="4">
                <rect x="-48" y="-18" width="40" height="36" rx="10" />
                <rect x="8" y="-18" width="40" height="36" rx="10" />
                <line x1="-8" y1="-2" x2="8" y2="-2" />
              </g>
            )}
          </g>

          <path d="M -3,10 Q 5,20 -2,26" fill="none" stroke={outline} strokeWidth="4" strokeLinecap="round" />

          {mouthOpen > 2 ? (
            <g transform="translate(0, 44)">
              <path
                d={`M -20,-4 Q 0,${-4 - mouthOpen * 0.15} 20,-4 Q 20,${mouthOpen} 0,${mouthOpen + 4} Q -20,${mouthOpen} -20,-4 Z`}
                fill="#7F1D1D"
                stroke={outline}
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path d="M -14,-3 L 14,-3 L 12,3 L -12,3 Z" fill="#FFFFFF" />
              {mouthOpen > 8 && <ellipse cx="0" cy={mouthOpen - 2} rx="10" ry="4.5" fill="#FB7185" />}
            </g>
          ) : (
            <path
              d={mood === "happy" ? "M -18,40 Q 0,54 18,40" : "M -16,44 Q 0,47 16,44"}
              fill="none"
              stroke={outline}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}

          {hasHeadphones && (
            <g>
              <path
                d="M -82,-12 Q -84,-108 0,-108 Q 84,-108 82,-12"
                fill="none"
                stroke="#1E293B"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <path
                d="M -82,-12 Q -84,-108 0,-108 Q 84,-108 82,-12"
                fill="none"
                stroke={outline}
                strokeWidth="4"
                strokeLinecap="round"
              />
              <rect x="-92" y="-22" width="24" height="54" rx="11" fill="#334155" stroke={outline} strokeWidth="4.5" />
              <rect x="-86" y="-12" width="10" height="34" rx="5" fill={pal.headphoneAccent} />
              <rect x="68" y="-22" width="24" height="54" rx="11" fill="#334155" stroke={outline} strokeWidth="4.5" />
              <rect x="76" y="-12" width="10" height="34" rx="5" fill={pal.headphoneAccent} />
            </g>
          )}

          {reaction !== "none" && (
            <g transform="translate(76, -86)">
              <circle cx="0" cy="0" r="22" fill="#FFE600" stroke={outline} strokeWidth="4" />
              <text x="0" y="8" textAnchor="middle" fill="#0F172A" fontSize="26" fontWeight="900" fontFamily="sans-serif">
                {reaction === "?" ? "?" : "!"}
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
