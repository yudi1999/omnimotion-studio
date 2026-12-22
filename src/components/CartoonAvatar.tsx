import React from "react";
import { useCurrentFrame } from "remotion";

interface CartoonAvatarProps {
  isTalking?: boolean;
  isAngry?: boolean;
  scale?: number;
  flip?: boolean;
}

export const CartoonAvatar: React.FC<CartoonAvatarProps> = ({
  isTalking = false,
  isAngry = false,
  scale = 1,
  flip = false,
}) => {
  const frame = useCurrentFrame();

  // Lip-sync: mouth opens and closes dynamically when talking
  const mouthOpen = isTalking && Math.floor(frame / 3) % 2 === 0;

  // Eye blinking every 60 frames (~2 seconds)
  const isBlinking = frame % 60 >= 56 && frame % 60 <= 59;

  // Subtle breathing / idle body movement
  const idleY = Math.sin(frame * 0.15) * 4;
  const handShake = isAngry ? Math.sin(frame * 0.8) * 12 : 0;

  return (
    <div
      style={{
        transform: `${flip ? "scaleX(-1)" : ""} scale(${scale}) translateY(${idleY}px)`,
        transformOrigin: "bottom center",
        display: "inline-block",
      }}
    >
      <svg width="400" height="580" viewBox="0 0 400 580">
        {/* Shadow on Floor */}
        <ellipse cx="200" cy="558" rx="105" ry="15" fill="rgba(0,0,0,0.25)" />

        {/* Pants & Sneakers */}
        <g>
          <rect x="136" y="492" width="46" height="52" rx="10" fill="#1E293B" stroke="#000000" strokeWidth="6" />
          <rect x="218" y="492" width="46" height="52" rx="10" fill="#1E293B" stroke="#000000" strokeWidth="6" />
          <ellipse cx="156" cy="548" rx="30" ry="12" fill="#F8FAFC" stroke="#000000" strokeWidth="5" />
          <ellipse cx="244" cy="548" rx="30" ry="12" fill="#F8FAFC" stroke="#000000" strokeWidth="5" />
        </g>

        {/* 1. Body / T-Shirt with Shoulders & Cel-Shading */}
        <path
          d="M 118,292 Q 200,268 282,292 L 296,502 Q 200,515 104,502 Z"
          fill="#3B82F6"
          stroke="#000000"
          strokeWidth="7.5"
          strokeLinejoin="round"
        />
        <path d="M 110,468 Q 200,482 290,468 L 292,498 Q 200,510 108,498 Z" fill="#1D4ED8" opacity="0.45" />

        {/* T-shirt Collar */}
        <path
          d="M 160,285 Q 200,320 240,285"
          fill="none"
          stroke="#000000"
          strokeWidth="7"
          strokeLinecap="round"
        />

        {/* 2. Arms & 5-Finger Gesturing Hands */}
        {isAngry ? (
          <>
            <path d="M 120,316 Q 70,328 42,280" fill="none" stroke="#000000" strokeWidth="20" strokeLinecap="round" />
            <path d="M 120,316 Q 70,328 42,280" fill="none" stroke="#3B82F6" strokeWidth="10" strokeLinecap="round" />
            {/* Left Pointing Hand (5-finger) */}
            <g transform="translate(38, 276) rotate(-52)">
              <path d="M -10,-7 C -12,2 -9,11 -2,13 C 6,14 11,9 11,1 C 11,-6 6,-11 -2,-11 Z" fill="#FFF5EB" stroke="#000" strokeWidth="3.5" strokeLinejoin="round" />
              <path d="M -4,-8 L -6,-28 C -6,-32 1,-32 2,-28 L 3,-7 Z" fill="#FFF5EB" stroke="#000" strokeWidth="3.5" strokeLinejoin="round" />
              <rect x="2" y="-5" width="6" height="10" rx="3" fill="#FDBA74" stroke="#000" strokeWidth="2.5" />
              <rect x="7" y="-2" width="5.5" height="9" rx="2.5" fill="#FDBA74" stroke="#000" strokeWidth="2.5" />
            </g>

            <path d={`M 280,316 Q 320,308 340,${260 + handShake}`} fill="none" stroke="#000000" strokeWidth="20" strokeLinecap="round" />
            <path d={`M 280,316 Q 320,308 340,${260 + handShake}`} fill="none" stroke="#3B82F6" strokeWidth="10" strokeLinecap="round" />
            <g transform={`translate(344, ${256 + handShake}) scale(-1, 1)`}>
              <path d="M -8,1 C -17,-3 -19,-11 -12,-14 C -8,-15 -5,-9 -5,-3" fill="#FFF5EB" stroke="#000" strokeWidth="3" strokeLinecap="round" />
              <path d="M -6,-7 L -8,-23 C -8,-26 -3,-26 -3,-23 L -2,-7" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -2,-8 L -2,-26 C -2,-29 3,-29 3,-26 L 3,-8" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 3,-7 L 5,-23 C 5,-26 10,-25 10,-22 L 8,-6" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 8,-4 L 11,-17 C 11,-20 16,-19 15,-15 L 11,-2" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -9,-6 C -11,4 -8,12 0,13 C 8,13 12,6 11,-3 C 5,-8 -4,-9 -9,-6 Z" fill="#FFF5EB" stroke="#000" strokeWidth="3.2" />
            </g>
          </>
        ) : (
          <>
            <path d="M 120,316 Q 90,378 110,438" fill="none" stroke="#000000" strokeWidth="20" strokeLinecap="round" />
            <path d="M 120,316 Q 90,378 110,438" fill="none" stroke="#3B82F6" strokeWidth="10" strokeLinecap="round" />
            <g transform="translate(110, 444) rotate(12)">
              <path d="M -8,1 C -17,-3 -19,-11 -12,-14 C -8,-15 -5,-9 -5,-3" fill="#FFF5EB" stroke="#000" strokeWidth="3" strokeLinecap="round" />
              <path d="M -6,-7 L -8,-23 C -8,-26 -3,-26 -3,-23 L -2,-7" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -2,-8 L -2,-26 C -2,-29 3,-29 3,-26 L 3,-8" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 3,-7 L 5,-23 C 5,-26 10,-25 10,-22 L 8,-6" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 8,-4 L 11,-17 C 11,-20 16,-19 15,-15 L 11,-2" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -9,-6 C -11,4 -8,12 0,13 C 8,13 12,6 11,-3 C 5,-8 -4,-9 -9,-6 Z" fill="#FFF5EB" stroke="#000" strokeWidth="3.2" />
            </g>

            <path d={`M 280,316 Q 330,338 310,${280 + Math.sin(frame * 0.3) * 15}`} fill="none" stroke="#000000" strokeWidth="20" strokeLinecap="round" />
            <path d={`M 280,316 Q 330,338 310,${280 + Math.sin(frame * 0.3) * 15}`} fill="none" stroke="#3B82F6" strokeWidth="10" strokeLinecap="round" />
            <g transform={`translate(314, ${275 + Math.sin(frame * 0.3) * 15}) rotate(-14) scale(-1, 1)`}>
              <path d="M -8,1 C -17,-3 -19,-11 -12,-14 C -8,-15 -5,-9 -5,-3" fill="#FFF5EB" stroke="#000" strokeWidth="3" strokeLinecap="round" />
              <path d="M -6,-7 L -8,-23 C -8,-26 -3,-26 -3,-23 L -2,-7" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -2,-8 L -2,-26 C -2,-29 3,-29 3,-26 L 3,-8" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 3,-7 L 5,-23 C 5,-26 10,-25 10,-22 L 8,-6" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M 8,-4 L 11,-17 C 11,-20 16,-19 15,-15 L 11,-2" fill="#FFF5EB" stroke="#000" strokeWidth="2.8" />
              <path d="M -9,-6 C -11,4 -8,12 0,13 C 8,13 12,6 11,-3 C 5,-8 -4,-9 -9,-6 Z" fill="#FFF5EB" stroke="#000" strokeWidth="3.2" />
            </g>
          </>
        )}

        {/* 3. Neck */}
        <rect x="175" y="250" width="50" height="45" fill="#FFF5EB" stroke="#000" strokeWidth="7" />

        {/* 4. Head (Classic Oval Cartoon Head) */}
        <ellipse
          cx="200"
          cy="160"
          rx="95"
          ry="110"
          fill="#FFF5EB"
          stroke="#000000"
          strokeWidth="8"
        />

        {/* 5. Hair (Signature Cartoon Hair Tuft / Swirl on Top) */}
        <path
          d="M 195,50 Q 180,10 215,20 Q 230,25 210,48 Z"
          fill="#000000"
          stroke="#000000"
          strokeWidth="4"
        />

        {/* 6. Eyebrows */}
        {isAngry ? (
          <>
            {/* Angry Slanted Eyebrows */}
            <line x1="140" y1="110" x2="185" y2="130" stroke="#000" strokeWidth="9" strokeLinecap="round" />
            <line x1="260" y1="110" x2="215" y2="130" stroke="#000" strokeWidth="9" strokeLinecap="round" />
          </>
        ) : (
          <>
            {/* Expressive Curved Eyebrows */}
            <path d="M 140,118 Q 165,105 185,118" fill="none" stroke="#000" strokeWidth="7" strokeLinecap="round" />
            <path d="M 215,118 Q 235,105 260,118" fill="none" stroke="#000" strokeWidth="7" strokeLinecap="round" />
          </>
        )}

        {/* 7. Eyes */}
        {isBlinking ? (
          // Blinking Slit
          <>
            <line x1="145" y1="150" x2="180" y2="150" stroke="#000" strokeWidth="7" strokeLinecap="round" />
            <line x1="220" y1="150" x2="255" y2="150" stroke="#000" strokeWidth="7" strokeLinecap="round" />
          </>
        ) : (
          // Big Cartoon Eyes
          <>
            {/* Left Eye */}
            <ellipse cx="165" cy="150" rx="22" ry="24" fill="#FFFFFF" stroke="#000" strokeWidth="7" />
            <circle cx="170" cy="150" r="9" fill="#000000" />
            <circle cx="167" cy="146" r="3" fill="#FFFFFF" />

            {/* Right Eye */}
            <ellipse cx="235" cy="150" rx="22" ry="24" fill="#FFFFFF" stroke="#000" strokeWidth="7" />
            <circle cx="230" cy="150" r="9" fill="#000000" />
            <circle cx="227" cy="146" r="3" fill="#FFFFFF" />
          </>
        )}

        {/* 8. Nose */}
        <path d="M 198,162 Q 205,172 198,178" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" />

        {/* 9. Mouth (Talking / Shouting) */}
        {isAngry && mouthOpen ? (
          // Wide Screaming Angry Mouth
          <g>
            <path
              d="M 165,190 Q 200,180 235,190 Q 240,240 200,245 Q 160,240 165,190 Z"
              fill="#D32F2F"
              stroke="#000000"
              strokeWidth="7"
            />
            {/* Tongue */}
            <path d="M 180,235 Q 200,215 220,235 Z" fill="#FF8A80" />
            {/* Teeth */}
            <rect x="180" y="188" width="40" height="10" rx="3" fill="#FFFFFF" stroke="#000" strokeWidth="3" />
          </g>
        ) : mouthOpen ? (
          // Talking Flap
          <g>
            <ellipse cx="200" cy="205" rx="20" ry="16" fill="#D32F2F" stroke="#000" strokeWidth="6" />
            <path d="M 188,212 Q 200,202 212,212 Z" fill="#FF8A80" />
          </g>
        ) : (
          // Sarcastic Smirk / Neutral Line
          <path d="M 180,205 Q 200,212 225,200" fill="none" stroke="#000" strokeWidth="6" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};
