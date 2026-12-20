import React from "react";
import { AbsoluteFill, interpolate, spring, useVideoConfig } from "remotion";

export interface NewsClipData {
  source?: string;
  headline?: string;
  quote?: string;
  highlight?: string;
  date?: string;
  stats?: string[];
}

function extractClipMetrics(quote: string, dialog?: string, explicitStats?: string[]): string[] {
  if (Array.isArray(explicitStats) && explicitStats.length > 0) {
    return explicitStats.slice(0, 3);
  }
  const blob = `${quote || ""} ${dialog || ""}`;
  const found: string[] = [];
  const pushUnique = (val: string) => {
    const clean = val.replace(/\s+/g, " ").trim();
    if (!clean || clean.length < 2) return;
    if (!found.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      found.push(clean);
    }
  };

  const rpMatches = blob.match(/Rp\.?\s*[\d.,]+(?:\s*(?:triliun|miliar|juta|ribu|jt|rb|T|M))?/gi) || [];
  rpMatches.forEach(pushUnique);

  const pctMatches = blob.match(/\d+(?:[.,]\d+)?\s*%/g) || [];
  pctMatches.forEach(pushUnique);

  const ageMatches = blob.match(/\b\d{2}\s*[-–]\s*\d{2}\s*tahun\b/gi) || [];
  ageMatches.forEach(pushUnique);

  const unitMatches = blob.match(/\b\d+(?:[.,]\d+)?\s*(?:aplikasi|platform|ruas|persen|kali|hari|tahun)\b/gi) || [];
  unitMatches.forEach(pushUnique);

  return found.slice(0, 3);
}

