import React from "react";
import { useCurrentFrame } from "remotion";

interface PerspectiveGridProps {
  color?: string;
}

export const PerspectiveGrid: React.FC<PerspectiveGridProps> = ({
  color = "#00DFD8",
}) => {
  const frame = useCurrentFrame();
  const speed = (frame * 5) % 100;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: 700,
        perspective: "500px",
        overflow: "hidden",
        zIndex: 2,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -100,
          transform: "rotateX(75deg)",
          transformOrigin: "bottom center",
          backgroundImage: `
            linear-gradient(to right, ${color}33 2px, transparent 2px),
            linear-gradient(to bottom, ${color}33 2px, transparent 2px)
          `,
          backgroundSize: "90px 90px",
          backgroundPosition: `0px ${speed}px`,
          maskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 80%)",
          WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 80%)",
        }}
      />
    </div>
  );
};
