import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";

export interface AiMotionData {
  mode?: "card" | "cutaway";
  title?: string;
  subtitle?: string;
  accentColor?: string;
  svgCode: string;
  cssKeyframes?: string;
  reason?: string;
}

interface AiMotionOverlayProps {
  aiMotion: AiMotionData;
  localFrame: number;
  sceneFrames: number;
  isLandscape: boolean;
}

class SvgErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function sanitizeSvgForRender(raw: string): string {
  if (!raw || typeof raw !== "string") return "";
  let s = raw.trim();
  const startIdx = s.indexOf("<svg");
  const endIdx = s.lastIndexOf("</svg>");
  if (startIdx === -1 || endIdx === -1) return "";
  s = s.slice(startIdx, endIdx + 6);
  // Strip unsafe tags and inline event handlers
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "");
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Strip full-canvas background rects drawn by LLMs so they never clip unevenly when viewBox expands
  s = s.replace(/<rect\b[^>]*\bwidth\s*=\s*["'](?:4[0-9]{2}|100%)["'][^>]*\bheight\s*=\s*["'](?:2[0-9]{2}|100%)["'][^>]*\/?>/gi, "");

  // Detect max X / Y extent of shapes so elements drawn beyond y=220 (e.g. flowchart bottom boxes) are never clipped
  let maxX = 420;
  let maxY = 220;
  const rectRx = /<rect\b([^>]*)\/?>/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rectRx.exec(s)) !== null) {
    const a = rm[1];
    const x = parseFloat((a.match(/\bx\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    const y = parseFloat((a.match(/\by\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    const w = parseFloat((a.match(/\bwidth\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    const h = parseFloat((a.match(/\bheight\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    if (w < 400 && x + w + 16 > maxX) maxX = Math.ceil(x + w + 16);
    if (h < 210 && y + h + 16 > maxY) maxY = Math.ceil(y + h + 16);
  }
  const textRx = /<text\b([^>]*)>/gi;
  while ((rm = textRx.exec(s)) !== null) {
    const y = parseFloat((rm[1].match(/\by\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    if (y + 18 > maxY) maxY = Math.ceil(y + 18);
  }
  const circRx = /<circle\b([^>]*)\/?>/gi;
  while ((rm = circRx.exec(s)) !== null) {
    const cy = parseFloat((rm[1].match(/\bcy\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    const r = parseFloat((rm[1].match(/\br\s*=\s*["']([\d.]+)["']/i) || [])[1] || "0");
    if (cy + r + 14 > maxY) maxY = Math.ceil(cy + r + 14);
  }

  // Ensure responsive sizing & expanded safe viewBox inside container
  s = s.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
    let cleaned = attrs
      .replace(/\bwidth\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .replace(/\bheight\s*=\s*("[^"]*"|'[^']*')/gi, "");
    const vbMatch = cleaned.match(/\bviewBox\s*=\s*["']\s*([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    if (vbMatch) {
      const vx = parseFloat(vbMatch[1]) || 0;
      const vy = parseFloat(vbMatch[2]) || 0;
      const vw = Math.max(parseFloat(vbMatch[3]) || 420, maxX);
      const vh = Math.max(parseFloat(vbMatch[4]) || 220, maxY);
      cleaned = cleaned.replace(/\bviewBox\s*=\s*("[^"]*"|'[^']*')/i, `viewBox="${vx} ${vy} ${vw} ${vh}"`);
    } else {
      cleaned += ` viewBox="0 0 ${maxX} ${maxY}"`;
    }
    return `<svg${cleaned} width="100%" height="100%" preserveAspectRatio="xMidYMid meet">`;
  });
  return s;
}

export const AiMotionOverlay: React.FC<AiMotionOverlayProps> = ({
  aiMotion,
  localFrame,
  sceneFrames,
  isLandscape,
}) => {
  const { fps } = useVideoConfig();
  const effFps = fps || 30;
  const activeFrames = Math.min(sceneFrames, Math.round(effFps * 4.2));
  const safeSvg = React.useMemo(
    () => sanitizeSvgForRender(aiMotion?.svgCode || ""),
    [aiMotion?.svgCode]
  );

  if (!safeSvg || localFrame > activeFrames) return null;

  const isCutaway = aiMotion.mode === "cutaway";
  const accent = aiMotion.accentColor || "#F59E0B";

  const enterSpring = spring({
    frame: localFrame,
    fps: effFps,
    config: { damping: 14, stiffness: 130, mass: 0.8 },
  });

  const fadeOutFrames = Math.max(10, Math.round(effFps * 0.38));
  const exitOpacity = interpolate(
    localFrame,
    [Math.max(1, activeFrames - fadeOutFrames), Math.max(2, activeFrames)],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const opacity = Math.min(enterSpring, exitOpacity);
  const translateY = interpolate(enterSpring, [0, 1], [-24, 0]);
  const floatY = Math.sin(localFrame * 0.08) * 4;
  const scale = interpolate(enterSpring, [0, 1], [0.94, 1]);

  const cardWidth = isLandscape
    ? isCutaway
      ? 960
      : 660
    : isCutaway
    ? 960
    : 900;

  const topPos = isLandscape
    ? isCutaway
      ? 95
      : 72
    : isCutaway
    ? 340
    : 185;

  const svgHeight = isLandscape
    ? isCutaway
      ? 420
      : 260
    : isCutaway
    ? 520
    : 340;

  return (
    <SvgErrorBoundary>
      {aiMotion.cssKeyframes ? (
        <style>{aiMotion.cssKeyframes}</style>
      ) : null}
      <div
        style={{
          position: "absolute",
          top: topPos,
          left: "50%",
          width: cardWidth,
          transform: `translate(-50%, ${translateY + floatY}px) scale(${scale})`,
          opacity,
          zIndex: isCutaway ? 42 : 34,
          pointerEvents: "none",
          background:
            "linear-gradient(145deg, rgba(10, 16, 30, 0.94) 0%, rgba(18, 26, 48, 0.92) 100%)",
          border: `2px solid ${accent}88`,
          borderRadius: 24,
          padding: isLandscape ? "18px 24px" : "24px 28px",
          boxShadow: `0 20px 50px rgba(0, 0, 0, 0.65), 0 0 28px ${accent}33`,
          backdropFilter: "blur(12px)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {(aiMotion.title || aiMotion.subtitle) && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              paddingBottom: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: accent,
                  boxShadow: `0 0 12px ${accent}`,
                }}
              />
              <span
                style={{
                  fontSize: isLandscape ? 20 : 26,
                  fontWeight: 900,
                  color: "#F8FAFC",
                  letterSpacing: 0.6,
                  fontFamily: "'Inter', sans-serif",
                  textTransform: "uppercase",
                }}
              >
                {aiMotion.title || "DATA VISUAL"}
              </span>
            </div>
            {aiMotion.subtitle ? (
              <span
                style={{
                  fontSize: isLandscape ? 14 : 18,
                  fontWeight: 700,
                  color: accent,
                  background: `${accent}22`,
                  border: `1px solid ${accent}55`,
                  borderRadius: 999,
                  padding: "4px 14px",
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                {aiMotion.subtitle}
              </span>
            ) : null}
          </div>
        )}

        <div
          style={{
            width: "100%",
            height: svgHeight,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
          dangerouslySetInnerHTML={{ __html: safeSvg }}
        />
      </div>
    </SvgErrorBoundary>
  );
};
