import React from "react";
import { useCurrentFrame, useVideoConfig, spring, Audio, staticFile } from "remotion";
import { Word, PresetConfig } from "../types";

interface DynamicCaptionsProps {
  words: Word[];
  preset?: PresetConfig;
}

export const DynamicCaptions: React.FC<DynamicCaptionsProps> = ({ words, preset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  if (!words || words.length === 0) return null;

  // Natural 3-4 word readable phrase chunking (Submagic / CapCut Pro Karaoke style)
  const CHUNK_SIZE = 3;
  const chunks: Word[][] = [];
  for (let i = 0; i < words.length; i += CHUNK_SIZE) {
    chunks.push(words.slice(i, i + CHUNK_SIZE));
  }

  const activeChunk = chunks.find((chunk) => {
    const chunkStart = chunk[0].start;
    const chunkEnd = chunk[chunk.length - 1].end + 0.15;
    return currentTime >= chunkStart && currentTime <= chunkEnd;
  });

  if (!activeChunk) return null;

  // Active word timing within chunk
  const activeWord = activeChunk.find(
    (w) => currentTime >= w.start && currentTime <= w.end
  ) || activeChunk[0];

  const wordStartFrame = Math.round(activeWord.start * fps);
  const isWordJustStarted = frame === wordStartFrame;

  const presetName = (preset?.name || "").toLowerCase();
  const isCartoon2D = presetName.includes("beto") || presetName.includes("cartoon");
  const isLetterbox = presetName.includes("renx") || presetName.includes("clippo") || presetName.includes("cinematic");
  const isSplitScreen = presetName.includes("split");

  return (
    <div
      style={{
        position: "absolute",
        top: isCartoon2D ? 1530 : isSplitScreen ? 895 : isLetterbox ? 1130 : 1290, // Floor for cartoon, divider for split, below 16:9 for letterbox, lower-third for 9:16
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        padding: "0 48px",
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px 20px",
          padding: isCartoon2D ? "14px 28px" : "10px 24px",
          borderRadius: 20,
          background: isCartoon2D ? "rgba(12, 12, 18, 0.72)" : "rgba(10, 12, 18, 0.48)",
          backdropFilter: "blur(8px)",
          border: isCartoon2D ? "2px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(255, 255, 255, 0.08)",
          boxShadow: "0 8px 24px rgba(0, 0, 0, 0.38)",
        }}
      >
      {/* Subtle pop sound on active word change */}
      {isWordJustStarted && (
        <Audio src={staticFile("sfx/pop.wav")} volume={0.12} />
      )}

      {activeChunk.map((w, idx) => {
        const isActive = w.text === activeWord.text && Math.abs(w.start - activeWord.start) < 0.05;
        const wStartFrame = Math.round(w.start * fps);
        const wSpring = spring({
          frame: frame - wStartFrame,
          fps,
          config: { damping: 16, stiffness: 280, mass: 0.45 },
        });

        const scale = isActive ? 1 + 0.05 * Math.max(0, wSpring) : 1;

        return (
          <span
            key={idx}
            style={{
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              margin: "0 3px",
              transform: `scale(${scale})`,
              transformOrigin: "center center",
            }}
          >
            {w.emoji && (
              <span
                style={{
                  fontSize: 40,
                  marginBottom: 2,
                  filter: "drop-shadow(0 3px 8px rgba(0,0,0,0.55))",
                  animation: isActive ? "bounce 0.4s ease" : "none",
                }}
              >
                {w.emoji}
              </span>
            )}
            <span
              style={{
                fontFamily: "'Poppins', 'Inter', 'Segoe UI', sans-serif",
                fontSize: preset?.font_size ? Math.min(preset.font_size, 48) : 46,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.4px",
                lineHeight: 1.2,
                color: isActive ? (preset?.active_color || "#FDE047") : "#F1F5F9",
                paintOrder: "stroke fill",
                WebkitTextStroke: "1.2px rgba(0, 0, 0, 0.55)",
                textShadow: isActive
                  ? "0 3px 12px rgba(0, 0, 0, 0.75), 0 0 10px rgba(255, 255, 255, 0.18)"
                  : "0 2px 8px rgba(0, 0, 0, 0.75)",
              }}
            >
              {w.text}
            </span>
          </span>
        );
      })}
      </div>
    </div>
  );
};
