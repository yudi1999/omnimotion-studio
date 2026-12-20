import React from "react";
import { OffthreadVideo, staticFile, interpolate, useCurrentFrame } from "remotion";
import { PresetConfig, FaceTrackPoint, Word } from "../types";
import { CartoonTekotok } from "./CartoonTekotok";
import { CartoonCharacter } from "./CartoonCharacter";
import { PerspectiveGrid } from "./PerspectiveGrid";
import { SpeedLines } from "./SpeedLines";
import { CartoonTopicBoard } from "./CartoonTopicBoard";

interface SpeakerFrameProps {
  videoSrc: string;
  preset?: PresetConfig;
  faceTrack?: FaceTrackPoint[];
  title?: string;
  words?: Word[];
  characterType?: "tekotok" | "martin" | "reaper";
  sceneStyle?: "room" | "cyber_grid" | "viral_action";
}

export const SpeakerFrame: React.FC<SpeakerFrameProps> = ({
  videoSrc,
  preset,
  faceTrack = [],
  title = "",
  words = [],
  characterType = "tekotok",
  sceneStyle = "room",
}) => {
  const frame = useCurrentFrame();
  const resolvedSrc = videoSrc.startsWith("http") ? videoSrc : staticFile(videoSrc);

  const presetName = (preset?.name || "").toLowerCase();
  const isLetterbox = presetName.includes("renx") || presetName.includes("clippo") || presetName.includes("cinematic");
  const isTekotok = presetName.includes("tekotok") || presetName.includes("cartoon");
  const isSplitScreen = presetName.includes("split");

  // =========================================================================
  // TEKOTOK 2D ANIMATED CARTOON CANVAS (Real Vector Puppet, Room, TopicBoard)
  // =========================================================================
  if (isTekotok) {
    const isAngry = (Math.floor(frame / 60) % 2 === 0);
    const zoomScale = isAngry ? 1.24 : 1.15;
    const isCyberGrid = sceneStyle === "cyber_grid";
    const isViralAction = sceneStyle === "viral_action";
    const bobY = Math.sin(frame * 0.22) * 8;

    return (
      <div
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          backgroundColor: isCyberGrid ? "#060814" : isViralAction ? "#1E1038" : "#FDE68A",
        }}
      >
        {isCyberGrid ? (
          <>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "radial-gradient(circle at 50% 45%, #1E1B4B 0%, #050711 75%)",
              }}
            />
            <PerspectiveGrid />
            <SpeedLines color="#00F0FF" opacity={0.32} count={24} />
          </>
        ) : isViralAction ? (
          <>
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "radial-gradient(circle at 50% 52%, #7C3AED 0%, #1E1B4B 55%, #090616 100%)",
              }}
            />
            <SpeedLines color="#FFE600" opacity={0.42} count={32} />
          </>
        ) : (
          <>
            {/* Cartoon Room Wall */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "74%",
                background: "linear-gradient(180deg, #FEF3C7 0%, #FBBF24 100%)",
                borderBottom: "12px solid #78350F",
              }}
            >
              {/* Cartoon Window (flanking character on left wall) */}
              <div
                style={{
                  position: "absolute",
                  top: 780,
                  left: 42,
                  width: 175,
                  height: 220,
                  backgroundColor: "#7DD3FC",
                  border: "8px solid #000000",
                  borderRadius: 16,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 22,
                    left: Math.sin(frame * 0.05) * 14 + 14,
                    width: 80,
                    height: 30,
                    backgroundColor: "#FFFFFF",
                    borderRadius: 20,
                  }}
                />
                <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 6, backgroundColor: "#000" }} />
                <div style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 6, backgroundColor: "#000" }} />
              </div>

              {/* Wall Poster (flanking character on right wall) */}
              <div
                style={{
                  position: "absolute",
                  top: 800,
                  right: 45,
                  width: 155,
                  height: 190,
                  backgroundColor: "#EF4444",
                  border: "6px solid #000000",
                  borderRadius: 12,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: "rotate(4deg)",
                  boxShadow: "0 10px 20px rgba(0,0,0,0.2)",
                }}
              >
                <div style={{ fontSize: 42 }}>⚡</div>
                <div style={{ fontFamily: "'Impact', sans-serif", fontSize: 22, color: "#FFF" }}>
                  {characterType === "martin" ? "MARTIN" : characterType === "reaper" ? "REAPER" : "LUX"}
                </div>
              </div>
            </div>

            {/* Floor */}
            <div
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                height: "26%",
                backgroundColor: "#B45309",
                backgroundImage: "repeating-linear-gradient(90deg, #92400E 0, #92400E 10px, #B45309 10px, #B45309 120px)",
              }}
            />

            {/* Comic Speedlines during intense moments */}
            {isAngry && <SpeedLines color="#EF4444" opacity={0.45} count={28} />}
          </>
        )}

        {/* Dynamic Whiteboard / Key-Point Visual Board in upper-middle space */}
        <CartoonTopicBoard title={title} words={words} />

        {/* Animated 2D Character Puppet (Beto Tekotok / Martin Vernalta / Malaikat Maut) */}
        <div
          style={{
            position: "absolute",
            bottom: characterType === "tekotok" ? 360 : 340,
            left: "50%",
            transform: `translateX(-50%) translateY(${bobY}px) scale(${zoomScale})`,
            zIndex: 10,
          }}
        >
          {characterType === "martin" ? (
            <CartoonCharacter type="martin" isTalking={true} isShocked={isAngry} scale={1.08} />
          ) : characterType === "reaper" ? (
            <CartoonCharacter type="reaper" isTalking={true} isShocked={isAngry} scale={1.15} />
          ) : (
            <CartoonTekotok isTalking={true} isAngry={isAngry} scale={1.15} />
          )}
        </div>
      </div>
    );
  }

  // Calculate face-tracking center if available
  let panX = 0.5;
  let panY = 0.5;
  if (faceTrack.length > 0) {
    const currentTime = frame / 30;
    const sorted = [...faceTrack].sort((a, b) => a.time - b.time);
    const times = sorted.map((p) => p.time);
    const cxs = sorted.map((p) => p.cx);
    const cys = sorted.map((p) => p.cy);

    panX = interpolate(currentTime, times, cxs, {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    panY = interpolate(currentTime, times, cys, {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  // Smooth offset to center the speaker's face in full 9:16 canvas (clamped to avoid black edge gaps)
  const offsetX = Math.max(-75, Math.min(75, (panX - 0.5) * -120));
  const offsetY = Math.max(-50, Math.min(50, (panY - 0.5) * -60));

  if (isSplitScreen) {
    return (
      <div
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          backgroundColor: "#07090E",
        }}
      >
        {/* Top Half: Left Speaker */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: 957,
            overflow: "hidden",
            zIndex: 1,
          }}
        >
          <OffthreadVideo
            src={resolvedSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "20% center",
              transform: "scale(1.12)",
            }}
          />
        </div>

        {/* Center Neon Divider */}
        <div
          style={{
            position: "absolute",
            top: 957,
            left: 0,
            right: 0,
            height: 6,
            background: preset?.progress_gradient || "linear-gradient(90deg, #00DFD8 0%, #FF007A 100%)",
            boxShadow: "0 0 18px rgba(0, 223, 216, 0.7)",
            zIndex: 15,
          }}
        />

        {/* Bottom Half: Right Speaker */}
        <div
          style={{
            position: "absolute",
            top: 963,
            left: 0,
            width: "100%",
            height: 957,
            overflow: "hidden",
            zIndex: 1,
          }}
        >
          <OffthreadVideo
            src={resolvedSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "80% center",
              transform: "scale(1.12)",
            }}
          />
        </div>

        {/* Subtle Top & Bottom Vignette */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0) 18%, rgba(0,0,0,0) 84%, rgba(0,0,0,0.75) 100%)",
            zIndex: 12,
            pointerEvents: "none",
          }}
        />
      </div>
    );
  }

  if (isLetterbox) {
    return (
      <div
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          backgroundColor: "#07090E",
        }}
      >
        {/* 1. Ambient Blurred Video Canvas in Background (Eliminates dead black bars!) */}
        <div
          style={{
            position: "absolute",
            inset: -40,
            overflow: "hidden",
            filter: "blur(45px) brightness(0.45) saturate(1.35)",
            transform: "scale(1.25)",
            zIndex: 1,
          }}
        >
          <OffthreadVideo
            src={resolvedSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        </div>

        {/* 2. Dark Vignette Ambient Layer */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse at center, rgba(0,0,0,0.1) 40%, rgba(7,9,14,0.85) 90%)",
            zIndex: 2,
            pointerEvents: "none",
          }}
        />

        {/* 3. Main Center 16:9 Frame with Rounded Corners, Glass Border, & Deep Drop Shadow */}
        <div
          style={{
            position: "absolute",
            top: 470,
            left: 28,
            right: 28,
            height: 576, // Standard 16:9 ratio (1024x576)
            borderRadius: 24,
            overflow: "hidden",
            border: "2px solid rgba(255, 255, 255, 0.22)",
            boxShadow:
              "0 25px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(0, 223, 216, 0.15)",
            backgroundColor: "#000",
            zIndex: 10,
          }}
        >
          <OffthreadVideo
            src={resolvedSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
          {/* Subtle frame edge vignette */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(ellipse at center, rgba(0,0,0,0) 70%, rgba(0,0,0,0.5) 100%)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL BLEED 9:16 DYNAMIC VERTICAL CANVAS (Alex Hormozi, MrBeast, Minimal Luxe)
  // =========================================================================
  return (
    <div
      style={{
        position: "absolute",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "#000",
      }}
    >
      {/* Dynamic Face-Tracking Fullscreen Video */}
      <div
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          transform: `translate(${offsetX}px, ${offsetY}px) scale(1.16)`,
          transformOrigin: "center center",
          zIndex: 1,
        }}
      >
        <OffthreadVideo
          src={resolvedSrc}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>

      {/* Cinematic Top & Bottom Vignette for Caption & Widget Clarity */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 65%, rgba(0,0,0,0.9) 100%)",
          zIndex: 5,
          pointerEvents: "none",
        }}
      />
    </div>
  );
};
