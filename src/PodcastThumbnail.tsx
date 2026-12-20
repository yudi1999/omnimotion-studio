import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import type { AnimeStudioProps } from "./AnimeStudio";
import type { PodtoonCharId } from "./components/PodtoonCharacter";
import { PodtoonStudio } from "./components/PodtoonStudio";

const isCast = (c: unknown): c is PodtoonCharId =>
  c === "raka" || c === "dito" || c === "kael" || c === "sari" || c === "dimas";

export const PodcastThumbnail: React.FC<AnimeStudioProps> = ({
  title = "PODKABAR: FAKTA TERBARU",
  scenes = [],
  studioTheme = "futuristic",
  channelName = "PODKABAR",
  watermarkText = "",
}) => {
  const { width, height } = useVideoConfig();
  const isLandscape = width > height;

  const first = scenes[0];
  const leftChar: PodtoonCharId = first && isCast(first.character) ? first.character : "raka";
  const inferredOther = scenes.find((s) => isCast(s.character) && s.character !== leftChar)?.character;
  const rightChar: PodtoonCharId | null =
    first?.coStar && first.coStar !== "none" && first.coStar !== leftChar
      ? first.coStar
      : inferredOther && isCast(inferredOther)
      ? inferredOther
      : "dimas";

  const rawTitle = (title || "PODKABAR")
    .replace(/^@?(PODKABAR|PODCAST\s*RAKA)\s*[:\-]?\s*/i, "")
    .trim()
    .toUpperCase();
  const displayHeadline = rawTitle || "FAKTA TERBARU HARI INI";
  const words = displayHeadline.split(/\s+/).filter(Boolean);
  const splitAt = Math.max(1, Math.ceil(words.length / 2));
  const line1 = words.slice(0, splitAt).join(" ");
  const line2 = words.slice(splitAt).join(" ");
  const chan = (channelName || "PODKABAR").replace(/^@+/, "").toUpperCase().slice(0, 18) || "PODKABAR";

  const studioNode = (
    <PodtoonStudio
      title={title}
      leftChar={leftChar}
      rightChar={rightChar}
      isLeftSpeaking={true}
      speakerMood="panic"
      leftPose="point"
      prevLeftPose="point"
      leftPoseBlend={1}
      rightPose="cheer"
      prevRightPose="cheer"
      rightPoseBlend={1}
      isSpeakingNow={true}
      audioLevel={0.78}
      listenerReaction="!"
      speakerLookDir="center"
      bothLookCenter={true}
      leftProp="none"
      rightProp="none"
      cameraMode="medium"
      studioTheme={studioTheme}
      cleanMode={true}
      isIntense={false}
      channelName={chan}
      focusPanX={0}
      camScale={isLandscape ? 1.0 : 1.08}
      camY={isLandscape ? 26 : -25}
      handheldX={0}
      handheldY={0}
      emphasisFrame={8}
      spotlightAmount={0}
      shakeX={0}
      shakeY={0}
    />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#07090E", overflow: "hidden" }}>
      {/* Clean Expressive Studio Scene (No subtitles / no Bento boxes blocking faces) */}
      {isLandscape ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1920,
            height: 1080,
            transform: `scale(${width / 1920})`,
            transformOrigin: "top left",
          }}
        >
          {studioNode}
        </div>
      ) : (
        studioNode
      )}

      {/* Top Gradient Vignette for Ultra-Readable Viral Headline */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: isLandscape ? 320 : 610,
          background: "linear-gradient(180deg, rgba(2,6,23,0.94) 0%, rgba(2,6,23,0.62) 70%, transparent 100%)",
          zIndex: 35,
          pointerEvents: "none",
        }}
      />

      {/* Viral High-CTR Cover Headline (Positioned inside Shorts & Studio center-crop safe zone) */}
      <div
        style={{
          position: "absolute",
          top: isLandscape ? 42 : 242,
          left: isLandscape ? 54 : 44,
          right: isLandscape ? 54 : 44,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          zIndex: 42,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            background: "#DC2626",
            border: "3px solid #FACC15",
            borderRadius: 999,
            padding: isLandscape ? "6px 20px" : "7px 24px",
            marginBottom: isLandscape ? 14 : 14,
            boxShadow: "0 10px 28px rgba(220,38,38,0.5)",
          }}
        >
          <span style={{ color: "#FFFFFF", fontSize: isLandscape ? 20 : 24, fontWeight: 900, fontFamily: "monospace", letterSpacing: 2 }}>
            🔴 {chan} EKSKLUSIF
          </span>
        </div>

        <div
          style={{
            fontFamily: "'Impact', 'Arial Black', sans-serif",
            fontSize: isLandscape
              ? displayHeadline.length > 22
                ? 64
                : 80
              : displayHeadline.length > 26
              ? 70
              : displayHeadline.length > 18
              ? 80
              : 90,
            lineHeight: 1.03,
            letterSpacing: 1.5,
            color: "#FFFFFF",
            textShadow: "0 6px 0 #020617, 0 14px 28px rgba(0,0,0,0.85)",
            WebkitTextStroke: isLandscape ? "3px #020617" : "4px #020617",
          }}
        >
          <div>{line1}</div>
          {line2 && <div style={{ color: "#FFE600" }}>{line2}</div>}
        </div>
      </div>

      {/* Bottom High-Contrast Hook Stamp */}
      <div
        style={{
          position: "absolute",
          bottom: isLandscape ? 32 : 95,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          zIndex: 42,
        }}
      >
        <div
          style={{
            background: "rgba(2, 6, 23, 0.9)",
            border: "3px solid #38BDF8",
            borderRadius: 16,
            padding: isLandscape ? "8px 26px" : "12px 32px",
            color: "#F8FAFC",
            fontSize: isLandscape ? 22 : 28,
            fontWeight: 900,
            fontFamily: "'Inter', sans-serif",
            letterSpacing: 1,
            boxShadow: "0 12px 30px rgba(0,0,0,0.65)",
          }}
        >
          🔥 BEDAH FAKTA &amp; DATA {watermarkText ? `• ${watermarkText}` : ""}
        </div>
      </div>
    </AbsoluteFill>
  );
};
