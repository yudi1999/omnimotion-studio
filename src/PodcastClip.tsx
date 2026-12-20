import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { PodcastClipProps } from "./types";
import { SpeakerFrame } from "./components/SpeakerFrame";
import { HookBanner } from "./components/HookBanner";
import { DynamicCaptions } from "./components/DynamicCaptions";
import { AudioVisualizer } from "./components/AudioVisualizer";
import { ProgressBar } from "./components/ProgressBar";
import { BRollOverlay } from "./components/BRollOverlay";

export const PodcastClip: React.FC<PodcastClipProps> = ({
  videoSrc,
  title,
  words,
  preset,
  waveform,
  faceTrack,
  hideCaptions = false,
  characterType = "tekotok",
  sceneStyle = "room",
}) => {
  const resolvedSrc = videoSrc.startsWith("http") ? videoSrc : staticFile(videoSrc);

  const presetName = (preset?.name || "").toLowerCase();
  const isCinematic = presetName.includes("renx") || presetName.includes("clippo") || presetName.includes("cinematic");

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* 1. Master Audio Track (Spoken dialogue from source video) */}
      <Audio src={resolvedSrc} volume={1.0} />

      {/* 2. Optional Moody Lo-Fi Bed for Cinematic style */}
      {isCinematic && (
        <Audio src={staticFile("music/ambient_lofi.wav")} volume={0.2} />
      )}

      {/* 3. Speaker Visual Canvas (Ambient Blurred Background for letterbox OR Full Bleed 9:16) */}
      <SpeakerFrame
        videoSrc={videoSrc}
        preset={preset}
        faceTrack={faceTrack}
        title={title}
        words={words}
        characterType={characterType}
        sceneStyle={sceneStyle}
      />

      {/* 4. Top Category Badge & Hook Title Banner */}
      <HookBanner title={title} preset={preset} isLetterbox={isCinematic} />

      {/* 5. Cinematic B-Roll Cross-Dissolve Overlay (for Renx/Cinematic) */}
      {isCinematic && <BRollOverlay />}

      {/* 6. Kinetic High-Retention Karaoke Captions (auto-hidden if video already has burned-in subtitles) */}
      {!hideCaptions && <DynamicCaptions words={words} preset={preset} />}

      {/* 7. Pulsing Neon Audio Waveform Visualizer at Lower Screen */}
      <AudioVisualizer
        waveform={waveform}
        glowColor={preset?.glow_color || "#00DFD8"}
        gradient={preset?.progress_gradient || "linear-gradient(180deg, #00DFD8, #7928CA)"}
      />

      {/* 8. Modern Video Progress Bar at the Bottom Edge */}
      <ProgressBar preset={preset} />
    </AbsoluteFill>
  );
};
