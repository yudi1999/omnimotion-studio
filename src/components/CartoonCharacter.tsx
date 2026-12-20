import React from "react";
import { useCurrentFrame } from "remotion";

interface CharacterProps {
  type: "martin" | "reaper" | "fish";
  isTalking?: boolean;
  isShocked?: boolean;
  scale?: number;
}

export const CartoonCharacter: React.FC<CharacterProps> = ({
  type,
  isTalking = false,
  isShocked = false,
  scale = 1,
}) => {
  const frame = useCurrentFrame();

  // Lip-sync mouth flap: toggles every 4 frames when talking
  const mouthOpen = isShocked || (isTalking && Math.floor(frame / 4) % 2 === 0);

  if (type === "fish") {
    // Tiny Cartoon Fish on the ground
    return (
      <svg width={120 * scale} height={100 * scale} viewBox="0 0 120 100">
        {/* Fish Tail */}
        <polygon points="10,50 0,25 0,75" fill="#4FC3F7" stroke="#000" strokeWidth="6" />
        {/* Fish Body */}
        <ellipse cx="60" cy="50" rx="45" ry="32" fill="#29B6F6" stroke="#000" strokeWidth="6" />
        {/* Big Shocked Eye */}
        <circle cx="80" cy="42" r="14" fill="#FFF" stroke="#000" strokeWidth="5" />
        <circle cx="82" cy="42" r="5" fill="#000" />
        {/* Tiny Shocked Mouth */}
        <ellipse cx="102" cy="52" rx="4" ry="7" fill="#000" />
      </svg>
    );
  }

  if (type === "reaper") {
    // Grim Reaper with Black Hood & Scythe
    return (
      <svg width={360 * scale} height={520 * scale} viewBox="0 0 360 520">
        {/* Scythe Stick */}
        <line x1="260" y1="50" x2="260" y2="480" stroke="#795548" strokeWidth="14" strokeLinecap="round" />
        {/* Scythe Blade */}
        <path d="M 260,60 C 260,20 340,30 350,90 C 310,80 280,100 260,110 Z" fill="#90A4AE" stroke="#000" strokeWidth="6" />

        {/* Black Robe Body */}
        <path
          d="M 100,240 Q 70,360 60,490 L 240,490 Q 230,360 200,240 Z"
          fill="#1C1C1E"
          stroke="#000"
          strokeWidth="8"
        />

        {/* Black Hood */}
        <path
          d="M 80,180 C 80,80 220,80 220,180 C 220,240 180,260 150,260 C 120,260 80,240 80,180 Z"
          fill="#1C1C1E"
          stroke="#000"
          strokeWidth="8"
        />

        {/* Shadow Face Hole */}
        <ellipse cx="150" cy="180" rx="42" ry="48" fill="#FFF" stroke="#000" strokeWidth="6" />

        {/* Eyes (Sneaky dot look) */}
        <ellipse cx="138" cy="175" rx="8" ry="4" fill="#000" />
        <ellipse cx="162" cy="175" rx="8" ry="4" fill="#000" />
        {/* Tiny Nose */}
        <path d="M 148,183 L 152,183 L 150,187 Z" fill="#000" />
        {/* Mouth */}
        {mouthOpen ? (
          <ellipse cx="150" cy="198" rx="8" ry="10" fill="#000" />
        ) : (
          <line x1="144" y1="196" x2="156" y2="196" stroke="#000" strokeWidth="4" />
        )}

        {/* Robe Arm Holding Scythe */}
        <path d="M 190,260 Q 230,280 260,280" fill="none" stroke="#1C1C1E" strokeWidth="24" strokeLinecap="round" />
        <circle cx="260" cy="280" r="14" fill="#FFF" stroke="#000" strokeWidth="6" />
      </svg>
    );
  }

  // Martin / White Bean Character (Vernalta Style)
  return (
    <svg width={420 * scale} height={600 * scale} viewBox="0 0 420 600">
      {/* Halo Floating above head */}
      <ellipse
        cx="210"
        cy={70 + Math.sin(frame * 0.15) * 5}
        rx="90"
        ry="22"
        fill="#FFEB3B"
        stroke="#000"
        strokeWidth="8"
      />

      {/* White Bean Head & Body (Continuous Vernalta Shape) */}
      <path
        d="M 120,200 C 120,90 300,90 300,200 C 300,320 340,480 340,560 L 80,560 C 80,480 120,320 120,200 Z"
        fill="#FFFFFF"
        stroke="#000"
        strokeWidth="9"
        strokeLinejoin="round"
      />

      {/* Eyes */}
      {isShocked ? (
        // Wide Shocked Cartoon Eyes
        <>
          <ellipse cx="175" cy="190" rx="28" ry="24" fill="#FFF" stroke="#000" strokeWidth="7" />
          <circle cx="175" cy="190" r="10" fill="#000" />
          <ellipse cx="245" cy="190" rx="28" ry="24" fill="#FFF" stroke="#000" strokeWidth="7" />
          <circle cx="245" cy="190" r="10" fill="#000" />
        </>
      ) : (
        // Signature Vernalta Half-Lid Eyes
        <>
          <ellipse cx="175" cy="195" rx="22" ry="12" fill="#FFF" stroke="#000" strokeWidth="6" />
          <circle cx="180" cy="196" r="6" fill="#000" />
          <line x1="152" y1="188" x2="198" y2="188" stroke="#000" strokeWidth="6" strokeLinecap="round" />

          <ellipse cx="245" cy="195" rx="22" ry="12" fill="#FFF" stroke="#000" strokeWidth="6" />
          <circle cx="242" cy="196" r="6" fill="#000" />
          <line x1="222" y1="188" x2="268" y2="188" stroke="#000" strokeWidth="6" strokeLinecap="round" />
        </>
      )}

      {/* Tiny Hook Nose */}
      <path d="M 206,206 Q 212,216 206,220" fill="none" stroke="#000" strokeWidth="6" strokeLinecap="round" />

      {/* Mouth */}
      {isShocked ? (
        // Huge Screaming Mouth (HUAAAA!!!)
        <path
          d="M 180,240 Q 210,230 240,240 Q 245,290 210,295 Q 175,290 180,240 Z"
          fill="#FF4081"
          stroke="#000"
          strokeWidth="7"
        />
      ) : mouthOpen ? (
        // Flapping Talking Mouth
        <ellipse cx="210" cy="245" rx="18" ry="14" fill="#FF4081" stroke="#000" strokeWidth="6" />
      ) : (
        // Neutral Closed Line
        <line x1="198" y1="245" x2="222" y2="245" stroke="#000" strokeWidth="6" strokeLinecap="round" />
      )}

      {/* Arms & Hands */}
      {isShocked ? (
        // Hands up screaming
        <>
          <path d="M 110,320 Q 70,220 90,140" fill="none" stroke="#000" strokeWidth="16" strokeLinecap="round" />
          <path d="M 310,320 Q 350,220 330,140" fill="none" stroke="#000" strokeWidth="16" strokeLinecap="round" />
        </>
      ) : (
        // Holding Notebook / Note Checklist
        <>
          <path d="M 110,360 Q 150,420 180,440" fill="none" stroke="#000" strokeWidth="18" strokeLinecap="round" />
          {/* Notebook Paper */}
          <rect x="170" y="380" width="80" height="110" rx="8" fill="#FFF9C4" stroke="#000" strokeWidth="6" />
          <line x1="185" y1="410" x2="235" y2="410" stroke="#757575" strokeWidth="4" />
          <line x1="185" y1="435" x2="235" y2="435" stroke="#757575" strokeWidth="4" />
          <line x1="185" y1="460" x2="220" y2="460" stroke="#757575" strokeWidth="4" />
          {/* Pen */}
          <line x1="230" y1="390" x2="250" y2="420" stroke="#795548" strokeWidth="8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};
