import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { PerspectiveGrid } from "./PerspectiveGrid";
import { SpeedLines } from "./SpeedLines";

export type StudioSceneStyle = "room" | "cafe" | "office" | "cyber_grid" | "viral_action" | "podcast_studio";
export type StudioSceneEffect = "none" | "smoke" | "fire" | "sparks" | "confetti" | "rain";

interface StudioBackgroundProps {
  sceneStyle: StudioSceneStyle;
  title?: string;
  isIntense?: boolean;
  sceneEffect?: StudioSceneEffect;
  parallaxX?: number;
}

const EffectOverlay: React.FC<{ effect: StudioSceneEffect; x: number; y: number; frame: number }> = ({
  effect,
  x,
  y,
  frame,
}) => {
  if (effect === "none") return null;

  if (effect === "smoke" || effect === "fire") {
    const puffs = [0, 1, 2, 3, 4];
    const fFlicker = Math.sin(frame * 0.6) * 8;
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 12 }}>
        {/* Rising Smoke Puffs */}
        {puffs.map((i) => {
          const progress = ((frame * 2.4 + i * 24) % 120) / 120;
          const py = y - progress * 240;
          const px = x + Math.sin(frame * 0.08 + i * 1.7) * 24 + (i - 2) * 10;
          const r = 22 + progress * 34;
          const op = (1 - progress) * 0.72;
          return <circle key={i} cx={px} cy={py} r={r} fill="#64748B" opacity={op} />;
        })}
        {/* Flickering Fire Flames */}
        {effect === "fire" && (
          <g>
            <path
              d={`M ${x - 45},${y + 10} Q ${x - 30},${y - 85 - fFlicker} ${x},${y - 115 + fFlicker} Q ${x + 30},${y - 85 + fFlicker} ${x + 45},${y + 10} Z`}
              fill="#F97316"
              stroke="#EA580C"
              strokeWidth="4"
            />
            <path
              d={`M ${x - 24},${y + 10} Q ${x - 10},${y - 55 + fFlicker} ${x},${y - 78 - fFlicker} Q ${x + 15},${y - 50 - fFlicker} ${x + 24},${y + 10} Z`}
              fill="#FDE047"
            />
          </g>
        )}
      </svg>
    );
  }

  if (effect === "sparks") {
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 12 }}>
        {[0, 1, 2, 3].map((i) => {
          const ang = (i * 90 + frame * 12) % 360;
          const rad = (ang * Math.PI) / 180;
          const dist = 40 + ((frame * 3 + i * 15) % 90);
          const sx = x + Math.cos(rad) * dist;
          const sy = y - 20 + Math.sin(rad) * dist;
          return <circle key={i} cx={sx} cy={sy} r="7" fill="#38BDF8" stroke="#FEF08A" strokeWidth="3" />;
        })}
      </svg>
    );
  }

  if (effect === "confetti") {
    const colors = ["#EF4444", "#FACC15", "#22C55E", "#38BDF8", "#EC4899"];
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 12 }}>
        {Array.from({ length: 16 }, (_, i) => {
          const cx = (i * 137 + 80) % 980 + 40;
          const cy = ((frame * 6 + i * 95) % 1400) + 120;
          return <rect key={i} x={cx} y={cy} width="16" height="10" rx="2" fill={colors[i % colors.length]} transform={`rotate(${frame * 6 + i * 30}, ${cx}, ${cy})`} />;
        })}
      </svg>
    );
  }

  if (effect === "rain") {
    const flash = frame % 97 >= 93 ? 0.22 : 0;
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 12 }}>
        {flash > 0 && <rect x="0" y="0" width="1080" height="1920" fill="#E0F2FE" opacity={flash} />}
        {Array.from({ length: 28 }, (_, i) => {
          const rx = ((i * 79 + frame * 5) % 1180) - 50;
          const ry = ((frame * 26 + i * 113) % 1980) - 60;
          return (
            <line
              key={i}
              x1={rx}
              y1={ry}
              x2={rx - 14}
              y2={ry + 44}
              stroke="#93C5FD"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.45"
            />
          );
        })}
      </svg>
    );
  }

  return null;
};

