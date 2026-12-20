import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, Sequence, spring, useVideoConfig } from "remotion";
import { CartoonTekotok } from "./components/CartoonTekotok";
import { SpeedLines } from "./components/SpeedLines";

export const TekotokPelopor: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF8E1", overflow: "hidden" }}>
      {/* 1. Cartoon Room Background */}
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
          backgroundImage: "repeating-linear-gradient(90deg, #92400E 0, #92400E 12px, #B45309 12px, #B45309 140px)",
        }}
      />

      {/* Top Banner */}
      <div
        style={{
          position: "absolute",
          top: 60,
          left: "50%",
          transform: "translateX(-50%)",
          background: "linear-gradient(90deg, #F59E0B, #EF4444)",
          padding: "12px 32px",
          borderRadius: 30,
          border: "4px solid #000000",
          boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
          zIndex: 80,
        }}
      >
        <span style={{ fontFamily: "'Impact', sans-serif", fontSize: 32, color: "#FFF", letterSpacing: 2 }}>
          ⚡ LUX ANIMATION: SARKASME PELOPOR KONTEN
        </span>
      </div>

      {/* ========================================================================= */}
      {/* SCENE 1: Kompetisi Bisnis (Frames 0 - 120 / 4.0s)                          */}
      {/* ========================================================================= */}
      <Sequence from={0} durationInFrames={120}>
        <Audio src={staticFile("audio_anim/tekotok_kompetisi.wav")} volume={1.0} />
        <SpeedLines color="#EF4444" count={25} />

        <div
          style={{
            position: "absolute",
            bottom: 300,
            left: "50%",
            transform: `translateX(-50%) scale(${1.6 + Math.sin(frame * 0.4) * 0.06})`,
            zIndex: 30,
          }}
        >
          <CartoonTekotok isTalking={true} isAngry={true} scale={1} />
        </div>

        {/* Subtitles */}
        <div style={{ position: "absolute", bottom: 130, left: 30, right: 30, textAlign: "center", zIndex: 60 }}>
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 54,
              color: "#FFE600",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textShadow: "0 0 35px rgba(255, 230, 0, 0.9)",
            }}
          >
            TERUS TUH BISA BEDAIN GAK SIH?!
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 48,
              color: "#FFFFFF",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              marginTop: 8,
            }}
          >
            MANA PERANG, MANA KOMPETISI BISNIS?! ⚔️
          </div>
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 2: Mas di Pasar (Frames 120 - 315 / 6.5s)                           */}
      {/* ========================================================================= */}
      <Sequence from={120} durationInFrames={195}>
        <Audio src={staticFile("audio_anim/tekotok_pasar.wav")} volume={1.0} />

        <div
          style={{
            position: "absolute",
            bottom: 290,
            left: "50%",
            transform: "translateX(-50%) scale(1.45)",
            zIndex: 30,
          }}
        >
          <CartoonTekotok isTalking={true} isAngry={false} scale={1} />
        </div>

        {/* Subtitles */}
        <div style={{ position: "absolute", bottom: 120, left: 30, right: 30, textAlign: "center", zIndex: 60 }}>
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 48,
              color: "#00DFD8",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 1.5,
              textShadow: "0 0 30px rgba(0, 223, 216, 0.8)",
            }}
          >
            DI PASAR ORANG DAGANG IKAN SEBELAH-SEBELAHAN! 🐟
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 44,
              color: "#FFE600",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 1.5,
              marginTop: 8,
            }}
          >
            MAS BELAJAR BANYAK DARI INDOMARET & ALFAMART! 🏪
          </div>
        </div>
      </Sequence>

      {/* ========================================================================= */}
      {/* SCENE 3: Gue Pelopor (Frames 315 - 435 / 4.0s)                            */}
      {/* ========================================================================= */}
      <Sequence from={315} durationInFrames={120}>
        <Audio src={staticFile("audio_anim/tekotok_pelopor.wav")} volume={1.0} />
        <SpeedLines color="#F59E0B" count={30} />

        <div
          style={{
            position: "absolute",
            bottom: 270,
            left: "50%",
            transform: `translateX(-50%) scale(${1.9 + Math.sin(frame * 0.5) * 0.08})`,
            zIndex: 30,
          }}
        >
          <CartoonTekotok isTalking={true} isAngry={true} scale={1} />
        </div>

        {/* Subtitles */}
        <div style={{ position: "absolute", bottom: 120, left: 20, right: 20, textAlign: "center", zIndex: 60 }}>
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 54,
              color: "#FF2A2A",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textShadow: "0 0 40px rgba(255, 42, 42, 0.9)",
            }}
          >
            PERADABAN KONTEN INI TUH GUE YANG MULAI!
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 52,
              color: "#FFE600",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              marginTop: 8,
            }}
          >
            👑 GUE YANG PELOPOR! ⚡
          </div>
        </div>
      </Sequence>

      {/* Bottom Progress Bar */}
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
            width: `${Math.min(100, (frame / 435) * 100)}%`,
            height: "100%",
            background: "linear-gradient(90deg, #F59E0B, #EF4444)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
