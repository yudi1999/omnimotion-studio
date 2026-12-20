import React from "react";
import { useCurrentFrame, useVideoConfig, spring, Audio, staticFile } from "remotion";

interface StoryCard {
  triggerStart: number; // in seconds
  triggerEnd: number;   // in seconds
  title: string;
  badge: string;
  icon: string;
  accentGradient: string;
  glowColor: string;
}

const STORY_EVENTS: StoryCard[] = [
  {
    triggerStart: 2.5,
    triggerEnd: 6.5,
    title: "UNLIMITED IMAGINATION",
    badge: "✦ KEKUATAN PIKIRAN",
    icon: "🧠",
    accentGradient: "linear-gradient(135deg, #7928CA, #FF0080)",
    glowColor: "rgba(255, 0, 128, 0.6)",
  },
  {
    triggerStart: 14.5,
    triggerEnd: 19.5,
    title: "IMAGINASI KASTIL MEGAH",
    badge: "🏰 KASTIL & MIMPI",
    icon: "👑",
    accentGradient: "linear-gradient(135deg, #FFB800, #FF0055)",
    glowColor: "rgba(255, 184, 0, 0.7)",
  },
  {
    triggerStart: 23.0,
    triggerEnd: 28.5,
    title: "CITA-CITA ASTRONOT",
    badge: "🚀 TERBANG KE LUAR ANGKASA",
    icon: "👨‍🚀",
    accentGradient: "linear-gradient(135deg, #00DFD8, #0070F3)",
    glowColor: "rgba(0, 223, 216, 0.7)",
  },
  {
    triggerStart: 38.5,
    triggerEnd: 43.5,
    title: "REALITA DUNIA NYATA",
    badge: "🌍 PERSPEKTIF HIDUP",
    icon: "🌐",
    accentGradient: "linear-gradient(135deg, #00FF66, #0070F3)",
    glowColor: "rgba(0, 255, 102, 0.7)",
  },
];

export const StoryIllustration: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  const activeEvent = STORY_EVENTS.find(
    (ev) => currentTime >= ev.triggerStart && currentTime <= ev.triggerEnd
  );

  if (!activeEvent) return null;

  const startFrame = Math.round(activeEvent.triggerStart * fps);
  const endFrame = Math.round(activeEvent.triggerEnd * fps);
  const durationFrames = endFrame - startFrame;
  const currentElapsed = frame - startFrame;

  // Spring entrance pop
  const enterSpring = spring({
    frame: currentElapsed,
    fps,
    config: { damping: 11, stiffness: 220, mass: 0.6 },
  });

  // Smooth exit fade out in last 12 frames
  const exitFrames = 12;
  const exitAlpha = currentElapsed > durationFrames - exitFrames
    ? Math.max(0, (durationFrames - currentElapsed) / exitFrames)
    : 1;

  const scale = enterSpring * exitAlpha;
  const translateY = (1 - enterSpring) * -60;

  return (
    <div
      style={{
        position: "absolute",
        top: 260, // Above center captions, floating gracefully
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 40,
        pointerEvents: "none",
        opacity: exitAlpha,
      }}
    >
      {/* Sound Effect Whoosh on Entrance */}
      {currentElapsed === 0 && (
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.65} />
      )}

      {/* Floating 3D Story Card */}
      <div
        style={{
          transform: `translateY(${translateY}px) scale(${scale})`,
          background: "rgba(10, 10, 15, 0.9)",
          backdropFilter: "blur(20px)",
          border: "2px solid rgba(255, 255, 255, 0.2)",
          borderRadius: 28,
          padding: "20px 36px",
          display: "flex",
          alignItems: "center",
          gap: 24,
          boxShadow: `0 20px 60px rgba(0, 0, 0, 0.9), 0 0 35px ${activeEvent.glowColor}`,
        }}
      >
        {/* Animated 3D Icon Badge */}
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: 22,
            background: activeEvent.accentGradient,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 48,
            boxShadow: `0 8px 25px ${activeEvent.glowColor}`,
          }}
        >
          {activeEvent.icon}
        </div>

        {/* Story Text Concept */}
        <div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 900,
              letterSpacing: 2,
              color: "#00DFD8",
              textTransform: "uppercase",
              marginBottom: 4,
            }}
          >
            {activeEvent.badge}
          </div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 900,
              color: "#FFFFFF",
              letterSpacing: 1,
              fontFamily: "'Impact', 'Arial Black', sans-serif",
            }}
          >
            {activeEvent.title}
          </div>
        </div>
      </div>
    </div>
  );
};
