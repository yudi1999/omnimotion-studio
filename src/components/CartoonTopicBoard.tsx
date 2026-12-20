import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { Word } from "../types";

interface CartoonTopicBoardProps {
  title: string;
  words: Word[];
}

interface VisualCue {
  emoji: string;
  label: string;
  sublabel: string;
  accent: string;
}

const KEYWORD_CUES: Array<{ pattern: RegExp; cue: VisualCue }> = [
  {
    pattern: /(AI|TEKNOLOGI|CANGGIH|ROBOT|OTOMATIS|DIGITAL)/i,
    cue: { emoji: "🤖⚡", label: "TEKNOLOGI AI", sublabel: "Otomatisasi 10x Lebih Cepat", accent: "#00DFD8" },
  },
  {
    pattern: /(UANG|CUAN|PROFIT|DUIT|HASILKAN|KAYA|BISNIS|MODAL|JUALAN)/i,
    cue: { emoji: "💰📈", label: "POTENSI CUAN", sublabel: "Strategi Monetisasi Efektif", accent: "#10B981" },
  },
  {
    pattern: /(KONTEN|VIDEO|VIRAL|SHORTS|REELS|TIKTOK|YOUTUBE|FOLLOW)/i,
    cue: { emoji: "🎬🔥", label: "KONTEN VIRAL", sublabel: "Hook Kuat & Retensi Tinggi", accent: "#FF007A" },
  },
  {
    pattern: /(MIKIR|REBAHAN|ACTION|MULAI|KERJA|EKSEKUSI|LANGKAH|TIPS|RAHASIA)/i,
    cue: { emoji: "🚀💡", label: "TAKE ACTION!", sublabel: "Eksekusi Sekarang Juga", accent: "#F59E0B" },
  },
  {
    pattern: /(SUKSES|JUARA|MENANG|HEBAT|PELOPOR|TERBAIK)/i,
    cue: { emoji: "🏆👑", label: "MINDSET JUARA", sublabel: "Konsisten Sampai Berhasil", accent: "#EAB308" },
  },
];

export const CartoonTopicBoard: React.FC<CartoonTopicBoardProps> = ({ title, words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  // Find active chunk of 3 words
  const CHUNK_SIZE = 3;
  const chunks: Word[][] = [];
  for (let i = 0; i < (words?.length || 0); i += CHUNK_SIZE) {
    chunks.push(words.slice(i, i + CHUNK_SIZE));
  }

  const activeChunkIdx = Math.max(
    0,
    chunks.findIndex((chunk) => {
      const start = chunk[0].start;
      const end = chunk[chunk.length - 1].end + 0.2;
      return currentTime >= start && currentTime <= end;
    })
  );

  const activeChunk = chunks[activeChunkIdx] || [];
  const chunkText = activeChunk.map((w) => w.text).join(" ");

  // Pick dynamic visual cue based on current phrase or fallback cycling
  const matched = KEYWORD_CUES.find((item) => item.pattern.test(chunkText));
  const fallbackIdx = Math.floor(currentTime / 3.5) % KEYWORD_CUES.length;
  const cue: VisualCue = matched ? matched.cue : KEYWORD_CUES[fallbackIdx].cue;

  // Gentle floating animation + entrance spring
  const floatY = Math.sin(frame * 0.08) * 6;
  const entrance = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 140 },
  });
  const boardScale = interpolate(entrance, [0, 1], [0.88, 1]);

  // Animated progress bars inside whiteboard
  const pulse = 0.65 + 0.35 * Math.sin(frame * 0.15);

  return (
    <div
      style={{
        position: "absolute",
        top: 325,
        left: "50%",
        transform: `translateX(-50%) translateY(${floatY}px) scale(${boardScale})`,
        width: 820,
        zIndex: 15,
        pointerEvents: "none",
      }}
    >
      {/* Cartoon Whiteboard Frame */}
      <div
        style={{
          background: "#FFFFFF",
          border: "8px solid #1E293B",
          borderRadius: 28,
          padding: "24px 32px",
          boxShadow: "0 18px 0 #94A3B8, 0 28px 50px rgba(0,0,0,0.32)",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {/* Top Whiteboard Header Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "4px dashed #E2E8F0",
            paddingBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                backgroundColor: "#EF4444",
                border: "3px solid #000",
                display: "inline-block",
              }}
            />
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                backgroundColor: "#F59E0B",
                border: "3px solid #000",
                display: "inline-block",
              }}
            />
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                backgroundColor: "#10B981",
                border: "3px solid #000",
                display: "inline-block",
              }}
            />
            <span
              style={{
                marginLeft: 8,
                fontFamily: "'Arial Black', sans-serif",
                fontSize: 20,
                color: "#475569",
                letterSpacing: 1.5,
              }}
            >
              POIN PENTING 💡
            </span>
          </div>

          <div
            style={{
              backgroundColor: cue.accent,
              color: "#000000",
              padding: "4px 16px",
              borderRadius: 20,
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 18,
              fontWeight: 900,
              border: "3px solid #000",
            }}
          >
            {cue.label}
          </div>
        </div>

        {/* Main Visual Content Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 26,
          }}
        >
          {/* Animated Icon Badge */}
          <div
            style={{
              width: 136,
              height: 136,
              borderRadius: 24,
              background: "linear-gradient(135deg, #FEF3C7, #FDE68A)",
              border: "5px solid #000",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 58,
              flexShrink: 0,
              transform: `rotate(${Math.sin(frame * 0.1) * 4}deg) scale(${0.96 + 0.06 * pulse})`,
              boxShadow: "0 6px 0 #000",
            }}
          >
            {cue.emoji}
          </div>

          {/* Right Side: Topic & Live Highlight */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
            <div
              style={{
                fontFamily: "'Impact', 'Arial Black', sans-serif",
                fontSize: 38,
                color: "#0F172A",
                lineHeight: 1.15,
                letterSpacing: 0.5,
              }}
            >
              {chunkText || title}
            </div>
            <div
              style={{
                fontFamily: "'Segoe UI', Roboto, sans-serif",
                fontSize: 23,
                fontWeight: 700,
                color: "#475569",
              }}
            >
              {cue.sublabel}
            </div>

            {/* Animated Growth / Energy Bar */}
            <div
              style={{
                marginTop: 6,
                height: 16,
                width: "100%",
                backgroundColor: "#E2E8F0",
                borderRadius: 10,
                border: "3px solid #000",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, Math.round(40 + ((activeChunkIdx + 1) / Math.max(1, chunks.length)) * 60))}%`,
                  height: "100%",
                  background: `linear-gradient(90deg, ${cue.accent}, #F59E0B)`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
