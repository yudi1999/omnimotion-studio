import React from "react";
import { useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";

export const AnimatedPanicMeter: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entrance = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 220 },
  });

  const value = Math.round(
    interpolate(frame, [0, 60], [0, 9999], {
      extrapolateRight: "clamp",
    })
  );

  const isCritical = value > 5000;

  return (
    <div
      style={{
        position: "absolute",
        top: 220,
        right: 50,
        background: "rgba(15, 20, 32, 0.85)",
        backdropFilter: "blur(12px)",
        border: `2px solid ${isCritical ? "#FF0055" : "#00DFD8"}`,
        borderRadius: 20,
        padding: "16px 26px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        boxShadow: `0 10px 30px ${isCritical ? "rgba(255, 0, 85, 0.5)" : "rgba(0, 223, 216, 0.3)"}`,
        transform: `scale(${entrance}) translateY(${Math.sin(frame * 0.3) * 4}px)`,
        zIndex: 40,
        fontFamily: "'Impact', 'Arial Black', sans-serif",
      }}
    >
      <div
        style={{
          fontSize: 18,
          color: isCritical ? "#FF0055" : "#00DFD8",
          letterSpacing: 2,
          marginBottom: 4,
          textTransform: "uppercase",
        }}
      >
        ⚠️ PANIC LEVEL
      </div>
      <div
        style={{
          fontSize: 42,
          fontWeight: 900,
          color: "#FFFFFF",
          textShadow: `0 0 20px ${isCritical ? "#FF0055" : "#00DFD8"}`,
        }}
      >
        {value}%
      </div>
    </div>
  );
};
