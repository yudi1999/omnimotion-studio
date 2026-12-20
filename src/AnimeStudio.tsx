import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
} from "remotion";
import {
  StudioCharacter,
  StudioCharId,
  StudioMood,
  StudioPose,
  StudioProp,
} from "./components/StudioCharacter";
import { StudioBackground, StudioSceneEffect, PodcastForegroundDesk } from "./components/StudioBackground";
import { PodtoonStudio, type PodtoonStudioTheme } from "./components/PodtoonStudio";
import type { PodtoonCharId, PodtoonPose, PodtoonReaction } from "./components/PodtoonCharacter";
import { PodcastMotionStage, isHeroBentoBeat, type ChartData } from "./components/PodcastMotionStage";
import { NewsClipCutaway, type NewsClipData } from "./components/NewsClipCutaway";
import { AiMotionOverlay, type AiMotionData } from "./components/AiMotionOverlay";
import { Word } from "./types";

export interface AnimeSceneItem {
  id: number;
  character: PodtoonCharId | "tech_narrator";
  coStar?: PodtoonCharId | "none";
  sceneStyle: "room" | "cafe" | "office" | "cyber_grid" | "viral_action" | "podcast_studio";
  sceneEffect?: StudioSceneEffect;
  mood: StudioMood;
  camera?: "medium" | "closeup" | "dramatic_zoom";
  prop?: StudioProp;
  action?: "none" | "walk_in" | "jump_shock" | "lean_in" | "shake_panic";
  badge?: string;
  overlayText?: string;
  sfx?: string;
  newsClip?: NewsClipData | null;
  chartData?: ChartData | null;
  aiMotion?: AiMotionData | null;
  dialog: string;
  startSec: number;
  endSec: number;
  words: Word[];
}

export interface AnimeStudioProps {
  title: string;
  audioSrc: string;
  durationInSeconds: number;
  scenes: AnimeSceneItem[];
  audioEnvelope?: number[];
  studioTheme?: PodtoonStudioTheme;
  cleanMode?: boolean;
  channelName?: string;
  watermarkText?: string;
  sources?: string[];
  fps?: number;
}

function inferPose(mood: StudioMood, dialog: string): PodtoonPose {
  const d = (dialog || "").toLowerCase();
  if (mood === "panic") {
    return d.includes("aduh") || d.includes("gawat") || d.includes("parah") ? "facepalm" : "cheer";
  }
  if (mood === "angry") return "point";
  if (d.includes("?") || d.includes("kenapa") || d.includes("gimana") || d.includes("kok")) return "shrug";
  if (d.includes("pikir") || d.includes("mungkin") || d.includes("padahal") || d.includes("sebenarnya")) return "think";
  if (mood === "happy") return "cheer";
  return "talk";
}

function getPodcastShotTarget(
  sc: AnimeSceneItem,
  idx: number,
  total: number,
  isLeft: boolean,
  hasDual: boolean,
  isLandscape: boolean
): { scale: number; panX: number; y: number } {
  const mode = sc.camera || "medium";
  if (!hasDual) {
    if (mode === "closeup") return { scale: 1.38, panX: 0, y: -45 };
    if (mode === "dramatic_zoom") return { scale: 1.28, panX: 0, y: -26 };
    if (idx === 0) return { scale: 1.26, panX: 0, y: -22 };
    return { scale: 1.04, panX: 0, y: 0 };
  }
  const isWideTopicBeat =
    idx === 0 ||
    idx === total - 1 ||
    (idx >= 4 && idx % 2 === 0);
  if (isWideTopicBeat) {
    return { scale: idx === total - 1 ? 1.0 : 1.04, panX: 0, y: 0 };
  }
  // Active-speaker tight framing: zoom 1.38x-1.46x onto speaking host
  const zoomScale = mode === "dramatic_zoom" ? 1.46 : mode === "closeup" ? 1.44 : 1.40;
  const panAmp = isLandscape ? 320 : 265;
  const yShift = isLandscape ? -45 : -75;
  return { scale: zoomScale, panX: isLeft ? panAmp : -panAmp, y: yShift };
}