export const NewsClipCutaway: React.FC<{
  newsClip: NewsClipData;
  localFrame: number;
  sceneFrames: number;
  isLandscape: boolean;
  dialog?: string;
  speaker?: string;
}> = ({ newsClip, localFrame, sceneFrames, isLandscape, dialog, speaker }) => {
  const { fps } = useVideoConfig();

  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 160, mass: 0.8 },
  });

  const windowFrames = Math.max(Math.round(fps * 2.2), Math.round(sceneFrames * 0.72));
  const exitSpring = spring({
    frame: Math.max(0, localFrame - Math.max(12, windowFrames - Math.round(fps * 0.28))),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  const opacity = Math.max(0, Math.min(1, enterSpring - exitSpring));
  if (opacity <= 0.01) return null;

  const slowZoom = interpolate(localFrame, [0, windowFrames], [1.0, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const sweepSpring = spring({
    frame: Math.max(0, localFrame - Math.round(fps * 0.35)),
    fps,
    config: { damping: 18, stiffness: 90 },
  });

  const source = (newsClip.source || "LAPORAN UTAMA").toUpperCase();
  const dateStr = newsClip.date || "DESEMBER 2026";
  const headline = newsClip.headline || "Fakta di Balik Fenomena Ini";
  const quoteText = (newsClip.quote || newsClip.highlight || headline).trim();
  const highlight = (newsClip.highlight || "").trim();

  let beforeQuote = quoteText;
  let midHighlight = "";
  let afterQuote = "";
  if (highlight) {
    const idx = quoteText.toLowerCase().indexOf(highlight.toLowerCase());
    if (idx !== -1) {
      beforeQuote = quoteText.slice(0, idx);
      midHighlight = quoteText.slice(idx, idx + highlight.length);
      afterQuote = quoteText.slice(idx + highlight.length);
    } else {
      beforeQuote = "";
      midHighlight = quoteText;
    }
  } else {
    beforeQuote = "";
    midHighlight = quoteText;
  }

  const metrics = extractClipMetrics(quoteText, dialog, newsClip.stats);
  const clipBlob = `${headline} ${quoteText} ${highlight}`.toLowerCase();
  const catLabel = /ekonomi|rupiah|dolar|ump|gaji|pajak|inflasi|pabrik|harga|pinjol|kredit/.test(clipBlob)
    ? "DATA EKONOMI"
    : /ai|teknologi|aplikasi|siber|data|digital/.test(clipBlob)
    ? "TECH BRIEF"
    : "FAKTA MEDIA";
  const cardW = isLandscape ? 1120 : 920;

  return (
    <AbsoluteFill
      style={{
        zIndex: 42,
        opacity,
        background: "radial-gradient(circle at 50% 40%, rgba(15, 23, 42, 0.96) 0%, rgba(2, 6, 23, 0.99) 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isLandscape ? "40px 80px" : "120px 60px 340px 60px",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: cardW,
          background: "#FFFDF7",
          borderRadius: 24,
          padding: isLandscape ? "40px 48px" : "42px 40px",
          boxShadow: "0 35px 80px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(255,255,255,0.18)",
          transform: `perspective(1000px) rotateY(-2.5deg) rotateX(1.5deg) scale(${(0.9 + enterSpring * 0.1) * slowZoom})`,
          color: "#0F172A",
          fontFamily: "'Inter', 'Georgia', sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "3px solid #0F172A", paddingBottom: 14, marginBottom: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#DC2626", color: "#FFFFFF", fontWeight: 900, fontSize: isLandscape ? 20 : 22, padding: "6px 14px", borderRadius: 8, letterSpacing: 1 }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: "#FEF08A", display: "inline-block" }} />
              {catLabel}
            </span>
            <span style={{ fontWeight: 900, fontSize: isLandscape ? 24 : 26, color: "#1E293B" }}>{source}</span>
          </div>
          <span style={{ fontWeight: 700, fontSize: isLandscape ? 18 : 20, color: "#64748B", fontFamily: "monospace" }}>{dateStr}</span>
        </div>

        <div style={{ fontSize: isLandscape ? 42 : 44, fontWeight: 900, lineHeight: 1.16, color: "#0F172A", marginBottom: 22, letterSpacing: -0.5 }}>
          {headline}
        </div>

        <div style={{ position: "relative", background: "#F1F5F9", borderLeft: "8px solid #F59E0B", padding: "18px 22px", borderRadius: "0 14px 14px 0" }}>
          <div style={{ fontSize: isLandscape ? 26 : 29, fontWeight: 700, lineHeight: 1.42, color: "#1E293B" }}>
            "{beforeQuote}
            {midHighlight && (
              <span
                style={{
                  position: "relative",
                  zIndex: 2,
                  fontWeight: 900,
                  color: "#0F172A",
                  backgroundImage: "linear-gradient(120deg, rgba(250, 204, 21, 0.78) 0%, rgba(253, 224, 71, 0.92) 100%)",
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${Math.round(sweepSpring * 100)}% 100%`,
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                {midHighlight}
              </span>
            )}
            {afterQuote}"
          </div>
        </div>

        {metrics.length > 0 && (
          <div style={{ marginTop: 22, paddingTop: 18, borderTop: "2px dashed #CBD5E1", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {metrics.map((m, idx) => {
                const mEase = spring({ frame: Math.max(0, localFrame - Math.round(fps * (0.25 + idx * 0.12))), fps, config: { damping: 14, stiffness: 150 } });
                return (
                  <div
                    key={idx}
                    style={{
                      background: idx === 0 ? "#0F172A" : "#E2E8F0",
                      color: idx === 0 ? "#FDE047" : "#0F172A",
                      border: idx === 0 ? "2px solid #F59E0B" : "1px solid #CBD5E1",
                      padding: "8px 16px",
                      borderRadius: 12,
                      fontWeight: 900,
                      fontSize: isLandscape ? 20 : 22,
                      letterSpacing: 0.3,
                      transform: `scale(${0.85 + mEase * 0.15})`,
                      opacity: Math.min(1, mEase * 1.3),
                    }}
                  >
                    {m.toUpperCase()}
                  </div>
                );
              })}
            </div>
            {speaker && (
              <span style={{ fontSize: 16, fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: 0.8 }}>
                BEDAH DATA • {speaker}
              </span>
            )}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
