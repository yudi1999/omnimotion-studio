import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { PodtoonCharacterV2 } from "./PodtoonCharacterV2";
import type { PodtoonCharId, PodtoonPose, PodtoonReaction } from "./PodtoonCharacter";
import type { PodtoonStudioTheme } from "./PodtoonStudio";
import type { StudioMood, StudioProp } from "./StudioCharacter";

export interface PodtoonStudioV2Props {
  title: string;
  dialog?: string;
  overlayText?: string;
  leftChar: PodtoonCharId;
  rightChar: PodtoonCharId | null;
  isLeftSpeaking: boolean;
  speakerMood: StudioMood;
  leftPose: PodtoonPose;
  rightPose: PodtoonPose;
  isSpeakingNow: boolean;
  audioLevel?: number;
  activeWord?: string;
  wordProgress?: number;
  listenerReaction?: PodtoonReaction;
  speakerLookDir?: "center" | "left" | "right";
  bothLookCenter?: boolean;
  cameraMode: "medium" | "closeup" | "dramatic_zoom";
  studioTheme?: PodtoonStudioTheme;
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

const extractBubbleHeadline = (overlayText?: string, dialog?: string): string => {
  const ov = (overlayText || "").trim();
  if (ov && /\d/.test(ov)) return ov.toUpperCase().slice(0, 22);
  const d = dialog || "";
  const rp = d.match(/Rp\s*[\d.,]+(?:\s*(?:juta|miliar|triliun|ribu|rb|jt|m|t))?/i);
  if (rp) return `${rp[0].toUpperCase()} / USD`.slice(0, 22);
  const pct = d.match(/\d+(?:[.,]\d+)?\s*%/);
  if (pct) return `${pct[0]} DATA`;
  if (ov) return ov.toUpperCase().slice(0, 22);
  return "BREAKING NEWS";
};

export const PodtoonStudioV2: React.FC<PodtoonStudioV2Props> = ({
  dialog,
  overlayText,
  leftChar,
  rightChar,
  isLeftSpeaking,
  speakerMood,
  leftPose,
  rightPose,
  isSpeakingNow,
  audioLevel = 0,
  activeWord = "",
  wordProgress = 0,
  listenerReaction = "none",
  speakerLookDir = "center",
  bothLookCenter = false,
  studioTheme = "futuristic",
  channelName = "PODKABAR",
  focusPanX,
  camScale,
  camY = 0,
  handheldX = 0,
  handheldY = 0,
  emphasisFrame = 0,
  spotlightAmount = 0,
  shakeX,
  shakeY,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isLandscape = width > height;
  const f30 = frame * (30 / fps);

  const stageW = isLandscape ? 1920 : 1080;
  const stageH = isLandscape ? 1080 : 1920;

  const cyanGlow = studioTheme === "warm" ? "#F59E0B" : "#00E5FF";
  const goldGlow = studioTheme === "neon" ? "#E879F9" : "#FFD700";

  const leftActive = isSpeakingNow && isLeftSpeaking;
  const rightActive = isSpeakingNow && !isLeftSpeaking;
  const bubbleMetric = extractBubbleHeadline(overlayText, dialog);
  const pulseDot = 0.55 + Math.abs(Math.sin(f30 * 0.25)) * 0.45;
  const bubbleFloat = Math.sin(f30 * 0.08) * 5;

  const charY = isLandscape ? 430 : 770;
  const leftX = isLandscape ? 635 : 320;
  const rightX = isLandscape ? 1285 : 760;
  const charScale = isLandscape ? 1.05 : 1.04;
  const deskTopY = isLandscape ? 785 : 1140;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B111E", overflow: "hidden" }}>
      {/* Camera Container */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${shakeX + focusPanX + handheldX}px, ${camY + shakeY + handheldY}px) scale(${camScale})`,
          transformOrigin: "center 56%",
        }}
      >
        {/* Studio Wall + Acoustic Panels + Neon Light Bars */}
        <svg
          width={stageW}
          height={stageH}
          viewBox={`0 0 ${stageW} ${stageH}`}
          style={{ position: "absolute", inset: 0 }}
        >
          <defs>
            <linearGradient id="v2Wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090D16" />
              <stop offset="60%" stopColor="#131C31" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <radialGradient id="v2Spot" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor={cyanGlow} stopOpacity="0.16" />
              <stop offset="100%" stopColor="#090D16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={stageW} height={stageH} fill="url(#v2Wall)" />
          <rect width={stageW} height={stageH} fill="url(#v2Spot)" />

          {/* Acoustic Ribbed Wall Panels */}
          {Array.from({ length: isLandscape ? 26 : 16 }).map((_, idx) => {
            const px = idx * (stageW / (isLandscape ? 26 : 16));
            return (
              <rect
                key={idx}
                x={px + 6}
                y={0}
                width={stageW / (isLandscape ? 26 : 16) - 12}
                height={deskTopY}
                rx="6"
                fill="rgba(255,255,255,0.025)"
              />
            );
          })}

          {/* Left Neon Light Bar (Cyan) */}
          <rect x={isLandscape ? 160 : 54} y={140} width="16" height={deskTopY - 220} rx="8" fill={cyanGlow} opacity="0.92" />
          <rect x={isLandscape ? 152 : 46} y={132} width="32" height={deskTopY - 204} rx="16" fill={cyanGlow} opacity="0.2" />

          {/* Right Neon Light Bar (Gold) */}
          <rect x={stageW - (isLandscape ? 176 : 70)} y={140} width="16" height={deskTopY - 220} rx="8" fill={goldGlow} opacity="0.92" />
          <rect x={stageW - (isLandscape ? 184 : 78)} y={132} width="32" height={deskTopY - 204} rx="16" fill={goldGlow} opacity="0.2" />

          {/* Center Studio Plaque */}
          <g transform={`translate(${stageW / 2}, ${isLandscape ? 185 : 475})`}>
            <rect
              x="-170"
              y="-34"
              width="340"
              height="68"
              rx="14"
              fill="#0F172A"
              stroke={cyanGlow}
              strokeWidth="4"
            />
            <text
              x="0"
              y="10"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="30"
              fontWeight="900"
              fontFamily="'Impact', 'Arial Black', sans-serif"
              letterSpacing="3"
            >
              {channelName.toUpperCase()}
            </text>
          </g>
        </svg>

        {/* Left Host (e.g. Raka) */}
        <div
          style={{
            position: "absolute",
            left: leftX,
            top: charY,
            transform: "translateX(-50%)",
            filter: !isLeftSpeaking && spotlightAmount > 0.05 ? `brightness(${1 - spotlightAmount * 0.42})` : "none",
            zIndex: isLeftSpeaking ? 24 : 20,
          }}
        >
          <PodtoonCharacterV2
            character={leftChar}
            mood={isLeftSpeaking ? speakerMood : "normal"}
            pose={leftPose}
            isTalking={leftActive}
            isListener={!isLeftSpeaking}
            audioLevel={audioLevel}
            activeWord={isLeftSpeaking ? activeWord : ""}
            wordProgress={isLeftSpeaking ? wordProgress : 0}
            reaction={!isLeftSpeaking ? listenerReaction : "none"}
            lookDir={bothLookCenter ? "center" : isLeftSpeaking ? speakerLookDir : "right"}
            scale={charScale}
            emphasisFrame={emphasisFrame}
          />
        </div>

        {/* Right Host (e.g. Dimas) */}
        {rightChar && (
          <div
            style={{
              position: "absolute",
              left: rightX,
              top: charY,
              transform: "translateX(-50%)",
              filter: isLeftSpeaking && spotlightAmount > 0.05 ? `brightness(${1 - spotlightAmount * 0.42})` : "none",
              zIndex: !isLeftSpeaking ? 24 : 20,
            }}
          >
            <div style={{ transform: "scaleX(-1)" }}>
              <PodtoonCharacterV2
                character={rightChar}
                mood={!isLeftSpeaking ? speakerMood : "normal"}
                pose={rightPose}
                isTalking={rightActive}
                isListener={isLeftSpeaking}
                audioLevel={audioLevel}
                activeWord={!isLeftSpeaking ? activeWord : ""}
                wordProgress={!isLeftSpeaking ? wordProgress : 0}
                reaction={isLeftSpeaking ? listenerReaction : "none"}
                lookDir={bothLookCenter ? "center" : !isLeftSpeaking ? speakerLookDir : "right"}
                scale={charScale}
                isMirrored
                emphasisFrame={emphasisFrame}
              />
            </div>
          </div>
        )}

        {/* Podcast Desk + Boom Arm Mics + Props */}
        <svg
          width={stageW}
          height={stageH - deskTopY}
          viewBox={`0 0 ${stageW} ${stageH - deskTopY}`}
          style={{ position: "absolute", left: 0, top: deskTopY, zIndex: 30, overflow: "visible" }}
        >
          {/* Left Boom Arm Mic */}
          <path
            d={`M ${leftX - 180},20 L ${leftX - 75},-95 L ${leftX - 15},-75`}
            fill="none"
            stroke="#334155"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x={leftX - 28}
            y={-96}
            width="28"
            height="48"
            rx="10"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="4"
            transform={`rotate(-18, ${leftX - 14}, -72)`}
          />

          {/* Right Boom Arm Mic */}
          {rightChar && (
            <g>
              <path
                d={`M ${rightX + 180},20 L ${rightX + 75},-95 L ${rightX + 15},-75`}
                fill="none"
                stroke="#334155"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x={rightX}
                y={-96}
                width="28"
                height="48"
                rx="10"
                fill="#1E293B"
                stroke="#0F172A"
                strokeWidth="4"
                transform={`rotate(18, ${rightX + 14}, -72)`}
              />
            </g>
          )}

          {/* Coffee Mug */}
          <g transform={`translate(${stageW / 2 - 42}, -42)`}>
            <rect x="0" y="0" width="38" height="42" rx="8" fill="#F8FAFC" stroke="#0F172A" strokeWidth="4" />
            <path d="M 38,10 Q 52,10 52,22 Q 52,32 38,32" fill="none" stroke="#0F172A" strokeWidth="4" />
          </g>

          {/* Main Desk Surface */}
          <rect
            x={isLandscape ? 210 : 30}
            y="0"
            width={stageW - (isLandscape ? 420 : 60)}
            height="38"
            rx="12"
            fill="#334155"
            stroke="#0F172A"
            strokeWidth="5"
          />
          <rect
            x={isLandscape ? 235 : 50}
            y="38"
            width={stageW - (isLandscape ? 470 : 100)}
            height={stageH - deskTopY - 38}
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="5"
          />
        </svg>

        {/* Top Floating Speech-Bubble Card ("LIVE PODCAST" + Trend Arrow + Metric) */}
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 28 : 165,
            left: "50%",
            transform: `translate(-50%, ${bubbleFloat}px)`,
            zIndex: 42,
            background: "#FFFFFF",
            border: "5px solid #0F172A",
            borderRadius: 24,
            padding: isLandscape ? "12px 26px" : "16px 28px",
            boxShadow: "0 12px 0 #0F172A",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            minWidth: isLandscape ? 360 : 440,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                backgroundColor: "#EF4444",
                opacity: pulseDot,
              }}
            />
            <span
              style={{
                fontSize: isLandscape ? 18 : 20,
                fontWeight: 900,
                color: "#0F172A",
                letterSpacing: 1.5,
                fontFamily: "'Arial Black', sans-serif",
              }}
            >
              LIVE PODCAST
            </span>
            <svg width="28" height="22" viewBox="0 0 28 22">
              <path d="M 2,18 L 10,10 L 16,14 L 26,3" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 19,3 L 26,3 L 26,10" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div
            style={{
              fontSize: isLandscape ? 28 : 34,
              fontWeight: 900,
              color: "#DC2626",
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              letterSpacing: 1,
              lineHeight: 1.05,
            }}
          >
            {bubbleMetric}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
