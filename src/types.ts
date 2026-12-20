export interface Word {
  text: string;
  start: number; // in seconds
  end: number;   // in seconds
  emoji?: string | null;
  is_highlight?: boolean;
}

export interface FaceTrackPoint {
  time: number;
  cx: number;
  cy: number;
}

export interface PresetConfig {
  name: string;
  font_family: string;
  font_size: number;
  active_color: string;
  highlight_color: string;
  inactive_color: string;
  outline_color: string;
  outline_width: number;
  scale_bounce: number;
  glow_color: string;
  badge_bg: string;
  badge_text: string;
  progress_gradient: string;
  progress_glow: string;
  speaker_border: string;
  speaker_radius: number;
  speaker_shadow: string;
}

export interface PodcastClipProps {
  videoSrc: string;
  title: string;
  words: Word[];
  durationInSeconds: number;
  preset?: PresetConfig;
  waveform?: number[];
  faceTrack?: FaceTrackPoint[];
  hideCaptions?: boolean;
  hasBurnedInSubtitles?: boolean;
  characterType?: "tekotok" | "martin" | "reaper";
  sceneStyle?: "room" | "cyber_grid" | "viral_action";
  showVideoWindow?: boolean;
  bgmMode?: "lofi" | "hype" | "none";
  accentTheme?: "auto" | "cyan" | "emerald" | "violet" | "amber";
}