export const AnimeStudio: React.FC<AnimeStudioProps> = ({
  title,
  audioSrc,
  scenes = [],
  audioEnvelope,
  studioTheme = "warm",
  cleanMode = false,
  channelName = "PODKABAR",
  watermarkText = "",
  sources = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isLandscape = width > height;
  const currentTime = frame / fps;
  const resolvedAudio = audioSrc.startsWith("http") ? audioSrc : staticFile(audioSrc);

  const activeSceneIdx = Math.max(
    0,
    scenes.findIndex((s, idx) => {
      const nextStart = idx + 1 < scenes.length ? scenes[idx + 1].startSec : s.endSec + 1.0;
      return currentTime >= (idx === 0 ? 0 : s.startSec) && currentTime < nextStart;
    })
  );
  const scene = scenes[activeSceneIdx] || scenes[0];

  if (!scene) {
    return <AbsoluteFill style={{ backgroundColor: "#07090E" }} />;
  }

  const sceneStartFrame = Math.round(scene.startSec * fps);
  const sceneEndFrame = Math.round(scene.endSec * fps);
  const localFrame = Math.max(0, frame - sceneStartFrame);
  const sceneFrames = Math.max(15, sceneEndFrame - sceneStartFrame);

  const prevScene = activeSceneIdx > 0 ? scenes[activeSceneIdx - 1] : null;
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.6 },
  });
  // Smooth ease for pose/card transitions + snappy 5-6 frame whip-pan for active speaker cuts
  const sceneEase = spring({
    frame: localFrame,
    fps,
    config: { damping: 22, stiffness: 95, mass: 0.85 },
  });
  const whipEase = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 330, mass: 0.45 },
  });

  const isPodcastStage = scene.sceneStyle === "podcast_studio";
  const isIntense = scene.mood === "angry" || scene.mood === "panic";
  const isFireOrPanic = scene.mood === "panic" || scene.sceneEffect === "fire";
  const cameraMode = scene.camera || "medium";
  const f30 = frame * (30 / fps);
  const lf30 = localFrame * (30 / fps);

  // Subtle handheld cameraman drift so studio feels organic, never frozen
  const handheldY = Math.sin(f30 * 0.04) * 4;
  const handheldX = Math.cos(f30 * 0.032) * 2.5;

  // Brief impact shake ONLY in non-podcast 2D cartoons; never vibrate Podcast Studio hosts nonstop
  const impactDecay = !isPodcastStage && isFireOrPanic && lf30 < 14 ? 1 - lf30 / 14 : 0;
  const shakeX = impactDecay > 0 ? Math.sin(f30 * 1.15) * 4.0 * impactDecay : 0;
  const shakeY = impactDecay > 0 ? Math.cos(f30 * 1.35) * 3.0 * impactDecay : 0;

  // Word-synced lip-sync + gentle squash & stretch
  const sceneWords = scene.words || [];
  const spokenWordObj = sceneWords.find(
    (w) => currentTime >= w.start - 0.04 && currentTime <= w.end + 0.04
  );
  const isSpeakingNow = Boolean(spokenWordObj);
  const activeSpokenWord = spokenWordObj ? spokenWordObj.text : "";
  const activeWordProgress = spokenWordObj
    ? Math.max(0, Math.min(1, (currentTime - spokenWordObj.start) / Math.max(0.06, spokenWordObj.end - spokenWordObj.start)))
    : 0;
  const talkBounce = isSpeakingNow ? Math.abs(Math.sin(f30 * 0.38)) : 0;
  const squashX = 1 + (activeSceneIdx === 0 ? (1 - enter) * 0.12 : 0) - talkBounce * 0.025;
  const squashY = 1 - (activeSceneIdx === 0 ? (1 - enter) * 0.10 : 0) + talkBounce * 0.032;
  const slideLeftX = activeSceneIdx === 0 ? interpolate(enter, [0, 1], [-65, 0]) : 0;
  const slideRightX = activeSceneIdx === 0 ? interpolate(enter, [0, 1], [65, 0]) : 0;
  const walkBounceY =
    (activeSceneIdx === 0 || scene.action === "walk_in") && lf30 < 24
      ? Math.abs(Math.sin(lf30 * 0.65)) * 14 * (1 - enter)
      : 0;
  const actionJumpY =
    scene.action === "jump_shock" && lf30 < 20
      ? Math.abs(Math.sin((lf30 / 20) * Math.PI * 2)) * 28
      : 0;
  const leftIdleBobY = Math.sin(f30 * 0.085) * 2.8;
  const rightIdleBobY = Math.sin(f30 * 0.085 + 1.5) * 2.8;
  const showSpeedLines = isIntense || cameraMode === "dramatic_zoom" || scene.action === "jump_shock";
  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, durationInFrames - 1)) * 100));
  const actionShakeX =
    !isPodcastStage && scene.action === "shake_panic" && localFrame < 18
      ? Math.sin(frame * 1.1) * 4.0 * (1 - localFrame / 18)
      : 0;

  const CHUNK_SIZE = 4;
  const chunks: Word[][] = [];
  for (let i = 0; i < sceneWords.length; i += CHUNK_SIZE) {
    chunks.push(sceneWords.slice(i, i + CHUNK_SIZE));
  }
  const activeChunkIdxRaw = chunks.findIndex((c, ci) => {
    const s = ci === 0 ? scene.startSec : c[0].start;
    const nextS = ci + 1 < chunks.length ? chunks[ci + 1][0].start : scene.endSec + 1.0;
    return currentTime >= s && currentTime < nextS;
  });
  const activeChunkIdx =
    activeChunkIdxRaw >= 0 ? activeChunkIdxRaw : chunks.length > 0 ? chunks.length - 1 : -1;
  const activeChunk = activeChunkIdx >= 0 ? chunks[activeChunkIdx] : undefined;
  let activeWordIdx = 0;
  if (activeChunk) {
    for (let wi = 0; wi < activeChunk.length; wi++) {
      if (currentTime >= activeChunk[wi].start) activeWordIdx = wi;
    }
  }
  const activeWordObj = activeChunk ? activeChunk[activeWordIdx] : undefined;
  const emphasisFrame = activeWordObj
    ? Math.max(0, Math.round((currentTime - activeWordObj.start) * fps))
    : localFrame;

  const isCastId = (c: unknown): c is PodtoonCharId =>
    c === "raka" || c === "dito" || c === "kael" || c === "sari" || c === "dimas";
  const toStudioChar = (c: PodtoonCharId): StudioCharId => (c === "dimas" ? "dito" : c);
  const charId: PodtoonCharId = isCastId(scene.character) ? scene.character : "raka";
  const coStarId = scene.coStar && scene.coStar !== "none" && scene.coStar !== charId ? scene.coStar : null;

  // Fixed stage blocking: lock left & right character positions from Scene 1 so they NEVER swap sides!
  const firstScene = scenes[0];
  const firstLeft: PodtoonCharId = isCastId(firstScene.character) ? firstScene.character : "raka";
  const inferredOther = scenes.find((s) => isCastId(s.character) && s.character !== firstLeft)?.character;
  const firstRight: PodtoonCharId | null =
    firstScene.coStar && firstScene.coStar !== "none" && firstScene.coStar !== firstLeft
      ? firstScene.coStar
      : inferredOther && isCastId(inferredOther)
        ? inferredOther
        : null;

  const hasDualStage = Boolean(coStarId || firstRight);
  const leftStageChar: PodtoonCharId = firstRight ? firstLeft : charId;
  const rightStageChar: PodtoonCharId | null = firstRight
    ? firstRight
    : coStarId;

  const isLeftSpeaking = !hasDualStage || charId === leftStageChar;
  const prevCharId: PodtoonCharId = prevScene && isCastId(prevScene.character) ? prevScene.character : "raka";
  const prevIsLeftSpeaking = !hasDualStage || prevCharId === leftStageChar;
  const actionLeanX =
    scene.action === "lean_in" ? interpolate(sceneEase, [0, 1], [0, isLeftSpeaking ? 22 : -22]) : 0;

  const hasNewsClipNow = Boolean(scene.newsClip && scene.newsClip.headline);
  const hasAiMotionNow = Boolean(activeSceneIdx > 0 && scene.aiMotion && scene.aiMotion.svgCode && !hasNewsClipNow && !scene.chartData);
  const isHeroBeat =
    isPodcastStage &&
    !hasNewsClipNow &&
    !hasAiMotionNow &&
    (!!scene.chartData || isHeroBentoBeat(scene.dialog, scene.overlayText, scene.prop, activeSceneIdx, scenes.length));
  // Hero Bento Widget stays active 2.0-2.5s; then spotlight restores & camera zooms into tight close-up
  const heroWindowFrames = isHeroBeat
    ? Math.min(Math.round(sceneFrames * 0.64), Math.round(fps * 2.5))
    : 0;
  const spotInSpring = isHeroBeat
    ? spring({ frame: localFrame, fps, config: { damping: 14, stiffness: 150 } })
    : 0;
  const spotOutSpring = isHeroBeat
    ? spring({
        frame: Math.max(0, localFrame - Math.max(10, heroWindowFrames - Math.round(fps * 0.3))),
        fps,
        config: { damping: 15, stiffness: 160 },
      })
    : 0;
  const spotlightAmount = isHeroBeat ? Math.max(0, Math.min(1, spotInSpring - spotOutSpring)) : 0;

  const baseShot = getPodcastShotTarget(scene, activeSceneIdx, scenes.length, isLeftSpeaking, hasDualStage, isLandscape);
  const prevBaseShot = prevScene
    ? getPodcastShotTarget(prevScene, activeSceneIdx - 1, scenes.length, prevIsLeftSpeaking, hasDualStage, isLandscape)
    : { scale: 1.0, panX: 0, y: 0 };

  const aiWindowFrames =
    activeSceneIdx > 0 && scene.aiMotion && scene.aiMotion.svgCode && !hasNewsClipNow && !scene.chartData
      ? Math.min(sceneFrames, Math.round(fps * 4.2))
      : 0;
  const postCardWindow = isHeroBeat ? heroWindowFrames : aiWindowFrames;
  // Any speaker talking > 2.5s-4.2s (even after Hero Bento or AI SVG exits!) cuts into snappy Tight Close-Up (1.42x-1.46x)
  const postHeroCut =
    (isHeroBeat || aiWindowFrames > 0) && activeSceneIdx < scenes.length - 1 && sceneFrames > postCardWindow + Math.round(fps * 0.6)
      ? spring({
          frame: Math.max(0, localFrame - Math.max(12, postCardWindow - Math.round(fps * 0.1))),
          fps,
          config: { damping: 15, stiffness: 300, mass: 0.45 },
        })
      : 0;
  const tightScale = cameraMode === "dramatic_zoom" ? 1.48 : 1.44;
  const tightPanX = (isLandscape ? 320 : 265) * (isLeftSpeaking ? 1 : -1);
  const tightY = isLandscape ? -45 : -75;

  const prevFinalShot =
    prevScene && isPodcastStage && isHeroBentoBeat(prevScene.dialog, prevScene.overlayText, prevScene.prop, activeSceneIdx - 1, scenes.length) && activeSceneIdx - 1 < scenes.length - 1
      ? { scale: tightScale, panX: (isLandscape ? 320 : 265) * (prevIsLeftSpeaking ? 1 : -1), y: tightY }
      : prevBaseShot;

  const camEase = isPodcastStage ? whipEase : sceneEase;
  const dramaticCreep =
    cameraMode === "dramatic_zoom"
      ? interpolate(localFrame, [0, sceneFrames], [0, 0.05], { extrapolateRight: "clamp" })
      : 0;
  const stageScale = interpolate(camEase, [0, 1], [prevFinalShot.scale, baseShot.scale]) + dramaticCreep;
  const stageY = interpolate(camEase, [0, 1], [prevFinalShot.y, baseShot.y]);
  const stagePanX = interpolate(camEase, [0, 1], [prevFinalShot.panX, baseShot.panX]);

  const camScale = interpolate(postHeroCut, [0, 1], [stageScale, tightScale]);
  const camY = interpolate(postHeroCut, [0, 1], [stageY, tightY]);
  const focusPanX = interpolate(postHeroCut, [0, 1], [stagePanX, tightPanX]);

  const isCinematic = isIntense || cameraMode === "closeup" || cameraMode === "dramatic_zoom";
  const prevIsCinematic = prevScene
    ? prevScene.mood === "angry" ||
      prevScene.mood === "panic" ||
      prevScene.camera === "closeup" ||
      prevScene.camera === "dramatic_zoom"
    : false;
  const cinematicAmount = interpolate(
    sceneEase,
    [0, 1],
    [prevIsCinematic ? 1 : 0, isCinematic ? 1 : 0]
  );

  const charLabel =
    charId === "dito"
      ? "🤓 DITO"
      : charId === "dimas"
      ? "😎 DIMAS"
      : charId === "kael"
      ? "🧥 BANG KAEL"
      : charId === "sari"
      ? "👩 SARI"
      : "🧢 RAKA";
  // Only subtle fade if changing physical location; no dark flash on same-room dialogue cuts!
  const locationChanged = Boolean(prevScene && prevScene.sceneStyle !== scene.sceneStyle);
  const transitionOpacity = locationChanged
    ? interpolate(localFrame, [0, 6], [0.75, 1], { extrapolateRight: "clamp" })
    : 1;

  const speakerPoseBase = inferPose(scene.mood, scene.dialog);
  // Speech-beat pose variation across chunks within the same scene
  const chunkCyclePoses: PodtoonPose[] =
    scene.mood === "panic"
      ? ["cheer", "facepalm"]
      : scene.mood === "angry"
      ? ["point", "shrug"]
      : ["talk", "point", "think", "shrug"];
  const getChunkPose = (ci: number): PodtoonPose => {
    if (ci <= 0) return speakerPoseBase;
    return chunkCyclePoses[ci % chunkCyclePoses.length];
  };
  const safeChunkIdx = Math.max(0, activeChunkIdx);
  const chunkStartSec =
    activeChunk && activeChunk.length > 0 ? (safeChunkIdx === 0 ? scene.startSec : activeChunk[0].start) : scene.startSec;
  const chunkLocalFrame = Math.max(0, frame - Math.round(chunkStartSec * fps));
  const chunkEase = spring({
    frame: chunkLocalFrame,
    fps,
    config: { damping: 18, stiffness: 95, mass: 0.8 },
  });
  const isOpeningGreeting =
    activeSceneIdx === 0 &&
    localFrame < Math.round(sceneFrames * 0.90) &&
    (/halo|hai|selamat|kembali lagi|welcome|apa kabar|podcast/i.test(scene.dialog) || isPodcastStage);
  const isClosingCta =
    activeSceneIdx === scenes.length - 1 &&
    /subscribe|komen|pendapat|menurut kalian|follow|like/i.test(scene.dialog);
  const speakerLookDir: "center" | "left" | "right" =
    isOpeningGreeting || isClosingCta ? "center" : "right";
  const speakerPose: PodtoonPose = isOpeningGreeting ? "wave" : getChunkPose(safeChunkIdx);
  const prevSpeakerInScene =
    isOpeningGreeting ? "wave" : safeChunkIdx > 0 ? getChunkPose(safeChunkIdx - 1) : speakerPoseBase;

  const prevIsIntense = prevScene ? prevScene.mood === "angry" || prevScene.mood === "panic" : false;
  const prevSpeakerPose = prevScene ? inferPose(prevScene.mood, prevScene.dialog) : "idle";

  const leftPose: PodtoonPose = isLeftSpeaking ? speakerPose : isIntense ? "facepalm" : "idle";
  const prevLeftPose: PodtoonPose =
    isLeftSpeaking && safeChunkIdx > 0
      ? prevSpeakerInScene
      : prevScene
      ? prevIsLeftSpeaking
        ? prevSpeakerPose
        : prevIsIntense
        ? "facepalm"
        : "idle"
      : leftPose;

  const rightPose: PodtoonPose = !isLeftSpeaking ? speakerPose : isIntense ? "facepalm" : "idle";
  const prevRightPose: PodtoonPose =
    !isLeftSpeaking && safeChunkIdx > 0
      ? prevSpeakerInScene
      : prevScene
      ? !prevIsLeftSpeaking
        ? prevSpeakerPose
        : prevIsIntense
        ? "facepalm"
        : "idle"
      : rightPose;

  const leftPoseBlend = isLeftSpeaking && safeChunkIdx > 0 ? chunkEase : sceneEase;
  const rightPoseBlend = !isLeftSpeaking && safeChunkIdx > 0 ? chunkEase : sceneEase;

  // Shock anticipation bounce on intense lines
  const shockPop = isIntense && localFrame < 14 ? Math.sin((localFrame / 14) * Math.PI) * 0.06 : 0;
  const effSquashX = squashX + shockPop;
  const effSquashY = squashY - shockPop;

  const leftScale = prevScene
    ? interpolate(sceneEase, [0, 1], [prevIsLeftSpeaking ? 1.0 : 0.93, isLeftSpeaking ? 1.0 : 0.93])
    : isLeftSpeaking
    ? 1.0
    : 0.93;
  const rightScale = prevScene
    ? interpolate(sceneEase, [0, 1], [!prevIsLeftSpeaking ? 1.0 : 0.93, !isLeftSpeaking ? 1.0 : 0.93])
    : !isLeftSpeaking
    ? 1.0
    : 0.93;

  // Prop persistence: if coffee is used in this location, BOTH characters keep their coffee cup across scenes!
  const locationHasCoffee = scenes.some(
    (s) => s.sceneStyle === scene.sceneStyle && s.prop === "coffee"
  );
  const leftProp: StudioProp =
    scene.prop === "coffee" || locationHasCoffee
      ? "coffee"
      : isLeftSpeaking
      ? scene.prop || "none"
      : "none";
  const rightProp: StudioProp =
    scene.prop === "coffee" || locationHasCoffee
      ? "coffee"
      : !isLeftSpeaking
      ? scene.prop || "none"
      : "none";

  const envIdx =
    audioEnvelope && audioEnvelope.length > 0
      ? Math.min(audioEnvelope.length - 1, Math.round((frame / Math.max(1, durationInFrames)) * audioEnvelope.length))
      : 0;
  const currentAudioLevel =
    audioEnvelope && audioEnvelope.length > 0
      ? audioEnvelope[envIdx] ?? 0
      : isSpeakingNow
      ? 0.48
      : 0;

  const dLower = (scene.dialog || "").toLowerCase();
  const listenerReaction: PodtoonReaction =
    scene.mood === "panic" || scene.sceneEffect === "fire"
      ? "!"
      : scene.dialog.includes("?")
      ? "?"
      : scene.mood === "happy" && (dLower.includes("haha") || dLower.includes("kocak") || dLower.includes("setuju"))
      ? "laugh"
      : scene.mood === "angry"
      ? "sweat"
      : "none";

  const isCleanVisual = Boolean(cleanMode || studioTheme === "futuristic");
  const speakerChanged = !prevScene || prevCharId !== charId;
  const ltEndFrm = Math.round(fps * 2.5);
  const showLowerThird =
    scene.sceneStyle === "podcast_studio" &&
    speakerChanged &&
    !hasNewsClipNow &&
    !hasAiMotionNow &&
    localFrame < ltEndFrm;
  const lowerThirdOpacity = showLowerThird
    ? interpolate(localFrame, [0, 10, Math.max(14, ltEndFrm - 16), ltEndFrm], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;
  const lowerThirdSlide = interpolate(sceneEase, [0, 1], [-45, 0]);
  const speakerRole =
    charId === "dito" || charId === "dimas" ? "CO-HOST" : charId === "kael" || charId === "sari" ? "SPECIAL GUEST" : "MAIN HOST";
  const speakerNameOnly =
    charId === "dito" ? "DITO" : charId === "dimas" ? "DIMAS" : charId === "kael" ? "BANG KAEL" : charId === "sari" ? "SARI" : "RAKA";

  // Extract a punchy keyword for Floating Topic / B-Roll Card
  const topicCardWords = (scene.dialog || "")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 5)
    .slice(0, 3)
    .join(" ")
    .toUpperCase();
  const showTopicCard =
    !isCleanVisual &&
    scene.sceneStyle === "podcast_studio" &&
    Boolean(topicCardWords) &&
    (scene.prop === "idea" || cameraMode === "dramatic_zoom" || isIntense) &&
    localFrame >= 8 &&
    localFrame <= 85;
  const showHookBanner = !isCleanVisual && scene.sceneStyle === "podcast_studio" && activeSceneIdx === 0 && frame < 85;

  const useHypeMusic = scenes.some((s) => s.sceneStyle === "cyber_grid" || s.mood === "angry");

  return (
    <AbsoluteFill style={{ backgroundColor: "#07090E", overflow: "hidden", opacity: transitionOpacity }}>
      <Audio src={resolvedAudio} volume={1.0} />
      <Audio src={staticFile(useHypeMusic ? "music/hype_beat.wav" : "music/ambient_lofi.wav")} volume={0.13} />

      {/* Contextual SFX on each scene transition */}
      {scenes.map((sc, idx) => {
        const explicitSfx =
          sc.sfx && ["cash", "ding", "whoosh", "pop", "boom"].includes(sc.sfx) ? `sfx/${sc.sfx}.wav` : null;
        const sfxPath =
          explicitSfx ||
          (sc.sfx === "none"
            ? null
            : sc.mood === "panic" || sc.mood === "angry"
            ? "sfx/boom.wav"
            : sc.camera === "dramatic_zoom"
            ? "sfx/whoosh.wav"
            : sc.prop === "money"
            ? "sfx/cash.wav"
            : sc.prop === "idea"
            ? "sfx/ding.wav"
            : idx > 0
            ? "sfx/pop.wav"
            : null);
        const startFrm = Math.max(1, Math.round(sc.startSec * fps));
        const fpsScale = fps / 30;
        const hasCounterMotion =
          sc.sceneStyle === "podcast_studio" &&
          (idx === 4 || idx === 6 || idx === 8 || /cuan|uang|konten|umkm|produk|e-book|stiker|solusi|chatbot/i.test(sc.dialog || ""));
        return (
          <React.Fragment key={sc.id}>
            {sfxPath && (
              <Sequence from={startFrm} durationInFrames={Math.round(24 * fpsScale)}>
                <Audio src={staticFile(sfxPath)} volume={sfxPath === "sfx/pop.wav" ? 0.14 : 0.20} />
              </Sequence>
            )}
            {sc.sceneStyle === "podcast_studio" && (
              <Sequence from={startFrm + Math.round(1 * fpsScale)} durationInFrames={Math.round(14 * fpsScale)}>
                <Audio src={staticFile("sfx/ui_whoosh.wav")} volume={0.15} />
              </Sequence>
            )}
            {hasCounterMotion &&
              [10, 13, 16, 19, 22].map((off) => (
                <Sequence key={`tk-${sc.id}-${off}`} from={startFrm + Math.round(off * fpsScale)} durationInFrames={Math.round(4 * fpsScale)}>
                  <Audio src={staticFile("sfx/tick.wav")} volume={0.13} />
                </Sequence>
              ))}
          </React.Fragment>
        );
      })}

      {/* PodTOON Illustrated Anime Podcast Studio for podcast_studio; 2D Stage for Cafe/Office/Room */}
      {scene.sceneStyle === "podcast_studio" ? (
        <PodtoonStudio
          title={title}
          leftChar={leftStageChar}
          rightChar={rightStageChar}
          isLeftSpeaking={isLeftSpeaking}
          speakerMood={scene.mood}
          leftPose={leftPose}
          prevLeftPose={prevLeftPose}
          leftPoseBlend={leftPoseBlend}
          rightPose={rightPose}
          prevRightPose={prevRightPose}
          rightPoseBlend={rightPoseBlend}
          isSpeakingNow={isSpeakingNow}
          audioLevel={currentAudioLevel}
          activeWord={activeSpokenWord}
          wordProgress={activeWordProgress}
          listenerReaction={listenerReaction}
          speakerLookDir={speakerLookDir}
          bothLookCenter={isOpeningGreeting || isClosingCta}
          leftProp={leftProp}
          rightProp={rightProp}
          cameraMode={cameraMode}
          studioTheme={studioTheme}
          cleanMode={isCleanVisual}
          isIntense={isIntense}
          channelName={channelName}
          focusPanX={focusPanX}
          camScale={camScale}
          camY={camY}
          handheldX={handheldX}
          handheldY={handheldY}
          emphasisFrame={emphasisFrame}
          spotlightAmount={spotlightAmount}
          shakeX={shakeX}
          shakeY={shakeY}
        />
      ) : (
      <AbsoluteFill
        style={{
          transform: `translate(${shakeX + focusPanX}px, ${camY + shakeY}px) scale(${camScale})`,
          transformOrigin: "center 55%",
        }}
      >
        <StudioBackground
          sceneStyle={scene.sceneStyle}
          title={title}
          isIntense={isIntense}
          sceneEffect={scene.sceneEffect || "none"}
          parallaxX={focusPanX}
        />

        {rightStageChar ? (
          <>
            {/* Fixed Left Stage Character */}
            <div
              style={{
                position: "absolute",
                bottom: (isLandscape ? 140 : 430) + walkBounceY + leftIdleBobY + (isLeftSpeaking ? actionJumpY : 0),
                left: isLandscape ? "32%" : "29%",
                transform: `translateX(calc(-50% + ${slideLeftX + (isLeftSpeaking ? actionLeanX + actionShakeX : 0)}px))`,
                zIndex: isLeftSpeaking ? 16 : 14,
              }}
            >
              <StudioCharacter
                character={toStudioChar(leftStageChar)}
                mood={isLeftSpeaking ? scene.mood : isIntense ? "panic" : "normal"}
                prop={leftProp}
                pose={leftPose === "think" ? "idle" : leftPose === "wave" ? "cheer" : leftPose}
                prevPose={prevLeftPose === "think" ? "idle" : prevLeftPose === "wave" ? "cheer" : prevLeftPose}
                poseBlend={leftPoseBlend}
                lookDir="right"
                reactionIcon={!isLeftSpeaking && (listenerReaction === "!" || listenerReaction === "?") ? listenerReaction : "none"}
                isTalking={isLeftSpeaking ? isSpeakingNow : false}
                audioLevel={isLeftSpeaking ? currentAudioLevel : 0}
                activeWord={isLeftSpeaking ? activeSpokenWord : ""}
                wordProgress={isLeftSpeaking ? activeWordProgress : 0}
                scale={isLandscape ? leftScale * 0.94 : leftScale}
                squashX={isLeftSpeaking ? effSquashX : 1}
                squashY={isLeftSpeaking ? effSquashY : 1}
                sceneLocalFrame={localFrame}
                hasHeadphones={false}
                is3D={false}
              />
            </div>
            {/* Fixed Right Stage Character (always faces left toward partner) */}
            <div
              style={{
                position: "absolute",
                bottom: (isLandscape ? 140 : 430) + walkBounceY + rightIdleBobY + (!isLeftSpeaking ? actionJumpY : 0),
                left: isLandscape ? "68%" : "72%",
                transform: `translateX(calc(-50% + ${slideRightX + (!isLeftSpeaking ? actionLeanX + actionShakeX : 0)}px)) scaleX(-1)`,
                zIndex: !isLeftSpeaking ? 16 : 14,
              }}
            >
              <StudioCharacter
                character={toStudioChar(rightStageChar)}
                mood={!isLeftSpeaking ? scene.mood : isIntense ? "panic" : "normal"}
                prop={rightProp}
                pose={rightPose === "think" ? "idle" : rightPose === "wave" ? "cheer" : rightPose}
                prevPose={prevRightPose === "think" ? "idle" : prevRightPose === "wave" ? "cheer" : prevRightPose}
                poseBlend={rightPoseBlend}
                lookDir="right"
                reactionIcon={isLeftSpeaking && (listenerReaction === "!" || listenerReaction === "?") ? listenerReaction : "none"}
                isTalking={!isLeftSpeaking ? isSpeakingNow : false}
                audioLevel={!isLeftSpeaking ? currentAudioLevel : 0}
                activeWord={!isLeftSpeaking ? activeSpokenWord : ""}
                wordProgress={!isLeftSpeaking ? activeWordProgress : 0}
                isMirrored={true}
                scale={isLandscape ? rightScale * 0.94 : rightScale}
                squashX={!isLeftSpeaking ? effSquashX : 1}
                squashY={!isLeftSpeaking ? effSquashY : 1}
                sceneLocalFrame={localFrame}
                hasHeadphones={false}
                is3D={false}
              />
            </div>
          </>
        ) : (
          <div
            style={{
              position: "absolute",
              bottom: isLandscape ? 140 : 430,
              left: "50%",
              transform: `translateX(-50%)`,
              zIndex: 15,
            }}
          >
            <StudioCharacter
              character={toStudioChar(charId)}
              mood={scene.mood}
              prop={scene.prop || "none"}
              pose={speakerPose === "think" ? "idle" : speakerPose === "wave" ? "cheer" : speakerPose}
              lookDir="center"
              isTalking={isSpeakingNow}
              audioLevel={currentAudioLevel}
              activeWord={activeSpokenWord}
              wordProgress={activeWordProgress}
              scale={isLandscape ? 1.02 : 1.12}
              squashX={squashX}
              squashY={squashY}
              hasHeadphones={false}
              is3D={false}
            />
          </div>
        )}
      </AbsoluteFill>
      )}

      {/* Cinematic Vignette & Subtle Letterbox Bars on Closeup / Intense Scenes */}
      {cinematicAmount > 0.02 && (
        <>
          <AbsoluteFill
            style={{
              pointerEvents: "none",
              zIndex: 22,
              opacity: cinematicAmount * 0.72,
              background: isIntense
                ? "radial-gradient(circle at 50% 52%, transparent 48%, rgba(127, 29, 29, 0.55) 100%)"
                : "radial-gradient(circle at 50% 52%, transparent 52%, rgba(2, 6, 23, 0.55) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: Math.round(28 * cinematicAmount),
              background: "#020617",
              zIndex: 25,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: Math.round(28 * cinematicAmount),
              background: "#020617",
              zIndex: 25,
            }}
          />
        </>
      )}

      {/* Anime Radial Speed-Lines on Intense / Dramatic / Shock Beats */}
      {showSpeedLines && (
        <AbsoluteFill style={{ pointerEvents: "none", zIndex: 24, opacity: 0.18 + Math.abs(Math.sin(frame * 0.45)) * 0.12 }}>
          <svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
            {Array.from({ length: 24 }).map((_, i) => {
              const ang = ((i * 15) + (frame % 3) * 4) * (Math.PI / 180);
              const x1 = 500 + Math.cos(ang) * 320;
              const y1 = 500 + Math.sin(ang) * 320;
              const x2 = 500 + Math.cos(ang) * 760;
              const y2 = 500 + Math.sin(ang) * 760;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isIntense ? "#FFE600" : "#FFFFFF"}
                  strokeWidth={i % 2 === 0 ? 4 : 2}
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
        </AbsoluteFill>
      )}

      {/* Top Film Header & Scene Indicator (Hidden in Clean / Futuristic Cinematic Mode) */}
      {!isCleanVisual && (
      <div
        style={{
          position: "absolute",
          top: isLandscape ? 24 : 48,
          left: isLandscape ? 36 : 44,
          right: isLandscape ? 36 : 44,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: isLandscape ? 8 : 12,
          zIndex: 30,
        }}
      >

        <div
          style={{
            background: "rgba(12, 14, 22, 0.88)",
            border: "2.5px solid #000000",
            borderRadius: 18,
            padding: isLandscape ? "8px 22px" : "12px 28px",
            color: "#FFE600",
            fontFamily: "'Impact', 'Arial Black', sans-serif",
            fontSize: isLandscape ? 26 : 34,
            letterSpacing: 1,
            textAlign: "center",
            boxShadow: "0 8px 22px rgba(0,0,0,0.45)",
          }}
        >
          {title.toUpperCase()}
        </div>

        {/* 3-Second Retention Hook Banner on Scene 1 */}
        {showHookBanner && (
          <div
            style={{
              background: "linear-gradient(90deg, #EF4444, #F59E0B)",
              color: "#FFFFFF",
              padding: "6px 18px",
              borderRadius: 999,
              fontFamily: "'Inter', sans-serif",
              fontSize: isLandscape ? 16 : 20,
              fontWeight: 900,
              letterSpacing: 0.8,
              boxShadow: "0 6px 18px rgba(239,68,68,0.45)",
              opacity: interpolate(frame, [0, 10, 70, 85], [0, 1, 1, 0], { extrapolateRight: "clamp" }),
            }}
          >
            🔥 TONTON SAMPAI HABIS!
          </div>
        )}
      </div>
      )}

      {/* Floating Topic / B-Roll Key-Point Card */}
      {showTopicCard && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 140 : 275,
            right: isLandscape ? 48 : 36,
            background: "rgba(15, 23, 42, 0.92)",
            border: "2px solid #F59E0B",
            borderRadius: 16,
            padding: "10px 18px",
            boxShadow: "0 12px 28px rgba(0,0,0,0.45)",
            zIndex: 35,
            transform: `translateY(${interpolate(sceneEase, [0, 1], [16, 0])}px)`,
            opacity: interpolate(localFrame, [8, 18, 72, 85], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: "#F59E0B", letterSpacing: 1.5, fontFamily: "monospace" }}>
            KEY TOPIC
          </div>
          <div style={{ fontSize: isLandscape ? 18 : 22, fontWeight: 900, color: "#F8FAFC", fontFamily: "'Inter', sans-serif" }}>
            💡 {topicCardWords}
          </div>
        </div>
      )}

      {/* Full-Screen Editorial News Clip Cutaway (Anti-Repetitious Visual Proof) */}
      {scene.newsClip && scene.newsClip.headline && (
        <NewsClipCutaway
          newsClip={scene.newsClip}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          isLandscape={isLandscape}
          dialog={scene.dialog}
          speaker={scene.character}
        />
      )}

      {/* Smart AI-Generated Custom SVG Motion Graphic (Only on AI-selected scenes) */}
      {activeSceneIdx > 0 && scene.aiMotion && scene.aiMotion.svgCode && !scene.newsClip && !scene.chartData && (
        <AiMotionOverlay
          aiMotion={scene.aiMotion}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          isLandscape={isLandscape}
        />
      )}

      {/* Context-Aware Hero Bento Widgets & Side Thought-Pop for Podcast Studio */}
      {scene.sceneStyle === "podcast_studio" && !hasNewsClipNow && !hasAiMotionNow && (
        <PodcastMotionStage
          title={title}
          leftChar={leftStageChar}
          rightChar={rightStageChar || undefined}
          dialog={scene.dialog}
          overlayText={scene.overlayText}
          prop={scene.prop}
          mood={scene.mood}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
          audioLevel={currentAudioLevel}
          isLandscape={isLandscape}
          camScale={camScale}
          isLeftSpeaking={isLeftSpeaking}
          sceneIdx={activeSceneIdx}
          heroWindowFrames={heroWindowFrames}
          chartData={scene.chartData}
        />
      )}

      {/* Animated Lower-Third Speaker Badge (Aligned to Active Speaker Side) */}
      {showLowerThird && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 735 : 1310,
            left: isLeftSpeaking ? (isLandscape ? 54 : 44) : undefined,
            right: isLeftSpeaking ? undefined : (isLandscape ? 54 : 44),
            display: "flex",
            flexDirection: isLeftSpeaking ? "row" : "row-reverse",
            alignItems: "center",
            gap: 10,
            background: "rgba(15, 23, 42, 0.88)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.14)",
            borderLeft: isLeftSpeaking ? `6px solid ${studioTheme === "futuristic" ? "#38BDF8" : "#F59E0B"}` : "1px solid rgba(255,255,255,0.14)",
            borderRight: isLeftSpeaking ? "1px solid rgba(255,255,255,0.14)" : `6px solid ${studioTheme === "futuristic" ? "#38BDF8" : "#F59E0B"}`,
            borderRadius: isLeftSpeaking ? "4px 14px 14px 4px" : "14px 4px 4px 14px",
            padding: "8px 18px",
            boxShadow: "0 10px 26px rgba(0,0,0,0.45)",
            zIndex: 35,
            opacity: lowerThirdOpacity,
            transform: `translateX(${isLeftSpeaking ? lowerThirdSlide : -lowerThirdSlide}px)`,
          }}
        >
          <span style={{ color: "#FFFFFF", fontWeight: 900, fontSize: isLandscape ? 20 : 24, fontFamily: "'Inter', sans-serif" }}>
            {speakerNameOnly}
          </span>
          <span
            style={{
              background: studioTheme === "futuristic" ? "#38BDF8" : "#F59E0B",
              color: "#0F172A",
              fontWeight: 900,
              fontSize: isLandscape ? 12 : 14,
              padding: "3px 8px",
              borderRadius: 6,
              fontFamily: "monospace",
            }}
          >
            {speakerRole}
          </span>
        </div>
      )}

      {/* Intro Bumper Badge (First 1.2s) */}
      {!isCleanVisual && scene.sceneStyle === "podcast_studio" && frame < 36 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: isLandscape ? 145 : 475,
            pointerEvents: "none",
            zIndex: 45,
            opacity: interpolate(frame, [0, 8, 26, 36], [0, 1, 1, 0], { extrapolateRight: "clamp" }),
          }}
        >
          <div
            style={{
              background: "rgba(10, 12, 18, 0.92)",
              border: "3px solid #F59E0B",
              borderRadius: 22,
              padding: isLandscape ? "16px 36px" : "20px 38px",
              boxShadow: "0 18px 45px rgba(0,0,0,0.65)",
              textAlign: "center",
            }}
          >
            <div style={{ color: "#EF4444", fontSize: 16, fontWeight: 900, letterSpacing: 3, fontFamily: "monospace" }}>
              ● ON AIR EPISODE
            </div>
            <div style={{ color: "#FFE600", fontSize: isLandscape ? 42 : 46, fontWeight: 900, fontFamily: "'Impact', sans-serif", letterSpacing: 1.5 }}>
              {(channelName || "PODKABAR").toUpperCase()}
            </div>
          </div>
        </div>
      )}

      {/* Location / Chapter Card for 2D Cartoon Film */}
      {scene.sceneStyle !== "podcast_studio" && (activeSceneIdx === 0 || locationChanged) && localFrame < 48 && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 130 : 230,
            left: isLandscape ? 48 : 38,
            background: "rgba(15, 23, 42, 0.9)",
            borderLeft: "5px solid #00DFD8",
            borderRadius: "0 12px 12px 0",
            padding: "8px 18px",
            color: "#F8FAFC",
            fontFamily: "monospace",
            fontSize: isLandscape ? 16 : 18,
            fontWeight: 900,
            zIndex: 35,
            opacity: interpolate(localFrame, [0, 8, 38, 48], [0, 1, 1, 0], { extrapolateRight: "clamp" }),
          }}
        >
          {scene.sceneStyle === "cafe"
            ? "☕ KAFE KOPI STUDIO"
            : scene.sceneStyle === "office"
            ? "🏢 KANTOR STARTUP"
            : scene.sceneStyle === "cyber_grid"
            ? "🌐 CYBER WORLD"
            : "🏠 KAMAR KOS"}
        </div>
      )}

      {/* Animated Point / Beat Badge for 2D Cartoon Film */}
      {scene.sceneStyle !== "podcast_studio" && scene.badge && localFrame >= 4 && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 132 : 246,
            right: isLandscape ? 44 : 36,
            background: "linear-gradient(135deg, rgba(15, 23, 42, 0.94), rgba(30, 41, 59, 0.94))",
            border: "2.5px solid #FFE600",
            borderRadius: 14,
            padding: isLandscape ? "7px 16px" : "9px 18px",
            color: "#FFE600",
            fontFamily: "'Inter', sans-serif",
            fontSize: isLandscape ? 16 : 19,
            fontWeight: 900,
            letterSpacing: 0.6,
            boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
            zIndex: 36,
            transform: `scale(${interpolate(enter, [0, 1], [0.82, 1])})`,
            opacity: interpolate(localFrame, [4, 12], [0, 1], { extrapolateRight: "clamp" }),
          }}
        >
          ⚡ {scene.badge}
        </div>
      )}

      {/* 2D Cartoon Intro Stamp (First 1.1s) */}
      {scene.sceneStyle !== "podcast_studio" && frame < 33 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: isLandscape ? 145 : 475,
            pointerEvents: "none",
            zIndex: 45,
            opacity: interpolate(frame, [0, 7, 24, 33], [0, 1, 1, 0], { extrapolateRight: "clamp" }),
          }}
        >
          <div
            style={{
              background: "rgba(10, 12, 18, 0.92)",
              border: "3px solid #00DFD8",
              borderRadius: 22,
              padding: isLandscape ? "14px 32px" : "18px 34px",
              boxShadow: "0 18px 45px rgba(0,0,0,0.65)",
              textAlign: "center",
              transform: `scale(${interpolate(enter, [0, 1], [0.85, 1])})`,
            }}
          >
            <div style={{ color: "#00DFD8", fontSize: 15, fontWeight: 900, letterSpacing: 2.5, fontFamily: "monospace" }}>
              🎬 LUX ANIMATION STUDIO
            </div>
            <div style={{ color: "#FFE600", fontSize: isLandscape ? 36 : 40, fontWeight: 900, fontFamily: "'Impact', sans-serif", letterSpacing: 1.2 }}>
              {title.toUpperCase()}
            </div>
          </div>
        </div>
      )}

      {/* Thought Bubble for Idea Moments in 2D Cartoon Film */}
      {scene.sceneStyle !== "podcast_studio" && scene.prop === "idea" && localFrame >= 6 && localFrame <= 75 && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 185 : 540,
            left: "50%",
            transform: "translateX(-50%)",
            background: "#FFFFFF",
            border: "3px solid #0F172A",
            borderRadius: 999,
            padding: "8px 18px",
            color: "#0F172A",
            fontFamily: "'Inter', sans-serif",
            fontSize: isLandscape ? 18 : 20,
            fontWeight: 900,
            boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
            zIndex: 36,
          }}
        >
          💭 AHA! IDE BRILIAN!
        </div>
      )}

      {/* Optional Custom Channel Watermark */}
      {!isCleanVisual && watermarkText && (
        <div
          style={{
            position: "absolute",
            bottom: scene.sceneStyle === "podcast_studio" ? (isLandscape ? 54 : 66) : 24,
            right: isLandscape ? 32 : 24,
            background: "rgba(15, 23, 42, 0.72)",
            border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: 8,
            padding: "4px 12px",
            color: "rgba(255,255,255,0.85)",
            fontFamily: "monospace",
            fontSize: isLandscape ? 14 : 15,
            fontWeight: 800,
            zIndex: 42,
            pointerEvents: "none",
          }}
        >
          {watermarkText}
        </div>
      )}

      {/* Outro Subscribe / Follow CTA (Last 1.8s) */}
      {!isCleanVisual && frame >= Math.max(0, durationInFrames - 54) && (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 140 : 250,
            left: "50%",
            transform: "translateX(-50%)",
            background: "linear-gradient(90deg, #DC2626, #F59E0B)",
            border: "2.5px solid #FFFFFF",
            borderRadius: 999,
            padding: isLandscape ? "10px 28px" : "12px 26px",
            color: "#FFFFFF",
            fontFamily: "'Inter', sans-serif",
            fontSize: isLandscape ? 22 : 24,
            fontWeight: 900,
            letterSpacing: 0.8,
            boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
            zIndex: 45,
            opacity: interpolate(
              frame,
              [Math.max(0, durationInFrames - 54), Math.max(0, durationInFrames - 42)],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            ),
            whiteSpace: "nowrap",
          }}
        >
          👍 LIKE • 💬 KOMEN • 🔔 SUBSCRIBE!
        </div>
      )}

      {/* Editorial Sources Credit (Last 4s) */}
      {(() => {
        const autoSources = Array.from(
          new Set(
            (scenes || [])
              .map((sc) =>
                sc.newsClip?.source
                  ? `${sc.newsClip.source}${sc.newsClip.date ? ` (${sc.newsClip.date})` : ""}`
                  : ""
              )
              .filter(Boolean)
          )
        );
        const resolvedSources =
          Array.isArray(sources) && sources.length > 0 ? sources : autoSources;
        const showWindow = Math.max(0, durationInFrames - Math.round(fps * 4));
        if (!resolvedSources.length || frame < showWindow) return null;
        const srcOpacity = interpolate(
          frame,
          [showWindow, showWindow + Math.round(fps * 0.35)],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );
        return (
          <div
            style={{
              position: "absolute",
              bottom: isLandscape ? 22 : 190,
              left: "50%",
              transform: "translateX(-50%)",
              maxWidth: isLandscape ? "78%" : "90%",
              background: "rgba(5, 10, 20, 0.86)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              borderLeft: "4px solid #FFE600",
              borderRadius: 12,
              padding: isLandscape ? "8px 18px" : "10px 18px",
              color: "#E2E8F0",
              fontFamily: "'Inter', 'Segoe UI', sans-serif",
              fontSize: isLandscape ? 16 : 20,
              fontWeight: 600,
              lineHeight: 1.35,
              textAlign: "center",
              boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
              zIndex: 44,
              opacity: srcOpacity,
            }}
          >
            <span style={{ color: "#FFE600", fontWeight: 800, marginRight: 6 }}>
              SUMBER:
            </span>
            {resolvedSources.join("  |  ")}
          </div>
        );
      })()}

      {/* Bottom Retention Progress Bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: `${progressPct}%`,
          height: 5,
          background: "linear-gradient(90deg, #00DFD8, #FFE600)",
          zIndex: 50,
        }}
      />

      {/* Clean Safe-Zone Dialogue Subtitles (295px+ from bottom for Shorts/Reels/TikTok UI) with Word-Level Pop */}
      {activeChunk && (
        <div
          style={{
            position: "absolute",
            bottom: isLandscape ? 64 : 295,
            left: isLandscape ? 120 : 44,
            right: isLandscape ? 120 : 44,
            display: "flex",
            justifyContent: "center",
            zIndex: 40,
            transform: `translateY(${interpolate(chunkEase, [0, 1], [10, 0])}px)`,
            opacity: interpolate(chunkEase, [0, 1], [0.55, 1]),
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "center",
              gap: "8px 6px",
              padding: isLandscape ? "8px 18px" : "12px 22px",
              borderRadius: 20,
              background: "rgba(10, 12, 18, 0.80)",
              border: "1.5px solid rgba(255, 255, 255, 0.16)",
              boxShadow: "0 10px 28px rgba(0,0,0,0.55)",
            }}
          >
            {activeChunk.map((w, idx) => {
              const isActive = idx === activeWordIdx;
              const wordLocalFrame = Math.max(0, Math.round((currentTime - w.start) * fps));
              const wPop = spring({
                frame: wordLocalFrame,
                fps,
                config: { damping: 10, stiffness: 220, mass: 0.55 },
              });
              const wScale = isActive
                ? interpolate(wPop, [0, 0.5, 1], [0.85, 1.06, 1.0], { extrapolateRight: "clamp" })
                : 1.0;
              return (
                <span
                  key={idx}
                  style={{
                    display: "inline-block",
                    fontFamily: "'Poppins', 'Inter', 'Segoe UI', sans-serif",
                    fontSize: isLandscape ? 32 : 42,
                    fontWeight: 800,
                    padding: "4px 10px",
                    borderRadius: 10,
                    backgroundColor: isActive ? "#FFE600" : "transparent",
                    color: isActive ? "#050A14" : "#F8FAFC",
                    transform: `scale(${wScale})`,
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
