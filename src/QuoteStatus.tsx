import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type QuoteTheme =
  | "obsidian_gold"
  | "midnight_editorial"
  | "paper_minimal"
  | "crimson_bold"
  | "sage_calm";

export interface QuoteStatusProps {
  quote: string;
  author?: string;
  tag?: string;
  theme?: QuoteTheme;
  bgm?: string;
  durationInSeconds?: number;
  watermark?: string;
}

const THEMES: Record<
  QuoteTheme,
  {
    bg: string;
    glow: string;
    text: string;
    muted: string;
    accent: string;
    cardBg: string;
    border: string;
    fontFamily: string;
  }
> = {
  obsidian_gold: {
    bg: "#0B0C0E",
    glow: "radial-gradient(circle at 50% 35%, rgba(212, 175, 55, 0.14) 0%, rgba(11, 12, 14, 0) 68%)",
    text: "#F5F2EB",
    muted: "#9E988E",
    accent: "#D4AF37",
    cardBg: "rgba(255, 255, 255, 0.025)",
    border: "rgba(212, 175, 55, 0.28)",
    fontFamily: "'Georgia', 'Times New Roman', serif",
  },
  midnight_editorial: {
    bg: "#090D16",
    glow: "radial-gradient(circle at 30% 25%, rgba(56, 189, 248, 0.14) 0%, rgba(9, 13, 22, 0) 65%)",
    text: "#F1F5F9",
    muted: "#94A3B8",
    accent: "#38BDF8",
    cardBg: "rgba(15, 23, 42, 0.55)",
    border: "rgba(56, 189, 248, 0.25)",
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
  },
  paper_minimal: {
    bg: "#F4F1EA",
    glow: "radial-gradient(circle at 50% 40%, rgba(180, 160, 130, 0.18) 0%, rgba(244, 241, 234, 0) 70%)",
    text: "#18181B",
    muted: "#6B655E",
    accent: "#B45309",
    cardBg: "rgba(24, 24, 27, 0.03)",
    border: "rgba(24, 24, 27, 0.14)",
    fontFamily: "'Georgia', 'Times New Roman', serif",
  },
  crimson_bold: {
    bg: "#11090B",
    glow: "radial-gradient(circle at 50% 30%, rgba(225, 29, 72, 0.18) 0%, rgba(17, 9, 11, 0) 65%)",
    text: "#FFF1F2",
    muted: "#FDA4AF",
    accent: "#FB7185",
    cardBg: "rgba(225, 29, 72, 0.05)",
    border: "rgba(251, 113, 133, 0.28)",
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
  },
  sage_calm: {
    bg: "#0D1512",
    glow: "radial-gradient(circle at 50% 35%, rgba(52, 211, 153, 0.13) 0%, rgba(13, 21, 18, 0) 68%)",
    text: "#ECFDF5",
    muted: "#86EFAC",
    accent: "#34D399",
    cardBg: "rgba(16, 185, 129, 0.04)",
    border: "rgba(52, 211, 153, 0.24)",
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
  },
};

