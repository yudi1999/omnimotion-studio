import React from "react";
import { Composition } from "remotion";
import { PodcastClip } from "./PodcastClip";
import { PodcastClipProps } from "./types";
import { CartoonStory } from "./CartoonStory";
import { ViralMotionVideo } from "./ViralMotionVideo";
import { TekotokStory } from "./TekotokStory";
import { TekotokPelopor } from "./TekotokPelopor";
import { MotionExplainer } from "./MotionExplainer";
import { AnimeStudio, AnimeStudioProps } from "./AnimeStudio";
import { AnimeStudioV2 } from "./AnimeStudioV2";
import { PodcastThumbnail } from "./PodcastThumbnail";
import { QuoteStatus, QuoteStatusProps } from "./QuoteStatus";

const defaultProps: PodcastClipProps = {
  videoSrc: "sample.mp4",
  title: "TIPS SUKSES DI ERA ARTIFICIAL INTELLIGENCE",
  durationInSeconds: 15,
  words: [
    { text: "BANYAK", start: 0.5, end: 0.9, emoji: null },
    { text: "ORANG", start: 0.9, end: 1.2, emoji: null },
    { text: "MENGIRA", start: 1.2, end: 1.8, emoji: null },
    { text: "BAHWA", start: 1.8, end: 2.1, emoji: null },
    { text: "SUKSES", start: 2.2, end: 2.7, emoji: "🏆", is_highlight: true },
    { text: "ITU", start: 2.7, end: 3.0, emoji: null },
    { text: "KEBETULAN", start: 3.0, end: 3.8, emoji: null },
    { text: "PADAHAL", start: 4.0, end: 4.4, emoji: null },
    { text: "KUNCINYA", start: 4.4, end: 4.9, emoji: "🔑", is_highlight: true },
    { text: "ADALAH", start: 4.9, end: 5.3, emoji: null },
    { text: "KONSISTENSI", start: 5.4, end: 6.2, emoji: "🔥", is_highlight: true },
    { text: "DAN", start: 6.3, end: 6.6, emoji: null },
    { text: "EKSEKUSI", start: 6.7, end: 7.5, emoji: "🚀", is_highlight: true },
    { text: "TERUS", start: 7.6, end: 8.0, emoji: null },
    { text: "MENERUS", start: 8.1, end: 8.9, emoji: "💰", is_highlight: true },
  ],
  preset: {
    name: "Alex Hormozi",
    font_family: "'Impact', 'Arial Black', sans-serif",
    font_size: 60,
    active_color: "#FFE600",
    highlight_color: "#00FF66",
    inactive_color: "#FFFFFF",
    outline_color: "#000000",
    outline_width: 14,
    scale_bounce: 1.25,
    glow_color: "rgba(255, 230, 0, 0.9)",
    badge_bg: "linear-gradient(90deg, #FF007A, #7928CA)",
    badge_text: "✦ VIRAL PODCAST",
    progress_gradient: "linear-gradient(90deg, #FF007A 0%, #7928CA 50%, #00DFD8 100%)",
    progress_glow: "#00DFD8",
    speaker_border: "2px solid rgba(255, 255, 255, 0.2)",
    speaker_radius: 28,
    speaker_shadow: "0 25px 60px rgba(0,0,0,0.85)",
  },
  faceTrack: [
    { time: 0, cx: 0.5, cy: 0.45 },
    { time: 5, cx: 0.52, cy: 0.44 },
    { time: 10, cx: 0.48, cy: 0.46 },
    { time: 15, cx: 0.5, cy: 0.45 },
  ],
};

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="PodcastClip"
        component={PodcastClip as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.round(defaultProps.durationInSeconds * 30)}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultProps as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const fps = 30;
          const durationInSeconds = Number((props as unknown as PodcastClipProps).durationInSeconds || 15);
          return {
            durationInFrames: Math.max(30, Math.round(durationInSeconds * fps)),
            fps,
          };
        }}
      />

      {/* 2D Cartoon Character Animation (Vernalta / Comedy Skit Style) */}
      <Composition
        id="CartoonAnimation"
        component={CartoonStory}
        durationInFrames={280} // 9.3 seconds @ 30fps
        fps={30}
        width={1080}
        height={1920}
      />

      {/* Kinetic Viral Motion Graphics (Vernalta Real Voices + 3D Grid + Speedlines + Dynamic Meters) */}
      <Composition
        id="ViralMotionVideo"
        component={ViralMotionVideo}
        durationInFrames={270} // 9.0 seconds @ 30fps
        fps={30}
        width={1080}
        height={1920}
      />

      {/* 2D Animated Cartoon: Tekotok Real Character & Authentic YouTube Voice */}
      <Composition
        id="TekotokAnimation"
        component={TekotokStory}
        durationInFrames={390} // 13.0 seconds @ 30fps
        fps={30}
        width={1080}
        height={1920}
      />

      {/* 2D Animated Cartoon 2: Tekotok Pelopor Konten (Authentic YouTube Stems) */}
      <Composition
        id="TekotokPelopor"
        component={TekotokPelopor}
        durationInFrames={435} // 14.5 seconds @ 30fps
        fps={30}
        width={1080}
        height={1920}
      />

      {/* Sleek Dark-Tech Motion Graphics Explainer (TikTok @iminthisera style) */}
      <Composition
        id="MotionExplainer"
        component={MotionExplainer as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={Math.round(defaultProps.durationInSeconds * 30)}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultProps as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const fps = 30;
          const durationInSeconds = Number((props as unknown as PodcastClipProps).durationInSeconds || 15);
          return {
            durationInFrames: Math.max(30, Math.round(durationInSeconds * fps)),
            fps,
          };
        }}
      />

      {/* Multi-Scene 2D Animated Film Studio (9:16 Vertical - 30/60 FPS Dynamic) */}
      <Composition
        id="AnimeStudio"
        component={AnimeStudio as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={600}
        fps={60}
        width={1080}
        height={1920}
        defaultProps={{
          title: "FILM ANIMASI 2D",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 10,
          scenes: [],
          fps: 60,
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const p = props as unknown as AnimeStudioProps;
          const rawFps = Number(p.fps || 60);
          const fps = rawFps === 30 ? 30 : 60;
          const dur = Number(p.durationInSeconds || 10);
          return {
            durationInFrames: Math.max(fps, Math.round(dur * fps)),
            fps,
          };
        }}
      />

      {/* Multi-Scene 2D Animated Film Studio (16:9 YouTube Landscape - 30/60 FPS Dynamic) */}
      <Composition
        id="AnimeStudioLandscape"
        component={AnimeStudio as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={600}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{
          title: "PODKABAR",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 10,
          scenes: [],
          fps: 60,
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const p = props as unknown as AnimeStudioProps;
          const rawFps = Number(p.fps || 60);
          const fps = rawFps === 30 ? 30 : 60;
          const dur = Number(p.durationInSeconds || 10);
          return {
            durationInFrames: Math.max(fps, Math.round(dur * fps)),
            fps,
          };
        }}
      />

      <Composition
        id="AnimeStudioV2"
        component={AnimeStudioV2 as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={600}
        fps={60}
        width={1080}
        height={1920}
        defaultProps={{
          title: "PODKABAR V2",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 10,
          scenes: [],
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const p = props as unknown as AnimeStudioProps;
          const fps = p.fps === 30 ? 30 : 60;
          const dur = Number(p.durationInSeconds || 10);
          return { durationInFrames: Math.max(fps, Math.round(dur * fps)), fps };
        }}
      />
      <Composition
        id="AnimeStudioV2Landscape"
        component={AnimeStudioV2 as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={600}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          title: "PODKABAR V2",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 10,
          scenes: [],
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const p = props as unknown as AnimeStudioProps;
          const fps = p.fps === 30 ? 30 : 60;
          const dur = Number(p.durationInSeconds || 10);
          return { durationInFrames: Math.max(fps, Math.round(dur * fps)), fps };
        }}
      />

      <Composition
        id="PodcastThumbnail"
        component={PodcastThumbnail as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={1}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          title: "PODKABAR: FAKTA TERBARU",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 1,
          scenes: [],
          studioTheme: "futuristic",
          channelName: "PODKABAR",
        } as unknown as Record<string, unknown>}
      />
      <Composition
        id="PodcastThumbnailLandscape"
        component={PodcastThumbnail as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={1}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{
          title: "PODKABAR: FAKTA TERBARU",
          audioSrc: "audio_anim/tekotok_scene1.wav",
          durationInSeconds: 1,
          scenes: [],
          studioTheme: "futuristic",
          channelName: "PODKABAR",
        } as unknown as Record<string, unknown>}
      />

      <Composition
        id="QuoteStatus"
        component={QuoteStatus as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          quote: "Tenang bukan berarti kalah.\nKadang kita cuma lagi nyiapin langkah yang nggak perlu diumumkan.",
          author: "",
          tag: "CATATAN",
          theme: "obsidian_gold",
          bgm: "bgm/chill.mp3",
          durationInSeconds: 12,
          watermark: "@podkabar",
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const dur = Number((props as unknown as QuoteStatusProps).durationInSeconds || 12);
          return {
            durationInFrames: Math.max(90, Math.round(dur * 30)),
            fps: 30,
          };
        }}
      />
    </>
  );
};
