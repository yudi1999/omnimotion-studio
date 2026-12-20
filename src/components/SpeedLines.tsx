import React from "react";
import { useCurrentFrame } from "remotion";

interface SpeedLinesProps {
  color?: string;
  opacity?: number;
  count?: number;
}

export const SpeedLines: React.FC<SpeedLinesProps> = ({
  color = "#FFFFFF",
  opacity = 0.4,
  count = 36,
}) => {
  const frame = useCurrentFrame();
  const numLines = count;
  const rotation = (frame * 1.5) % 360;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: 4,
        opacity,
      }}
    >
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          transform: `rotate(${rotation}deg)`,
          transformOrigin: "540px 960px",
        }}
      >
        <defs>
          <radialGradient id="lineFade" cx="50%" cy="50%" r="50%">
            <stop offset="25%" stopColor={color} stopOpacity="0" />
            <stop offset="60%" stopColor={color} stopOpacity="0.4" />
            <stop offset="100%" stopColor={color} stopOpacity="0.9" />
          </radialGradient>
        </defs>

        {Array.from({ length: numLines }).map((_, i) => {
          const angle = (i * 360) / numLines;
          const rad = (angle * Math.PI) / 180;
          const cx = 540;
          const cy = 960;
          const r1 = 300 + 40 * Math.sin(frame * 0.4 + i);
          const r2 = 1200;

          const x1 = cx + r1 * Math.cos(rad);
          const y1 = cy + r1 * Math.sin(rad);
          const x2 = cx + r2 * Math.cos(rad + 0.02);
          const y2 = cy + r2 * Math.sin(rad + 0.02);

          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="url(#lineFade)"
              strokeWidth={i % 2 === 0 ? 5 : 2}
            />
          );
        })}
      </svg>
    </div>
  );
};
