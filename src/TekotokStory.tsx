import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, Sequence, spring, useVideoConfig } from "remotion";
import { CartoonTekotok } from "./components/CartoonTekotok";
import { SpeedLines } from "./components/SpeedLines";

export const TekotokStory: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF8E1", overflow: "hidden" }}>
      {/* 1. Cartoon Room Background */}
      {/* Wall */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "68%",
          background: "linear-gradient(180deg, #FDE68A 0%, #FBBF24 100%)",
          borderBottom: "10px solid #78350F",
        }}
      >
        {/* Cartoon Window */}
        <div
          style={{
            position: "absolute",
            top: 140,
            left: 80,
            width: 220,
            height: 280,
            backgroundColor: "#7DD3FC",
            border: "8px solid #000000",
            borderRadius: 16,
            overflow: "hidden",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
          }}
        >
          {/* Cartoon Clouds */}
          <div
            style={{
              position: "absolute",
              top: 30,
              left: Math.sin(frame * 0.05) * 20 + 20,
              width: 100,
              height: 40,
              backgroundColor: "#FFFFFF",
              borderRadius: 30,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 80,
              left: 100,
              width: 80,
              height: 35,
              backgroundColor: "#FFFFFF",
              borderRadius: 25,
            }}
          />
          {/* Window Panes */}
          <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 6, backgroundColor: "#000" }} />
          <div style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 6, backgroundColor: "#000" }} />
        </div>

        {/* Wall Poster */}
        <div
          style={{
            position: "absolute",
            top: 160,
            right: 80,
            width: 180,
            height: 220,
            backgroundColor: "#F43F5E",
            border: "6px solid #000000",
            borderRadius: 12,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 10px 20px rgba(0,0,0,0.2)",
            transform: "rotate(3deg)",
          }}
        >
          <div style={{ fontSize: 48 }}>⚡</div>
          <div style={{ fontFamily: "'Impact', sans-serif", fontSize: 24, color: "#FFF", letterSpacing: 2 }}>
            LUX
          </div>
        </div>
      </div>

      {/* Wooden Floor */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: "32%",
          backgroundColor: "#B45309",
        }}
      >
        {/* Floor Planks */}
        <div style={{ position: "absolute", top: "33%", left: 0, right: 0, height: 4, backgroundColor: "#78350F" }} />
        <div style={{ position: "absolute", top: "66%", left: 0, right: 0, height: 4, backgroundColor: "#78350F" }} />
      </div>

      {/* Top Title Pill */}
      <div
        style={{
          position: "absolute",
          top: 60,
          left: "50%",
          transform: "translateX(-50%)",
          background: "#000000",
          color: "#FFE600",
          padding: "10px 32px",
          borderRadius: 25,
          fontSize: 26,
          fontWeight: 900,
          fontFamily: "'Impact', 'Arial Black', sans-serif",
          letterSpacing: 3,
          boxShadow: "0 8px 30px rgba(0,0,0,0.4)",
          border: "3px solid #FFE600",
          zIndex: 80,
        }}
      >
        ✦ LUX ANIMATION ✦
      </div>

      {/* ========================================================================= */}
      {/* SCENE 1: Beto Angry at Traitor (Frames 0 - 105 / 3.5s)                     */}
      {/* ========================================================================= */}
      <Sequence from={0} durationInFrames={105}>
        <Audio src={staticFile("audio_anim/tekotok_scene1.wav")} volume={1.0} />
        <SpeedLines color="#FF0055" opacity={0.6} />

        {/* Beto Shouting & Pointing Finger */}
        {(() => {
          const betoSpring = spring({ frame, fps, config: { damping: 10, stiffness: 220 } });
          const shakeY = frame % 4 < 2 ? -6 : 6;
          return (
            <div
              style={{
                position: "absolute",
                bottom: 300,
                left: 120,
                transform: `scale(${1.4 * betoSpring}) translateY(${shakeY}px)`,
                zIndex: 30,
              }}
            >
              <CartoonTekotok isTalking={true} isAngry={true} scale={1.2} />
            </div>
          );
        })()}

        {/* Comic Dialogue Subtitle */}
        <div
          style={{
            position: "absolute",
            bottom: 150,
            left: 40,
            right: 40,
            textAlign: "center",
            zIndex: 60,
          }}
        >
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 54,
              color: "#FF0055",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textShadow: "0 0 30px rgba(255, 0, 85, 0.8)",
            }}
          >
            BARU KEMARIN LO KHIANATIN GUA!
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 46,
              color: "#FFE600",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              marginTop: 10,
            }}
          >
            SEKARANG NGAJAK GUA PERANG?! ⚡
          </div>
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 2: Beto Dramatic Close-Up Rant (Frames 105 - 255 / 5.0s)            */}
      {/* ========================================================================= */}
      <Sequence from={105} durationInFrames={150}>
        <Audio src={staticFile("audio_anim/tekotok_scene2.wav")} volume={1.0} />
        <SpeedLines color="#FFE600" opacity={0.5} />

        {/* Beto Close-Up Screaming with Camera Vibration */}
        {(() => {
          const sceneFrame = frame - 105;
          const vibX = sceneFrame % 2 === 0 ? -10 : 10;
          const vibY = sceneFrame % 3 === 0 ? -8 : 8;

          return (
            <div
              style={{
                position: "absolute",
                bottom: 240,
                left: "50%",
                transform: `translateX(-50%) translate(${vibX}px, ${vibY}px) scale(2.2)`,
                zIndex: 35,
              }}
            >
              <CartoonTekotok isTalking={true} isAngry={true} scale={1} />
            </div>
          );
        })()}

        {/* Flying Comic Sweat / Anger Emojis */}
        <div
          style={{
            position: "absolute",
            bottom: 780,
            left: "50%",
            transform: `translateX(-50%) translateY(${Math.sin((frame - 105) * 0.5) * 15}px)`,
            fontSize: 70,
            zIndex: 45,
            filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.6))",
          }}
        >
          💢 🤬 💢
        </div>

        {/* Kinetic Subtitles */}
        <div
          style={{
            position: "absolute",
            bottom: 120,
            left: 30,
            right: 30,
            textAlign: "center",
            zIndex: 60,
          }}
        >
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 58,
              color: "#FFE600",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textShadow: "0 0 35px rgba(255, 230, 0, 0.9)",
            }}
          >
            PASTI LU UDAH NGAMBIL:
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 48,
              color: "#FFFFFF",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 1.5,
              marginTop: 8,
            }}
          >
            PENONTON GUA! CONTENT CREATOR GUA! BUSINESS GUA! 🔥
          </div>
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 3: Sarcastic Confrontation (Frames 255 - 390 / 4.5s)                 */}
      {/* ========================================================================= */}
      <Sequence from={255} durationInFrames={135}>
        <Audio src={staticFile("audio_anim/tekotok_scene3.wav")} volume={1.0} />

        {/* Beto standing bewildered on the right */}
        <div
          style={{
            position: "absolute",
            bottom: 300,
            left: "50%",
            transform: "translateX(-50%) scale(1.6)",
            zIndex: 30,
          }}
        >
          <CartoonTekotok isTalking={true} isAngry={false} scale={1} />
        </div>

        {/* Comic Subtitles */}
        <div
          style={{
            position: "absolute",
            bottom: 140,
            left: 40,
            right: 40,
            textAlign: "center",
            zIndex: 60,
          }}
        >
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 52,
              color: "#00DFD8",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textShadow: "0 0 30px rgba(0, 223, 216, 0.8)",
            }}
          >
            BUKAN SAYA DOANG YANG NUMPANG IKLAN!
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 50,
              color: "#FFE600",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              marginTop: 8,
            }}
          >
            SIAPA?! INSTAGRAM! 📱
          </div>
        </div>
      </Sequence>

      {/* Progress Bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: "100%",
          height: 12,
          backgroundColor: "rgba(0,0,0,0.3)",
          zIndex: 90,
        }}
      >
        <div
          style={{
            width: `${Math.min(100, (frame / 390) * 100)}%`,
            height: "100%",
            background: "linear-gradient(90deg, #FF0055, #FFE600)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
