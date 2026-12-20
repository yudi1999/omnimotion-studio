import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { PresetConfig } from "../types";

interface HookBannerProps {
  title: string;
  preset?: PresetConfig;
  isLetterbox?: boolean;
}

export const HookBanner: React.FC<HookBannerProps> = ({ title, preset, isLetterbox = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entrance = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const translateY = interpolate(entrance, [0, 1], [-100, 0]);
  const opacity = interpolate(entrance, [0, 0.5, 1], [0, 0.8, 1]);

  const badgeBg = preset?.badge_bg || "linear-gradient(90deg, #FF007A, #7928CA)";
  const badgeText = preset?.badge_text || "✦ VIRAL PODCAST";

  return (
    <div
      style={{
        position: "absolute",
        top: isLetterbox ? 235 : 72,
        left: 0,
        right: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        zIndex: 25,
        transform: `translateY(${translateY}px)`,
        opacity,
        padding: "0 44px",
      }}
    >
      {/* Category Pill */}
      <div
        style={{
          background: badgeBg,
          color: "#fff",
          fontSize: 19,
          fontWeight: 900,
          letterSpacing: 2.5,
          textTransform: "uppercase",
          padding: "7px 26px",
          borderRadius: 30,
          marginBottom: 14,
          border: isLetterbox ? "1px solid rgba(255,255,255,0.28)" : "3px solid #000000",
          boxShadow: "0 5px 15px rgba(0, 0, 0, 0.45)",
        }}
      >
        {badgeText}
      </div>

      {/* Main Title Hook Card — High-contrast dark backdrop so text is always crisp */}
      <div
        style={{
          maxWidth: 940,
          textAlign: "center",
          fontFamily: preset?.font_family || "'Segoe UI', Roboto, sans-serif",
          fontSize: isLetterbox ? 42 : 38,
          fontWeight: 900,
          color: isLetterbox ? "#FFFFFF" : "#FFE600",
          lineHeight: 1.25,
          background: isLetterbox ? "rgba(12, 14, 22, 0.78)" : "rgba(15, 15, 22, 0.92)",
          backdropFilter: "blur(12px)",
          border: isLetterbox ? "1.5px solid rgba(255, 255, 255, 0.18)" : "4px solid #000000",
          borderRadius: 22,
          padding: "16px 32px",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.55)",
          textShadow: "0 2px 8px rgba(0,0,0,0.85)",
        }}
      >
        {title}
      </div>
    </div>
  );
};
