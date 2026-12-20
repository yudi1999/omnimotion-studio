import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { PresetConfig } from "../types";

interface ProgressBarProps {
  preset?: PresetConfig;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ preset }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = Math.min(100, Math.max(0, (frame / durationInFrames) * 100));
  const gradient = preset?.progress_gradient || "linear-gradient(90deg, #FF007A 0%, #7928CA 50%, #00DFD8 100%)";
  const glow = preset?.progress_glow || "#00DFD8";

  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        width: "100%",
        height: 14,
        backgroundColor: "rgba(255, 255, 255, 0.12)",
        zIndex: 30,
      }}
    >
      <div
        style={{
          width: `${progress}%`,
          height: "100%",
          background: gradient,
          boxShadow: `0 0 16px ${glow}`,
        }}
      />
    </div>
  );
};