export const QuoteStatus: React.FC<QuoteStatusProps> = ({
  quote = "Tenang bukan berarti kalah.\nKadang kita cuma lagi nyiapin langkah yang nggak perlu diumumkan.",
  author = "",
  tag = "CATATAN",
  theme = "obsidian_gold",
  bgm = "bgm/chill.mp3",
  watermark = "@podkabar",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const palette = THEMES[theme] || THEMES.obsidian_gold;

  const lines = (quote || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Adaptive font size based on character count so both short & medium quotes fit safe zones cleanly
  const totalChars = lines.join(" ").length;
  const fontSize =
    totalChars > 180 ? 46 : totalChars > 120 ? 54 : totalChars > 70 ? 62 : 70;

  // Reveal all words within first 48% of video so the second half holds cleanly (and still frame is complete)
  const revealWindow = Math.max(24, Math.floor(durationInFrames * 0.48));
  const allWords = lines.flatMap((line, lineIdx) =>
    line.split(/\s+/).filter(Boolean).map((word, wordIdx) => ({
      word,
      lineIdx,
      wordIdx,
    }))
  );
  const totalWords = Math.max(1, allWords.length);

  // Subtle ambient breathing background
  const bgScale = interpolate(frame, [0, durationInFrames], [1, 1.07], {
    extrapolateRight: "clamp",
  });
  const tagAnim = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const authorStart = Math.min(durationInFrames - 20, revealWindow + 6);
  const authorAnim = spring({
    frame: Math.max(0, frame - authorStart),
    fps,
    config: { damping: 16, stiffness: 100 },
  });

  const progressPct = Math.min(
    100,
    Math.max(0, (frame / Math.max(1, durationInFrames - 1)) * 100)
  );

  let globalWordIdx = 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.bg,
        overflow: "hidden",
        fontFamily: palette.fontFamily,
      }}
    >
      {bgm && bgm !== "none" && (
        <Audio src={staticFile(bgm)} loop volume={0.75} />
      )}

      {/* Ambient glow layer */}
      <AbsoluteFill
        style={{
          background: palette.glow,
          transform: `scale(${bgScale})`,
        }}
      />

      {/* Subtle architectural frame */}
      <div
        style={{
          position: "absolute",
          top: 150,
          bottom: 180,
          left: 72,
          right: 72,
          borderRadius: 36,
          backgroundColor: palette.cardBg,
          border: `1px solid ${palette.border}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "76px 72px",
          boxSizing: "border-box",
        }}
      >
        {/* Top Tag + Decorative Quote Mark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: tagAnim,
            transform: `translateY(${interpolate(tagAnim, [0, 1], [14, 0])}px)`,
          }}
        >
          {tag ? (
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: palette.accent,
                fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
              }}
            >
              {tag}
            </div>
          ) : (
            <div />
          )}
          <div
            style={{
              fontSize: 84,
              lineHeight: 0.7,
              color: palette.accent,
              opacity: 0.45,
              fontFamily: "'Georgia', serif",
            }}
          >
            “
          </div>
        </div>

        {/* Main Quote Text */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 28,
            margin: "auto 0",
          }}
        >
          {lines.map((line, lIdx) => {
            const words = line.split(/\s+/).filter(Boolean);
            return (
              <div
                key={lIdx}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px 18px",
                  fontSize,
                  lineHeight: 1.32,
                  fontWeight: 600,
                  color: palette.text,
                  letterSpacing: "-0.01em",
                }}
              >
                {words.map((w, wIdx) => {
                  const idx = globalWordIdx++;
                  const wordStart = Math.round(
                    (idx / totalWords) * revealWindow
                  );
                  const prog = spring({
                    frame: Math.max(0, frame - wordStart),
                    fps,
                    config: { damping: 16, stiffness: 150 },
                  });
                  return (
                    <span
                      key={`${lIdx}-${wIdx}`}
                      style={{
                        display: "inline-block",
                        opacity: prog,
                        transform: `translateY(${interpolate(
                          prog,
                          [0, 1],
                          [18, 0]
                        )}px)`,
                      }}
                    >
                      {w}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer: Author + Watermark */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 22,
            opacity: authorAnim,
            transform: `translateY(${interpolate(authorAnim, [0, 1], [12, 0])}px)`,
          }}
        >
          <div
            style={{
              width: 96,
              height: 3,
              backgroundColor: palette.accent,
              borderRadius: 2,
            }}
          />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
            }}
          >
            <div
              style={{
                fontSize: 28,
                fontWeight: 600,
                color: palette.muted,
                letterSpacing: "0.02em",
              }}
            >
              {author ? `— ${author}` : ""}
            </div>
            {watermark ? (
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 600,
                  color: palette.muted,
                  opacity: 0.75,
                  letterSpacing: "0.06em",
                }}
              >
                {watermark}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Subtle bottom progress bar */}
      <div
        style={{
          position: "absolute",
          bottom: 120,
          left: 144,
          right: 144,
          height: 3,
          backgroundColor: palette.border,
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: "100%",
            backgroundColor: palette.accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
