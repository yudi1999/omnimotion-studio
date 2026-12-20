import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

interface AudioVisualizerProps {
  waveform?: number[];
  glowColor?: string;
  gradient?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  waveform,
  glowColor = "#00DFD8",
  gradient = "linear-gradient(180deg, #00DFD8, #7928CA)",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const numBars = 28;
  const barWidth = 10;
  const barGap = 6;
  const maxHeight = 52;

  // Current audio envelope or synthetic reactive wave
  const currentVolume = waveform && waveform.length > frame
    ? waveform[frame]
    : 0.4 + 0.3 * Math.sin(frame * 0.2);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 34,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        gap: barGap,
        height: maxHeight,
        zIndex: 18,
        pointerEvents: "none",
      }}
    >
      {Array.from({ length: numBars }).map((_, i) => {
        // Individual bar motion physics
        const freqOffset = i * 0.35;
        const barHeightNorm = Math.min(
          1,
          Math.max(
            0.15,
            currentVolume * (0.5 + 0.5 * Math.sin(frame * 0.25 + freqOffset))
          )
        );
        const height = Math.round(barHeightNorm * maxHeight);

        return (
          <div
            key={i}
            style={{
              width: barWidth,
              height,
              background: gradient,
              borderRadius: "6px 6px 0 0",
              boxShadow: `0 0 10px ${glowColor}`,
              opacity: 0.9,
            }}
          />
        );
      })}
    </div>
  );
};