const StudioBackgroundInner: React.FC<StudioBackgroundProps> = ({
  sceneStyle,
  title = "",
  isIntense = false,
  sceneEffect = "none",
  parallaxX = 0,
}) => {
  const frame = useCurrentFrame();
  const cloudShift = Math.sin(frame * 0.03) * 18;
  const lampSwing = Math.sin(frame * 0.05) * 2;
  const farParallax = -parallaxX * 0.55;
  const isPowerIssue = sceneEffect === "fire" || sceneEffect === "sparks";
  const lampOpacity = isPowerIssue ? (Math.sin(frame * 0.9) > 0.3 ? 0.04 : 0.14) : 0.09;

  if (sceneStyle === "podcast_studio") {
    const onAirPulse = 0.8 + Math.sin(frame * 0.14) * 0.2;
    const warmFlicker = 0.16 + Math.sin(frame * 0.05) * 0.03;
    return (
      <AbsoluteFill style={{ backgroundColor: "#09080A", overflow: "hidden" }}>
        {/* Deep Industrial Charcoal-Espresso Backdrop */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, #09080B 0%, #141115 55%, #1A120E 100%)",
          }}
        />
        {/* Warm Amber & Dramatic Red Close-The-Door Studio Rim Glow */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(circle at 50% 28%, rgba(245, 158, 11, ${warmFlicker}) 0%, transparent 52%), radial-gradient(circle at 18% 45%, rgba(234, 88, 12, 0.18) 0%, transparent 45%), radial-gradient(circle at 82% 45%, rgba(220, 38, 38, 0.16) 0%, transparent 45%)`,
          }}
        />
        <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
          {/* Far Studio Wall Layer (2.5D/3D Parallax) */}
          <g transform={`translate(${farParallax}, 0)`}>
            {/* 3D Perspective Floor-to-Wall Horizon */}
            <polygon points="0,1455 180,1010 900,1010 1080,1455" fill="#140E0C" opacity="0.7" />
            <line x1="180" y1="0" x2="180" y2="1010" stroke="#2D1E17" strokeWidth="4" />
            <line x1="900" y1="0" x2="900" y2="1010" stroke="#2D1E17" strokeWidth="4" />

            {/* Left & Right 3D Angled Wood-Slat Acoustic Walls */}
            {[45, 795].map((px, pi) => (
              <g
                key={pi}
                style={{
                  transformOrigin: pi === 0 ? "45px 650px" : "1035px 650px",
                  transform: `perspective(900px) rotateY(${pi === 0 ? 18 : -18}deg)`,
                }}
              >
                <rect x={px} y="290" width="240" height="720" rx="14" fill="#120D0B" stroke="#2D1E17" strokeWidth="4" />
                {Array.from({ length: 7 }, (_, si) => (
                  <rect
                    key={si}
                    x={px + 18 + si * 31}
                    y="310"
                    width="18"
                    height="680"
                    rx="4"
                    fill={si % 2 === 0 ? "#4E342E" : "#2D1B14"}
                    stroke="#1B100C"
                    strokeWidth="2"
                  />
                ))}
                {/* Warm Amber LED Backlight Strip */}
                <line
                  x1={pi === 0 ? px + 254 : px - 14}
                  y1="305"
                  x2={pi === 0 ? px + 254 : px - 14}
                  y2="995"
                  stroke="#F59E0B"
                  strokeWidth="6"
                  strokeLinecap="round"
                  opacity="0.82"
                />
              </g>
            ))}

            {/* Overhead Warm Studio Spotlight Cone */}
            <polygon points="390,0 690,0 820,980 260,980" fill="#FDE68A" opacity="0.04" />

            {/* Hanging Warm Edison Studio Bulbs (Left & Right) */}
            {[295, 785].map((bx, bi) => (
              <g key={bi}>
                <line x1={bx} y1="0" x2={bx} y2="235" stroke="#1F2937" strokeWidth="4" />
                <rect x={bx - 10} y="235" width="20" height="18" rx="4" fill="#78350F" />
                <circle cx={bx} cy="272" r="24" fill="#F59E0B" opacity="0.18" />
                <ellipse cx={bx} cy="268" rx="13" ry="17" fill="#FDE68A" stroke="#F59E0B" strokeWidth="3" />
              </g>
            ))}

            {/* Iconic Circular Studio Halo + ON AIR Neon Plaque */}
            <circle cx="540" cy="495" r="195" fill="#0D0B0E" stroke="#F59E0B" strokeWidth="4" opacity="0.7" />
            <circle cx="540" cy="495" r="178" fill="none" stroke="#EA580C" strokeWidth="2" strokeDasharray="12 10" opacity="0.45" />

            <rect
              x="385"
              y="350"
              width="310"
              height="74"
              rx="14"
              fill="#140909"
              stroke="#EF4444"
              strokeWidth="4"
              opacity={onAirPulse}
            />
            <circle cx="432" cy="387" r="11" fill="#EF4444" opacity={onAirPulse} />
            <text
              x="560"
              y="399"
              textAnchor="middle"
              fill="#FEF2F2"
              fontSize="34"
              fontWeight="900"
              fontFamily="sans-serif"
              letterSpacing="5"
            >
              ON AIR
            </text>

            {/* Studio Monitor / Podcast Raka Branding Screen */}
            <rect x="350" y="455" width="380" height="190" rx="16" fill="#0B090C" stroke="#78350F" strokeWidth="5" />
            <text x="540" y="497" textAnchor="middle" fill="#FBBF24" fontSize="24" fontWeight="900" fontFamily="sans-serif" letterSpacing="4">
              PODCAST RAKA
            </text>
            {/* Warm Gold-Amber Live EQ Bars */}
            {Array.from({ length: 14 }, (_, bi) => {
              const bh = 18 + Math.abs(Math.sin(frame * 0.22 + bi * 0.6)) * 85;
              return (
                <rect
                  key={bi}
                  x={388 + bi * 22}
                  y={615 - bh}
                  width="12"
                  height={bh}
                  rx="4"
                  fill={bi % 2 === 0 ? "#F59E0B" : "#EF4444"}
                  opacity="0.9"
                />
              );
            })}
          </g>
        </svg>
        <EffectOverlay effect={sceneEffect} x={540} y={880} frame={frame} />
        {isIntense && <SpeedLines color="#F59E0B" opacity={0.3} count={22} />}
      </AbsoluteFill>
    );
  }

  if (sceneStyle === "cafe") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#FDE68A", overflow: "hidden" }}>
        {/* Warm Wall & Wainscoting */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #FEF3C7 0%, #FCD34D 68%, #78350F 68%, #451A03 100%)" }} />
        <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
          {/* Far Wall Layer (2.5D Parallax) */}
          <g transform={`translate(${farParallax}, 0)`}>
          {/* Cafe Window (Left) with Sky & Trees */}
          <rect x="65" y="340" width="270" height="320" rx="16" fill="#BAE6FD" stroke="#451A03" strokeWidth="10" />
          <circle cx={150 + cloudShift} cy="410" r="28" fill="#FFFFFF" opacity="0.9" />
          <circle cx={180 + cloudShift} cy="405" r="34" fill="#FFFFFF" opacity="0.9" />
          <path d="M 70,655 L 140,560 L 210,655 Z" fill="#16A34A" opacity="0.85" />
          <path d="M 180,655 L 255,540 L 330,655 Z" fill="#15803D" opacity="0.9" />
          <line x1="200" y1="340" x2="200" y2="660" stroke="#451A03" strokeWidth="8" />
          <line x1="65" y1="500" x2="335" y2="500" stroke="#451A03" strokeWidth="8" />

          {/* Hanging Menu Board (Center-Right) */}
          <rect x="420" y="320" width="580" height="250" rx="14" fill="#1E293B" stroke="#78350F" strokeWidth="12" />
          <text x="710" y="385" textAnchor="middle" fill="#FDE047" fontSize="34" fontWeight="900" fontFamily="sans-serif">KOPI STUDIO MENU</text>
          <line x1="460" y1="405" x2="960" y2="405" stroke="#475569" strokeWidth="4" />
          <text x="470" y="455" fill="#F8FAFC" fontSize="24" fontWeight="700" fontFamily="monospace">ESPRESSO ........... 18K</text>
          <text x="470" y="500" fill="#F8FAFC" fontSize="24" fontWeight="700" fontFamily="monospace">KOPI SUSU AREN ..... 22K</text>
          <text x="470" y="545" fill="#38BDF8" fontSize="24" fontWeight="700" fontFamily="monospace">MATCHA LATTE ....... 25K</text>

          {/* Hanging Pendant Lamps */}
          {[240, 540, 840].map((lx, idx) => (
            <g key={idx} transform={`rotate(${lampSwing * (idx % 2 === 0 ? 1 : -1)}, ${lx}, 0)`}>
              <line x1={lx} y1="0" x2={lx} y2="250" stroke="#1E293B" strokeWidth="6" />
              <polygon points={`${lx - 45},295 ${lx + 45},295 ${lx + 22},250 ${lx - 22},250`} fill="#0F172A" stroke="#000" strokeWidth="4" />
              <ellipse cx={lx} cy="298" rx="18" ry="8" fill="#FEF08A" />
              <polygon points={`${lx - 35},300 ${lx + 35},300 ${lx + 110},650 ${lx - 110},650`} fill="#FEF08A" opacity={lampOpacity} />
            </g>
          ))}
          </g>

          {/* Wooden Cafe Counter + Espresso Machine (Behind Character) */}
          <rect x="0" y="1080" width="1080" height="230" fill="#92400E" stroke="#451A03" strokeWidth="8" />
          <rect x="0" y="1065" width="1080" height="28" fill="#B45309" stroke="#451A03" strokeWidth="6" />
          {/* Espresso Machine */}
          <rect x="70" y="920" width="170" height="145" rx="12" fill="#CBD5E1" stroke="#0F172A" strokeWidth="6" />
          <rect x="90" y="945" width="130" height="35" rx="6" fill="#334155" />
          <circle cx="120" cy="962" r="8" fill="#EF4444" />
          <circle cx="155" cy="962" r="8" fill="#22C55E" />
          {/* Pastry Display Jar */}
          <rect x="850" y="965" width="140" height="100" rx="14" fill="rgba(224,242,254,0.65)" stroke="#0F172A" strokeWidth="5" />
          <ellipse cx="920" cy="1038" rx="38" ry="16" fill="#D97706" stroke="#78350F" strokeWidth="4" />
        </svg>
        <EffectOverlay effect={sceneEffect} x={155} y={910} frame={frame} />
        {isIntense && <SpeedLines color="#EF4444" opacity={0.35} count={24} />}
      </AbsoluteFill>
    );
  }

  if (sceneStyle === "office") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#E0F2FE", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #F1F5F9 0%, #E2E8F0 70%, #334155 70%, #1E293B 100%)" }} />
        <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
          {/* Large City View Window (Left) */}
          <rect x="60" y="330" width="380" height="420" rx="14" fill="#7DD3FC" stroke="#1E293B" strokeWidth="10" />
          {/* Skyline Buildings */}
          <rect x="80" y="540" width="75" height="205" fill="#475569" />
          <rect x="165" y="480" width="90" height="265" fill="#334155" />
          <rect x="265" y="520" width="80" height="225" fill="#475569" />
          <rect x="355" y="570" width="70" height="175" fill="#64748B" />
          <circle cx={160 + cloudShift} cy="400" r="26" fill="#FFFFFF" opacity="0.88" />
          <circle cx={195 + cloudShift} cy="395" r="32" fill="#FFFFFF" opacity="0.88" />
          <line x1="250" y1="330" x2="250" y2="750" stroke="#1E293B" strokeWidth="8" />

          {/* Office Whiteboard (Right) */}
          <rect x="490" y="350" width="530" height="310" rx="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="10" />
          <text x="755" y="415" textAnchor="middle" fill="#0F172A" fontSize="26" fontWeight="900" fontFamily="sans-serif">
            {(title || "TARGET KERJA").toUpperCase().slice(0, 26)}
          </text>
          <path d="M 540,590 L 630,540 L 720,565 L 840,470 L 950,490" fill="none" stroke="#10B981" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="840" cy="470" r="10" fill="#EF4444" />

          {/* Wall Clock */}
          <circle cx="960" cy="260" r="46" fill="#FFFFFF" stroke="#1E293B" strokeWidth="7" />
          <line x1="960" y1="260" x2="960" y2="232" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
          <line x1="960" y1="260" x2="982" y2="265" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />

          {/* Office Desk + Monitor + Potted Plant */}
          <rect x="40" y="1090" width="1000" height="32" rx="6" fill="#B45309" stroke="#451A03" strokeWidth="6" />
          <rect x="80" y="1122" width="28" height="220" fill="#1E293B" />
          <rect x="972" y="1122" width="28" height="220" fill="#1E293B" />
          {/* Monitor */}
          <rect x="760" y="925" width="210" height="135" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="6" />
          <rect x="774" y="939" width="182" height="105" rx="4" fill="#1E293B" />
          <rect x="845" y="1060" width="40" height="30" fill="#475569" />
          {/* Plant */}
          <polygon points="85,1090 145,1090 135,1020 95,1020" fill="#EA580C" stroke="#0F172A" strokeWidth="4" />
          <ellipse cx="95" cy="995" rx="22" ry="34" fill="#16A34A" stroke="#0F172A" strokeWidth="4" transform="rotate(-20, 95, 995)" />
          <ellipse cx="135" cy="995" rx="22" ry="34" fill="#22C55E" stroke="#0F172A" strokeWidth="4" transform="rotate(20, 135, 995)" />
        </svg>
        <EffectOverlay effect={sceneEffect} x={155} y={910} frame={frame} />
        {isIntense && <SpeedLines color="#EF4444" opacity={0.35} count={24} />}
      </AbsoluteFill>
    );
  }

  if (sceneStyle === "cyber_grid") {
    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 42%, #1E1B4B 0%, #050711 75%)", overflow: "hidden" }}>
        {/* Neon Skyline Silhouette */}
        <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, opacity: 0.7 }}>
          <circle cx="540" cy="640" r="220" fill="none" stroke="#F472B6" strokeWidth="4" opacity="0.45" />
          <rect x="40" y="720" width="130" height="500" fill="#0B1120" stroke="#38BDF8" strokeWidth="3" />
          <rect x="200" y="620" width="150" height="600" fill="#0B1120" stroke="#A855F7" strokeWidth="3" />
          <rect x="730" y="650" width="150" height="570" fill="#0B1120" stroke="#38BDF8" strokeWidth="3" />
          <rect x="910" y="740" width="130" height="480" fill="#0B1120" stroke="#F472B6" strokeWidth="3" />
        </svg>
        <PerspectiveGrid />
        <SpeedLines color="#00F0FF" opacity={isIntense ? 0.42 : 0.22} count={24} />
      </AbsoluteFill>
    );
  }

  if (sceneStyle === "viral_action") {
    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, #7C3AED 0%, #1E1B4B 55%, #090616 100%)", overflow: "hidden" }}>
        <SpeedLines color="#FFE600" opacity={isIntense ? 0.55 : 0.35} count={36} />
      </AbsoluteFill>
    );
  }

  // Default: Cozy Room ("room")
  return (
    <AbsoluteFill style={{ backgroundColor: "#FEF3C7", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #FEF3C7 0%, #FDE68A 72%, #B45309 72%, #92400E 100%)" }} />
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        {/* Bedroom / Living Room Window (Left) */}
        <rect x="65" y="360" width="260" height="310" rx="16" fill="#7DD3FC" stroke="#451A03" strokeWidth="10" />
        <circle cx={145 + cloudShift} cy="435" r="24" fill="#FFFFFF" opacity="0.9" />
        <circle cx={175 + cloudShift} cy="430" r="30" fill="#FFFFFF" opacity="0.9" />
        <line x1="195" y1="360" x2="195" y2="670" stroke="#451A03" strokeWidth="8" />
        <line x1="65" y1="515" x2="325" y2="515" stroke="#451A03" strokeWidth="8" />

        {/* Bookshelf & Framed Poster (Right) */}
        <rect x="740" y="370" width="260" height="180" rx="12" fill="#EF4444" stroke="#0F172A" strokeWidth="8" transform="rotate(-2, 870, 460)" />
        <text x="870" y="475" textAnchor="middle" fill="#FEF08A" fontSize="34" fontWeight="900" fontFamily="Impact, sans-serif">STUDIO 2D</text>

        {/* Bookshelf */}
        <rect x="740" y="640" width="270" height="440" fill="#78350F" stroke="#451A03" strokeWidth="8" />
        <rect x="760" y="670" width="230" height="110" fill="#451A03" />
        <rect x="775" y="700" width="26" height="75" fill="#38BDF8" stroke="#0F172A" strokeWidth="3" />
        <rect x="805" y="690" width="28" height="85" fill="#FACC15" stroke="#0F172A" strokeWidth="3" />
        <rect x="838" y="705" width="24" height="70" fill="#F472B6" stroke="#0F172A" strokeWidth="3" />
        <rect x="760" y="810" width="230" height="110" fill="#451A03" />

        {/* Cozy Sofa behind Character */}
        <rect x="160" y="1060" width="760" height="230" rx="34" fill="#DC2626" stroke="#0F172A" strokeWidth="8" />
        <rect x="130" y="1140" width="80" height="160" rx="20" fill="#B91C1C" stroke="#0F172A" strokeWidth="8" />
        <rect x="870" y="1140" width="80" height="160" rx="20" fill="#B91C1C" stroke="#0F172A" strokeWidth="8" />

        {/* Floor Planks */}
        <line x1="0" y1="1380" x2="1080" y2="1380" stroke="#78350F" strokeWidth="8" />
      </svg>
      <EffectOverlay effect={sceneEffect} x={540} y={960} frame={frame} />
      {isIntense && <SpeedLines color="#EF4444" opacity={0.42} count={28} />}
    </AbsoluteFill>
  );
};

const AtmosphericRays: React.FC<{ sceneStyle: StudioSceneStyle; isIntense: boolean }> = ({
  sceneStyle,
  isIntense,
}) => {
  const frame = useCurrentFrame();
  if (sceneStyle === "podcast_studio") return null;
  const rayOpacity = isIntense ? 0.08 : 0.14;
  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9 }}
    >
      <defs>
        <linearGradient id="sunRayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={sceneStyle === "cyber_grid" ? "#38BDF8" : "#FEF3C7"} stopOpacity={rayOpacity} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points="80,0 320,0 740,1450 420,1450" fill="url(#sunRayGrad)" />
      <polygon points="480,0 640,0 1020,1300 840,1300" fill="url(#sunRayGrad)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          cx={180 + i * 175 + Math.sin(frame * 0.04 + i) * 20}
          cy={320 + ((i * 190 + frame * 0.6) % 850)}
          r={4 + (i % 3)}
          fill={sceneStyle === "cyber_grid" ? "#38BDF8" : "#FEF3C7"}
          opacity="0.35"
        />
      ))}
    </svg>
  );
};

export const StudioBackground: React.FC<StudioBackgroundProps> = (props) => {
  const { width, height } = useVideoConfig();
  const isLandscape = width > height;
  if (!isLandscape) {
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <StudioBackgroundInner {...props} />
        <AtmosphericRays sceneStyle={props.sceneStyle} isIntense={Boolean(props.isIntense)} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#07090E" }}>
      <div
        style={{
          position: "absolute",
          width: 1080,
          height: 1920,
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -48%) scale(1.78)",
          transformOrigin: "center center",
        }}
      >
        <StudioBackgroundInner {...props} />
        <AtmosphericRays sceneStyle={props.sceneStyle} isIntense={Boolean(props.isIntense)} />
      </div>
    </AbsoluteFill>
  );
};

/** Foreground Podcast Table + Dual Boom-Arm Microphones (placed in front of hosts without covering mouths) */
export const PodcastForegroundDesk: React.FC<{ activeSpeaker?: "left" | "right" | "both" }> = ({
  activeSpeaker = "left",
}) => {
  const frame = useCurrentFrame();
  const leftGlow = activeSpeaker === "left" || activeSpeaker === "both" ? 0.75 + Math.sin(frame * 0.25) * 0.25 : 0.25;
  const rightGlow = activeSpeaker === "right" || activeSpeaker === "both" ? 0.75 + Math.sin(frame * 0.25) * 0.25 : 0.25;

  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 18 }}
    >
      {/* Left Boom-Arm & Condenser Microphone (positioned at chin/chest height so mouth stays visible) */}
      <path d="M 65,1475 L 130,1320 L 348,1292" fill="none" stroke="#1E293B" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 65,1475 L 130,1320 L 348,1292" fill="none" stroke="#475569" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(348, 1292) rotate(-22)">
        <rect x="-13" y="-26" width="26" height="48" rx="11" fill="#0F172A" stroke="#00DFD8" strokeWidth="3.5" />
        <circle cx="0" cy="-2" r="24" fill="none" stroke="#00DFD8" strokeWidth="2.5" opacity={leftGlow * 0.6} />
        <line x1="-9" y1="-14" x2="9" y2="-14" stroke="#334155" strokeWidth="3" />
        <line x1="-9" y1="-5" x2="9" y2="-5" stroke="#334155" strokeWidth="3" />
        <circle cx="20" cy="-8" r="15" fill="rgba(15,23,42,0.72)" stroke="#64748B" strokeWidth="2.5" />
      </g>

      {/* Right Boom-Arm & Condenser Microphone */}
      <path d="M 1015,1475 L 950,1320 L 732,1292" fill="none" stroke="#1E293B" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 1015,1475 L 950,1320 L 732,1292" fill="none" stroke="#475569" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(732, 1292) rotate(22)">
        <rect x="-13" y="-26" width="26" height="48" rx="11" fill="#0F172A" stroke="#FF007A" strokeWidth="3.5" />
        <circle cx="0" cy="-2" r="24" fill="none" stroke="#FF007A" strokeWidth="2.5" opacity={rightGlow * 0.6} />
        <line x1="-9" y1="-14" x2="9" y2="-14" stroke="#334155" strokeWidth="3" />
        <line x1="-9" y1="-5" x2="9" y2="-5" stroke="#334155" strokeWidth="3" />
        <circle cx="-20" cy="-8" r="15" fill="rgba(15,23,42,0.72)" stroke="#64748B" strokeWidth="2.5" />
      </g>

      {/* Podcast Studio Desk Surface (Dark Walnut / Mahogany Close The Door Style) */}
      <rect x="0" y="1455" width="1080" height="32" fill="#3E2723" stroke="#1B100C" strokeWidth="5" />
      <rect x="0" y="1487" width="1080" height="433" fill="#0E0B0D" />
      <line x1="0" y1="1457" x2="1080" y2="1457" stroke="#F59E0B" strokeWidth="3" opacity="0.65" />

      {/* Studio Laptop / Notes on Left-Center & Right-Center Desk */}
      <polygon points="150,1455 245,1455 225,1425 130,1425" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
      <polygon points="835,1455 930,1455 950,1425 855,1425" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />

      {/* Center Audio Interface / Mixer with Live Bars */}
      <rect x="445" y="1416" width="190" height="42" rx="8" fill="#1E293B" stroke="#0F172A" strokeWidth="4" />
      <circle cx="472" cy="1437" r="5" fill="#22C55E" />
      <circle cx="494" cy="1437" r="5" fill="#FACC15" />
      {Array.from({ length: 6 }, (_, mi) => {
        const mh = 6 + Math.abs(Math.sin(frame * 0.3 + mi)) * 16;
        return <rect key={mi} x={522 + mi * 16} y={1447 - mh} width="9" height={mh} rx="2" fill="#00DFD8" />;
      })}
    </svg>
  );
};
