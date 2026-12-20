import React from "react";
import { useCurrentFrame, useVideoConfig, interpolate, Img, staticFile } from "remotion";

interface BRollEvent {
  start: number; // in seconds
  end: number;   // in seconds
  image: string; // asset file in public/
}

const BROLL_SCHEDULE: BRollEvent[] = [
  {
    start: 5.5,
    end: 10.5,
    image: "broll/silhouette_window.jpg",
  },
  {
    start: 22.5,
    end: 27.5,
    image: "broll/astronaut_space.jpg",
  },
  {
    start: 37.0,
    end: 42.0,
    image: "broll/growth_wealth.jpg",
  },
];

export const BRollOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  const activeEvent = BROLL_SCHEDULE.find(
    (ev) => currentTime >= ev.start && currentTime <= ev.end
  );

  if (!activeEvent) return null;

  const startFrame = Math.round(activeEvent.start * fps);
  const endFrame = Math.round(activeEvent.end * fps);
  const durationFrames = endFrame - startFrame;
  const currentElapsed = frame - startFrame;

  // Smooth cross-dissolve fade in (first 10 frames) & fade out (last 10 frames)
  const fadeFrames = 10;
  const opacity = interpolate(
    currentElapsed,
    [0, fadeFrames, durationFrames - fadeFrames, durationFrames],
    [0, 0.85, 0.85, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Subtle Ken Burns slow zoom (1.0 -> 1.05)
  const scale = interpolate(currentElapsed, [0, durationFrames], [1.0, 1.06]);

  return (
    <div
      style={{
        position: "absolute",
        top: "50%",
        left: 0,
        width: "100%",
        height: 608,
        transform: "translateY(-50%)",
        overflow: "hidden",
        zIndex: 20,
        pointerEvents: "none",
        opacity,
      }}
    >
      <Img
        src={staticFile(activeEvent.image)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale})`,
          filter: "contrast(1.1) brightness(0.9)",
        }}
      />
      {/* Blend overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0.8) 100%)",
        }}
      />
    </div>
  );
};
