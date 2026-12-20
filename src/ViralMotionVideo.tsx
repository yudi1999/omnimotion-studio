import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, Sequence, spring, interpolate, useVideoConfig } from "remotion";
import { CartoonCharacter } from "./components/CartoonCharacter";
import { SpeedLines } from "./components/SpeedLines";
import { PerspectiveGrid } from "./components/PerspectiveGrid";
import { AnimatedPanicMeter } from "./components/AnimatedPanicMeter";

export const ViralMotionVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#07090E", overflow: "hidden" }}>
      {/* 1. Master Hype Trap Beat (Ducked under dialogue) */}
      <Audio src={staticFile("music/hype_beat.wav")} volume={0.28} />

      {/* 2. Cyberpunk 3D Perspective Grid Moving Infinitely */}
      <PerspectiveGrid color="#00DFD8" />

      {/* 3. Top Master Header Pill */}
      <div
        style={{
          position: "absolute",
          top: 80,
          left: "50%",
          transform: "translateX(-50%)",
          background: "linear-gradient(90deg, #FF007A, #7928CA, #00DFD8)",
          padding: "10px 32px",
          borderRadius: 30,
          fontSize: 26,
          fontWeight: 900,
          fontFamily: "'Impact', 'Arial Black', sans-serif",
          letterSpacing: 3,
          color: "#FFFFFF",
          boxShadow: "0 0 35px rgba(255, 0, 122, 0.6)",
          zIndex: 60,
          border: "2px solid rgba(255,255,255,0.4)",
        }}
      >
        ✦ OMNIMOTION MASTERPIECE ✦
      </div>

      {/* ========================================================================= */}
      {/* SCENE 1: Grim Reaper Scolding Martin (Frames 0 - 80 / ~2.6s)             */}
      {/* ========================================================================= */}
      <Sequence from={0} durationInFrames={80}>
        <Audio src={staticFile("audio_anim/real_reaper_shout.wav")} volume={1.0} />
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.6} />
        <Sequence from={15}>
          <Audio src={staticFile("sfx/boom.wav")} volume={0.8} />
        </Sequence>

        {/* Action Speedlines in Intense Red */}
        <SpeedLines color="#FF0055" opacity={0.65} />

        {/* Grim Reaper Entrance with 3D Impact Zoom & Shake */}
        {(() => {
          const reaperSpring = spring({
            frame,
            fps,
            config: { damping: 10, stiffness: 260, mass: 0.5 },
          });
          const shakeX = frame > 12 && frame < 30 ? (frame % 2 === 0 ? -12 : 12) : 0;
          const shakeY = frame > 12 && frame < 30 ? (frame % 3 === 0 ? -8 : 8) : 0;

          return (
            <div
              style={{
                position: "absolute",
                bottom: 420,
                left: "50%",
                transform: `translateX(-50%) translate(${shakeX}px, ${shakeY}px) scale(${1.8 * reaperSpring})`,
                zIndex: 20,
              }}
            >
              <CartoonCharacter type="reaper" isTalking={true} scale={1.6} />
            </div>
          );
        })()}

        {/* Slamming Kinetic 3D Typography */}
        <div
          style={{
            position: "absolute",
            bottom: 200,
            left: 0,
            right: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            zIndex: 50,
          }}
        >
          {/* Word 1: MARTIN! Slam */}
          {frame >= 2 && (
            <div
              style={{
                fontSize: 108,
                fontFamily: "'Impact', 'Arial Black', sans-serif",
                color: "#FF0055",
                WebkitTextStroke: "16px #000000",
                paintOrder: "stroke fill",
                letterSpacing: 4,
                textShadow: "0 0 40px rgba(255, 0, 85, 0.9)",
                transform: `scale(${spring({ frame: frame - 2, fps, config: { damping: 9, stiffness: 350 } })})`,
              }}
            >
              MARTIN! 💀
            </div>
          )}

          {/* Word 2: KENAPA KAU CABUT NYAWA DIA?! */}
          {frame >= 14 && (
            <div
              style={{
                fontSize: 52,
                fontFamily: "'Arial Black', 'Impact', sans-serif",
                color: "#FFE600",
                WebkitTextStroke: "12px #000000",
                paintOrder: "stroke fill",
                letterSpacing: 2,
                textShadow: "0 0 25px rgba(255, 230, 0, 0.8)",
                marginTop: 6,
                transform: `scale(${spring({ frame: frame - 14, fps, config: { damping: 11, stiffness: 280 } })})`,
              }}
            >
              KENAPA KAU CABUT NYAWA DIA?! ⚡
            </div>
          )}
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 2: Martin Panicked Trembling & Panic Meter (Frames 80 - 200 / ~4.0s) */}
      {/* ========================================================================= */}
      <Sequence from={80} durationInFrames={120}>
        <Audio src={staticFile("audio_anim/real_martin_panic.wav")} volume={1.0} />
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.5} />
        <Audio src={staticFile("sfx/pop.wav")} volume={0.4} />

        {/* Yellow Electric Action Speedlines */}
        <SpeedLines color="#FFE600" opacity={0.5} />

        {/* Animated Infographic Panic Gauge (0% -> 9999%) */}
        <AnimatedPanicMeter />

        {/* Martin Center Stage with Comic Jitter / Sweat Flapping */}
        {(() => {
          const sceneFrame = frame - 80;
          const martinSpring = spring({
            frame: sceneFrame,
            fps,
            config: { damping: 12, stiffness: 240 },
          });

          // Violent comic shivering
          const jitterX = Math.sin(sceneFrame * 2.2) * 10;
          const jitterY = Math.cos(sceneFrame * 1.8) * 8;

          return (
            <div
              style={{
                position: "absolute",
                bottom: 400,
                left: "50%",
                transform: `translateX(-50%) translate(${jitterX}px, ${jitterY}px) scale(${2.2 * martinSpring})`,
                zIndex: 25,
              }}
            >
              <CartoonCharacter type="martin" isTalking={true} isShocked={true} scale={1} />
            </div>
          );
        })()}

        {/* Floating Comic Sweat Emojis */}
        <div
          style={{
            position: "absolute",
            bottom: 740,
            left: "50%",
            transform: `translateX(-50%) translateY(${Math.sin((frame - 80) * 0.4) * 20}px)`,
            fontSize: 64,
            zIndex: 35,
            filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.8))",
          }}
        >
          💦 😱 💦
        </div>

        {/* Kinetic Neon Dialogue Subtitles */}
        <div
          style={{
            position: "absolute",
            bottom: 190,
            left: 0,
            right: 0,
            textAlign: "center",
            zIndex: 50,
          }}
        >
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 72,
              color: "#FFE600",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2.5,
              textShadow: "0 0 35px rgba(255, 230, 0, 0.9)",
              transform: `scale(${1 + Math.sin((frame - 80) * 0.3) * 0.06})`,
            }}
          >
            EH EH TUBANG! ADUH ITU BANG...
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 46,
              color: "#FFFFFF",
              WebkitTextStroke: "10px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 1.5,
              marginTop: 10,
            }}
          >
            ITU APA ITU KAN...
          </div>
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 3: Ikan Cupang Protesting on Floor (Frames 200 - 270 / ~2.4s)      */}
      {/* ========================================================================= */}
      <Sequence from={200} durationInFrames={70}>
        <Audio src={staticFile("audio_anim/real_fish_protest.wav")} volume={1.0} />
        <Audio src={staticFile("sfx/pop.wav")} volume={0.6} />

        {/* Fish flopping in center */}
        <div
          style={{
            position: "absolute",
            bottom: 430,
            left: "50%",
            transform: `translateX(-50%) translateY(${Math.sin((frame - 200) * 0.9) * 16}px) rotate(${Math.sin((frame - 200) * 0.9) * 16}deg)`,
            zIndex: 25,
          }}
        >
          <CartoonCharacter type="fish" scale={2.4} />
        </div>

        {/* Martin & Reaper Looking Down Bewildered */}
        <div style={{ position: "absolute", bottom: 420, left: 60, zIndex: 15 }}>
          <CartoonCharacter type="reaper" isTalking={false} scale={1.3} />
        </div>
        <div style={{ position: "absolute", bottom: 420, right: 60, transform: "scaleX(-1)", zIndex: 15 }}>
          <CartoonCharacter type="martin" isTalking={false} isShocked={true} scale={1.2} />
        </div>

        {/* Speech Bubble */}
        <div
          style={{
            position: "absolute",
            bottom: 210,
            left: 0,
            right: 0,
            textAlign: "center",
            zIndex: 50,
          }}
        >
          <span
            style={{
              fontFamily: "'Arial Black', 'Impact', sans-serif",
              fontSize: 54,
              color: "#00DFD8",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textTransform: "uppercase",
              textShadow: "0 0 30px rgba(0, 223, 216, 0.8)",
            }}
          >
            Eh, ngomong-ngomong protes boleh bang! 🐟
          </span>
        </div>
      </Sequence>

      {/* 4. Bottom Video Progress Line */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: "100%",
          height: 12,
          backgroundColor: "rgba(255,255,255,0.15)",
          zIndex: 80,
        }}
      >
        <div
          style={{
            width: `${Math.min(100, (frame / 270) * 100)}%`,
            height: "100%",
            background: "linear-gradient(90deg, #FF007A, #7928CA, #00DFD8)",
            boxShadow: "0 0 20px #00DFD8",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
