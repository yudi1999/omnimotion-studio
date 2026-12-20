import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, Sequence } from "remotion";
import { CartoonCharacter } from "./components/CartoonCharacter";

export const CartoonStory: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#9BE7FF", overflow: "hidden" }}>
      {/* 1. Header Banner */}
      <div
        style={{
          position: "absolute",
          top: 80,
          left: "50%",
          transform: "translateX(-50%)",
          background: "#52B788",
          color: "#FFFFFF",
          padding: "12px 36px",
          borderRadius: 18,
          fontSize: 38,
          fontWeight: 900,
          fontFamily: "'Impact', 'Arial Black', sans-serif",
          letterSpacing: 2,
          boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
          border: "4px solid #000",
          zIndex: 100,
        }}
      >
        VERNALTA TOON AI
      </div>

      {/* ======================================================== */}
      {/* SCENE 1: Fish Protesting on Floor (Frames 0 - 75 / 2.5s) */}
      {/* ======================================================== */}
      <Sequence from={0} durationInFrames={75}>
        <Audio src={staticFile("audio_anim/real_fish_protest.wav")} volume={1.0} />

        {/* Reaper looking down */}
        <div style={{ position: "absolute", bottom: 420, left: 80 }}>
          <CartoonCharacter type="reaper" isTalking={false} scale={1.4} />
        </div>

        {/* Fish flopping on the floor */}
        <div
          style={{
            position: "absolute",
            bottom: 440,
            left: "50%",
            transform: `translateX(-50%) translateY(${Math.sin(frame * 0.8) * 14}px) rotate(${Math.sin(frame * 0.8) * 12}deg)`,
          }}
        >
          <CartoonCharacter type="fish" scale={1.8} />
        </div>

        {/* Martin on right looking bewildered */}
        <div
          style={{
            position: "absolute",
            bottom: 420,
            right: 80,
            transform: "scaleX(-1)",
          }}
        >
          <CartoonCharacter type="martin" isTalking={false} scale={1.3} />
        </div>

        {/* Comic Dialogue */}
        <div
          style={{
            position: "absolute",
            bottom: 220,
            left: 0,
            right: 0,
            textAlign: "center",
          }}
        >
          <span
            style={{
              fontFamily: "'Arial Black', 'Impact', sans-serif",
              fontSize: 52,
              color: "#FFFFFF",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 1.5,
              textTransform: "uppercase",
            }}
          >
            Eh, ngomong-ngomong protes boleh bang?
          </span>
        </div>
      </Sequence>

      {/* ======================================================== */}
      {/* SCENE 2: Grim Reaper Angry at Martin (Frames 75 - 150 / 2.5s) */}
      {/* ======================================================== */}
      <Sequence from={75} durationInFrames={75}>
        <Audio src={staticFile("audio_anim/real_reaper_shout.wav")} volume={1.0} />

        {/* Grim Reaper shouting at Martin */}
        <div
          style={{
            position: "absolute",
            bottom: 420,
            left: 100,
            transform: `scale(1.6) translateY(${frame % 2 === 0 ? -4 : 4}px)`,
          }}
        >
          <CartoonCharacter type="reaper" isTalking={true} scale={1.5} />
        </div>

        {/* Martin shivering */}
        <div
          style={{
            position: "absolute",
            bottom: 420,
            right: 100,
            transform: `scaleX(-1) translate(${(frame % 2 === 0 ? -3 : 3)}px, 0px)`,
          }}
        >
          <CartoonCharacter type="martin" isShocked={true} scale={1.3} />
        </div>

        {/* Comic Subtitle */}
        <div
          style={{
            position: "absolute",
            bottom: 220,
            left: 0,
            right: 0,
            textAlign: "center",
          }}
        >
          <span
            style={{
              fontFamily: "'Arial Black', 'Impact', sans-serif",
              fontSize: 56,
              color: "#FF3366",
              WebkitTextStroke: "12px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            MARTIN! KENAPA KAU CABUT NYAWA DIA?!
          </span>
        </div>
      </Sequence>

      {/* ======================================================== */}
      {/* SCENE 3: Martin Panicked Stuttering (Frames 150 - 280 / 4.3s) */}
      {/* ======================================================== */}
      <Sequence from={150} durationInFrames={130}>
        <Audio src={staticFile("audio_anim/real_martin_panic.wav")} volume={1.0} />

        {/* Martin Close-up Shocked Stutter Shake */}
        <div
          style={{
            position: "absolute",
            bottom: 350,
            left: "50%",
            transform: `translateX(-50%) scale(2.2) translate(${(frame % 2 === 0 ? -8 : 8)}px, ${(frame % 3 === 0 ? -5 : 5)}px)`,
          }}
        >
          <CartoonCharacter type="martin" isTalking={true} isShocked={true} scale={1} />
        </div>

        {/* Stutter Comic Text */}
        <div
          style={{
            position: "absolute",
            bottom: 180,
            left: 0,
            right: 0,
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              fontSize: 68,
              color: "#FFE600",
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
              letterSpacing: 3,
            }}
          >
            EH EH TUBANG! ADUH ITU BANG...
          </div>
          <div
            style={{
              fontFamily: "'Arial Black', sans-serif",
              fontSize: 44,
              color: "#FFFFFF",
              WebkitTextStroke: "10px #000000",
              paintOrder: "stroke fill",
              marginTop: 10,
            }}
          >
            ITU APA ITU KAN...
          </div>
        </div>
      </Sequence>
    </AbsoluteFill>
  );
};
