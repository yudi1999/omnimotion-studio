import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface ChartDataItem {
  label: string;
  value: number;
  display?: string;
  highlight?: boolean;
}

export interface ChartData {
  type?: "bar" | "trend" | "stat";
  title?: string;
  unit?: string;
  delta?: string;
  items: ChartDataItem[];
}

export interface PodcastMotionStageProps {
  title?: string;
  leftChar?: string;
  rightChar?: string;
  dialog: string;
  overlayText?: string;
  prop?: string;
  mood?: string;
  localFrame: number;
  sceneFrames: number;
  audioLevel: number;
  isLandscape: boolean;
  camScale?: number;
  isLeftSpeaking?: boolean;
  sceneIdx?: number;
  heroWindowFrames?: number;
  chartData?: ChartData | null;
}

export type MotionMode =
  | "opening_intro"
  | "social_cta"
  | "design_content"
  | "digital_product"
  | "automation_chat"
  | "step_flow"
  | "money_cuan"
  | "topic_spotlight"
  | "side_pop";

export function detectMotionMode(
  dialog: string,
  overlayText?: string,
  prop?: string,
  camScale = 1.0,
  forceHeroSpotlight = false,
  sceneIdx = -1
): MotionMode {
  const txt = `${dialog || ""} ${overlayText || ""}`.toLowerCase();
  if (sceneIdx === 0 && !/terima kasih|subscribe/i.test(dialog || "")) return "opening_intro";
  if (/selamat datang|halo semuanya|podcast raka/.test(txt)) return "opening_intro";
  if (/\b(subscribe|komen(?:\s*di\s*bawah|\s*dibawah|\s*ya)?|komentar|tulis(?:\s*di)?\s*(?:komen|komentar|bawah)|bagikan|follow\s*akun|pendapat\s*(?:kalian|lu|lo))\b/i.test(txt) && sceneIdx >= 3) return "social_cta";
  if (!forceHeroSpotlight && camScale >= 1.24) return "side_pop";
  if (/→|->/.test(overlayText || "") || (/masalah/.test(txt) && /skill/.test(txt))) return "step_flow";
  if (/chatbot|whatsapp|otomasi|otomatisasi|workflow|bot|sistem admin/.test(txt)) return "automation_chat";
  if (/produk digital|e-book|ebook|template|stiker|excel|kelas online|rapihin cv/.test(txt)) return "digital_product";
  if (/konten|desain|poster|thumbnail|umkm|foto produk|caption|promosi|video|dibanding|versus|\bvs\b|cara lama|manual/.test(txt)) return "design_content";
  if (/\b(cuan|profit|omzet|transfer|saldo|rekening|miliarder|pendapatan|penjualan|penghasilan|hasilkan uang|cari uang)\b/.test(txt)) return "money_cuan";
  if (forceHeroSpotlight) return "topic_spotlight";
  if (prop === "money" || /uang|duit|rupiah|harga|biaya|ekonomi|inflasi|gaji|kosan|listrik|mahal/.test(txt)) return "topic_spotlight";
  return "side_pop";
}

export function isHeroBentoBeat(dialog: string, overlayText?: string, prop?: string, idx = 0, total = 1): boolean {
  if (idx === 0 || idx === total - 1) return true;
  const m = detectMotionMode(dialog, overlayText, prop, 1.0, false, idx);
  if (m === "opening_intro" || m === "social_cta") return true;
  const cleanDlg = (dialog || "").trim();
  const firstClause = cleanDlg.split(/[.!]/)[0] || "";
  const isTransitionOrQuestion =
    /^(iya+|ya+|nah|tapi|terus|lalu|kira-kira|ada yang|hal biasa)\b/i.test(cleanDlg) || /\?/.test(firstClause);
  const hasStrongData =
    Boolean((overlayText || "").trim()) ||
    extractNumericCallout(dialog, overlayText) !== null ||
    extractComparisonPair(dialog, overlayText) !== null;
  if (idx >= 3 && hasStrongData && !isTransitionOrQuestion) return true;
  return false;
}

function formatRupiahShort(val: number): string {
  const jt = val / 1_000_000;
  if (val >= 1_000_000) return `Rp ${jt.toFixed(1).replace(".0", "")} Jt`;
  return "Rp " + Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

const INDONESIAN_FILLER_WORDS = new Set([
  "bener",
  "banget",
  "serius",
  "jujur",
  "ternyata",
  "memang",
  "emang",
  "sebenernya",
  "sebenarnya",
  "ditambah",
  "apalagi",
  "makanya",
  "padahal",
  "berarti",
  "pokoknya",
  "intinya",
  "kalau",
  "soalnya",
  "karena",
  "untuk",
  "dengan",
  "dalam",
  "sudah",
  "belum",
  "masih",
  "harus",
  "semua",
  "banyak",
  "orang",
  "sekarang",
  "sadar",
  "segelas",
  "beneran",
  "langsung",
  "akhirnya",
  "malah",
  "justru",
  "hampir",
  "sempat",
  "pasti",
  "mungkin",
  "lebih",
  "kurang",
  "paling",
  "bikin",
  "lihat",
  "denger",
  "punya",
  "bilang",
  "ngomong",
  "kasih",
  "ambil",
  "mulai",
  "jalan",
  "pakai",
  "kayaknya",
  "doang",
  "teman",
  "guys",
  "meskipun",
  "sebatas",
  "kemarin",
  "nanti",
  "sampe",
  "sampai",
  "kayak",
  "seperti",
  "gitu",
  "cuman",
  "hanya",
  "menurut",
  "kalian",
  "kapan",
  "situasi",
  "bertahan",
  "selain",
  "berikut",
  "biasa",
  "tahun",
  "kira",
  "berakhir",
  "berpikir",
  "semakin",
  "kesini",
  "merasa",
  "makin",
  "berat",
  "susah",
  "sewaktu",
  "walau",
  "walaupun",
  "rasanya",
  "tetap",
  "berputar",
  "menjelang",
  "akhir",
  "perubahan",
  "sehingga",
  "menyebabkan",
  "ketika",
  "meski",
  "dibayar",
  "sepanjang",
  "berkurang",
  "berkurangnya",
  "sekitar",
  "dibagi",
  "kadang",
  "cukup",
  "kesulitan",
  "membaca",
  "merapikan",
  "mengoptimalkan",
  "setiap",
  "harinya",
  "sesuatu",
  "berbeda",
  "gimana",
  "memiliki",
  "menjadi",
  "adanya",
  "terjadi",
  "ibarat",
  "dikasih",
  "kuncinya",
  "berhenti",
  "suruh",
  "dipakai",
]);

function extractNumericCallout(dialog: string, overlayText?: string): string | null {
  const combined = `${overlayText || ""} ${dialog || ""}`;
  const rp = combined.match(/Rp\.?\s*[\d.,]+(?:\s*(?:juta|ribu|miliar|triliun|jt|rb|m))?/i);
  if (rp) return rp[0].replace(/\s+/g, " ").trim().toUpperCase();
  const pct = combined.match(/\d+(?:[.,]\d+)?\s*%/);
  if (pct) return pct[0].replace(/\s+/g, "").toUpperCase();
  const unit = combined.match(/\b\d+(?:[.,]\d+)?\s*(?:juta|ribu|miliar|bulan|tahun|hari|x|kali)\b/i);
  if (unit) return unit[0].replace(/\s+/g, " ").trim().toUpperCase();
  return null;
}

const HIGH_SIGNAL_TOPIC_NOUNS = new Set([
  "harga", "pokok", "ekonomi", "inflasi", "pajak", "umkm", "usaha", "pelaku",
  "pelanggan", "margin", "keuntungan", "digitalisasi", "impor", "online",
  "penjualan", "pasar", "biaya", "listrik", "logistik", "pekerja", "gaji",
  "wirausaha", "berwirausaha", "daya", "konsumen", "geopolitik", "operasional",
  "pemasaran", "sosial", "aplikasi", "produk", "modal", "omzet", "bisnis",
]);

const PHRASE_STOP_BREAKERS = new Set([
  "yang", "dan", "atau", "tapi", "tetapi", "karena", "sehingga", "jika", "kalau",
  "saat", "ketika", "walau", "walaupun", "meski", "meskipun", "belum", "tidak",
  "bukan", "gak", "nggak", "jangan", "sudah", "udah", "masih", "akan", "bisa",
  "harus", "pasti", "banyak", "semua", "lebih", "kurang", "sangat", "juga",
  "ini", "itu", "ada", "jadi", "adalah", "dalam", "untuk", "dengan", "tanpa",
]);

function extractHighlightStat(dialog: string, overlayText?: string): string {
  const ov = (overlayText || "").trim();
  if (ov) {
    if (ov.length <= 28) return ov.toUpperCase();
    const first4 = ov.split(/\s+/).slice(0, 4).join(" ").trim();
    if (first4) return first4.slice(0, 28).toUpperCase();
  }
  const pct = (dialog || "").match(/\d+(?:[.,]\d+)?\s*%/);
  if (pct) return pct[0].toUpperCase();
  const rp = (dialog || "").match(/Rp\.?\s*[\d.,]+(?:\s*(?:juta|ribu|jt|rb))?/i);
  if (rp) return rp[0].toUpperCase();

  // Normalize hyphens & punctuation to clause boundaries so "kira-kira" never merges into "KIRAKIRA"
  const normalized = (dialog || "")
    .replace(/[-–—]/g, " ")
    .replace(/[,.;:!?()"/]/g, " | ");
  const rawTokens = normalized.split(/\s+/).filter(Boolean);

  // Build contiguous content-word runs (broken by punctuation "|" or negation/conjunction breakers)
  const runs: string[][] = [];
  let cur: string[] = [];
  for (const tok of rawTokens) {
    if (tok === "|") {
      if (cur.length) {
        runs.push(cur);
        cur = [];
      }
      continue;
    }
    const clean = tok.replace(/[^a-zA-Z0-9]/g, "");
    const low = clean.toLowerCase();
    if (!clean || low.length <= 2 || PHRASE_STOP_BREAKERS.has(low) || INDONESIAN_FILLER_WORDS.has(low)) {
      if ((low === "bagi" || low === "ke" || low === "di") && cur.length === 1) {
        // Allow bridging "dilema [bagi] pelaku usaha" into one coherent topic run
        continue;
      }
      if (cur.length) {
        runs.push(cur);
        cur = [];
      }
      continue;
    }
    cur.push(clean);
  }
  if (cur.length) runs.push(cur);

  let bestPhrase = "";
  let bestScore = -1;
  for (const run of runs) {
    // Evaluate 3-word and 2-word contiguous slices inside each run
    const maxLen = Math.min(3, run.length);
    for (let len = maxLen; len >= 1; len--) {
      for (let start = 0; start + len <= run.length; start++) {
        const slice = run.slice(start, start + len);
        const joined = slice.join(" ");
        if (joined.length < 4 || joined.length > 24) continue;
        if (len === 1 && joined.length < 6) continue;
        let score = len * 5;
        for (const w of slice) {
          if (HIGH_SIGNAL_TOPIC_NOUNS.has(w.toLowerCase())) score += 8;
        }
        if (score > bestScore) {
          bestScore = score;
          bestPhrase = joined;
        }
      }
    }
  }

  if (bestPhrase) {
    return bestPhrase.toUpperCase().slice(0, 26);
  }
  return "POIN UTAMA";
}

function extractComparisonPair(dialog: string, overlayText?: string): { leftLabel: string; rightLabel: string; leftVal: string; rightVal: string; leftPct: number; rightPct: number } | null {
  const src = (overlayText || "").trim();
  const m = src.match(/^(.{2,22}?)\s+(?:vs\.?|versus|dibanding)\s+(.{2,22})$/i)
    || (dialog || "").match(/([A-Za-z0-9Rp.,%\s]{3,20}?)\s+(?:vs\.?|versus|dibanding)\s+([A-Za-z0-9Rp.,%\s]{3,20}?)(?:[,.;!?]|$)/i);
  if (!m) return null;
  const leftLabel = m[1].trim().toUpperCase().slice(0, 18);
  const rightLabel = m[2].trim().toUpperCase().slice(0, 18);
  const numRx = /(Rp\.?\s*[\d.,]+(?:\s*(?:jt|juta|rb|ribu|m))?|\d+(?:[.,]\d+)?\s*%)/i;
  const lm = leftLabel.match(numRx);
  const rm = rightLabel.match(numRx);
  const parseNum = (s: string | null): number | null => {
    if (!s) return null;
    const digits = s.replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
    const n = parseFloat(digits);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const ln = parseNum(lm ? lm[0] : null);
  const rn = parseNum(rm ? rm[0] : null);
  let leftPct = 42;
  let rightPct = 88;
  if (ln && rn) {
    const mx = Math.max(ln, rn);
    leftPct = Math.max(18, Math.round((ln / mx) * 95));
    rightPct = Math.max(18, Math.round((rn / mx) * 95));
  }
  return {
    leftLabel,
    rightLabel,
    leftVal: lm ? lm[0].toUpperCase() : "POSISI A",
    rightVal: rm ? rm[0].toUpperCase() : "POSISI B",
    leftPct,
    rightPct,
  };
}

function pickSidePopMeta(dialog: string, overlayText?: string): { icon: string; badge: string; stat: string; accent: string } {
  const txt = `${dialog || ""} ${overlayText || ""}`.toLowerCase();
  if (/mantra|sulap|cair/.test(txt)) return { icon: "🪄", badge: "BUKAN SULAP", stat: "REAL SKILL", accent: "#F59E0B" };
  if (/transfer|saldo|rekening|cuan|omzet|profit/.test(txt)) return { icon: "💸", badge: "DAMPAK NYATA", stat: extractHighlightStat(dialog, overlayText), accent: "#10B981" };
  if (/harga|biaya|ekonomi|inflasi|pajak|gaji|umr|mahal/.test(txt)) return { icon: "📊", badge: "DATA EKONOMI", stat: extractHighlightStat(dialog, overlayText), accent: "#F59E0B" };
  if (/asisten|cepet|jasa|klien|efisien/.test(txt)) return { icon: "⚡", badge: "SPEED BOOST", stat: "10x CEPAT", accent: "#0EA5E9" };
  if (/tutorial|pusing|mulai|mana|tips|cara/.test(txt)) return { icon: "🧭", badge: "FOKUS JALUR", stat: extractHighlightStat(dialog, overlayText), accent: "#8B5CF6" };
  if (/solusi|kecanggihan|kunci|strategi/.test(txt)) return { icon: "🎯", badge: "POIN PENTING", stat: extractHighlightStat(dialog, overlayText), accent: "#10B981" };
  if (/bahaya|waspada|krisis|dampak|masalah|korupsi|macet/.test(txt)) return { icon: "🚨", badge: "SOROTAN", stat: extractHighlightStat(dialog, overlayText), accent: "#EF4444" };
  if (/sehat|tidur|olahraga|mental|makan|stres/.test(txt)) return { icon: "💚", badge: "WELLNESS", stat: extractHighlightStat(dialog, overlayText), accent: "#10B981" };
  if (/\bai\b|teknologi|aplikasi|digital|sistem/.test(txt)) return { icon: "🤖", badge: "TECH INSIGHT", stat: extractHighlightStat(dialog, overlayText), accent: "#0EA5E9" };
  return { icon: "💡", badge: "KEY POINT", stat: extractHighlightStat(dialog, overlayText), accent: "#F59E0B" };
}

/**
 * 3D High-Contrast Bento Container:
 * - perspective(900px) rotateY(-5deg) rotateX(3deg)
 * - Diagonal glass shimmer on entry
 * - Frame 0 spring({ damping: 12, stiffness: 150 })
 */
const HeroBentoShell: React.FC<{
  localFrame: number;
  fadeOut: number;
  tiltY?: number;
  tiltX?: number;
  accentColor?: string;
  width: number;
  minHeight: number;
  maxHeight?: number;
  padding?: string;
  children: React.ReactNode;
}> = ({
  localFrame,
  fadeOut,
  tiltY = -5,
  tiltX = 3,
  accentColor = "#38BDF8",
  width,
  minHeight,
  maxHeight = 440,
  padding = "24px 30px",
  children,
}) => {
  const { fps } = useVideoConfig();
  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 12, stiffness: 150 },
  });
  const cardScale = interpolate(enterSpring, [0, 0.65, 1], [0.74, 1.05, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shimmerDur = Math.max(12, Math.round(12 * (fps / 30)));
  const shimmerStart = 2;
  const shimmerX = interpolate(localFrame, [shimmerStart, shimmerStart + shimmerDur], [-125, 165], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const showShimmer = localFrame >= shimmerStart && localFrame <= shimmerStart + shimmerDur + 1;

  return (
    <div
      style={{
        position: "relative",
        width,
        minHeight,
        maxHeight,
        boxSizing: "border-box",
        overflow: "hidden",
        background: "linear-gradient(145deg, #FFFFFF 0%, #F1F5F9 55%, #E2E8F0 100%)",
        border: `3px solid ${accentColor}`,
        borderRadius: 30,
        padding,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        transform: `perspective(900px) rotateY(${tiltY}deg) rotateX(${tiltX}deg) scale(${cardScale})`,
        boxShadow: `0 32px 72px rgba(2, 6, 23, 0.85), 0 0 38px ${accentColor}66, inset 0 2px 0 rgba(255,255,255,0.95)`,
        opacity: Math.min(1, enterSpring * 1.4) * fadeOut,
      }}
    >
      {showShimmer && (
        <div
          style={{
            position: "absolute",
            top: "-40%",
            left: `${shimmerX}%`,
            width: "46%",
            height: "180%",
            background: "linear-gradient(115deg, transparent 18%, rgba(255,255,255,0.82) 50%, transparent 82%)",
            transform: "skewX(-18deg)",
            pointerEvents: "none",
            zIndex: 8,
          }}
        />
      )}
      {children}
    </div>
  );
};

export const PodcastMotionStage: React.FC<PodcastMotionStageProps> = ({
  title = "PODCAST RAKA",
  leftChar = "raka",
  rightChar = "dimas",
  dialog,
  overlayText,
  prop,
  localFrame,
  sceneFrames,
  audioLevel,
  isLandscape,
  camScale = 1.0,
  isLeftSpeaking = true,
  sceneIdx = 0,
  heroWindowFrames,
  chartData = null,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f30 = rawFrame * (30 / fps);
  const lf30 = localFrame * (30 / fps);

  const hasHeroBeat = Boolean(heroWindowFrames && heroWindowFrames > 0);
  // Never spawn a duplicate Side-Pop card after a Hero Bento / Chart card already played in the same scene
  if (hasHeroBeat && localFrame > (heroWindowFrames || 0)) return null;

  const inHeroWindow = Boolean(hasHeroBeat && localFrame <= (heroWindowFrames || 0));
  const mode = detectMotionMode(dialog, overlayText, prop, camScale, inHeroWindow, sceneIdx);
  const sidePopMaxFrames = Math.min(sceneFrames, Math.round(fps * 3.8));
  const activeWindow = hasHeroBeat
    ? (heroWindowFrames || 0)
    : mode === "side_pop"
    ? sidePopMaxFrames
    : Math.min(sceneFrames, Math.round(fps * 2.5));

  if (localFrame > activeWindow) return null;
  if (mode === "side_pop" && (dialog || "").trim().split(/\s+/).length < 6 && !(overlayText || "").trim()) {
    return null;
  }

  const cardExitStart = Math.max(1, Math.min(activeWindow - 1, Math.max(18, activeWindow - Math.round(fps * 0.35))));
  const cardExitEnd = Math.max(cardExitStart + 1, activeWindow);
  const fadeOut = interpolate(localFrame, [cardExitStart, cardExitEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const beat5 = Math.round(5 * (fps / 30));
  const beat10 = Math.round(10 * (fps / 30));
  const iconSpring = spring({
    frame: Math.max(0, localFrame - beat5),
    fps,
    config: { damping: 12, stiffness: 170 },
  });
  const dataProg = interpolate(localFrame, [beat10, Math.max(beat10 + 18, cardExitStart - 6)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const floatY = Math.sin(f30 * 0.07) * 6;
  const dotAlpha = 0.55 + Math.abs(Math.sin(f30 * 0.28)) * 0.45;
  const pulse = 1 + audioLevel * 0.03;

  const heroBoxStyle: React.CSSProperties = {
    position: "absolute",
    top: isLandscape ? 46 : 165,
    left: "50%",
    transform: `translate(-50%, ${floatY}px)`,
    zIndex: 28,
    pointerEvents: "none",
  };
  const cardW = isLandscape ? 820 : 860;
  const cardH = isLandscape ? 290 : 395;

  const isSoloStage = !rightChar;
  const host1 = (leftChar || "raka").toUpperCase();
  const host2 = rightChar ? rightChar.toUpperCase() : "";
  const cleanEpTitle = (overlayText || title || "PODKABAR")
    .replace(/^@?(?:PODKABAR|PODCAST\s+RAKA)\s*[:|-]?\s*/i, "")
    .trim()
    .toUpperCase() || "PODKABAR";

  const renderTopBar = (dotColor: string, label: string, rightTag?: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          style={{
            width: 16,
            height: 16,
            borderRadius: 999,
            background: dotColor,
            boxShadow: `0 0 14px ${dotColor}`,
            opacity: dotAlpha,
            display: "inline-block",
          }}
        />
        <span style={{ color: "#0F172A", fontWeight: 900, fontSize: isLandscape ? 26 : 30, fontFamily: "'Inter', sans-serif", letterSpacing: 1 }}>
          {label}
        </span>
      </div>
      {rightTag && (
        <span style={{ color: "#334155", fontWeight: 900, fontSize: isLandscape ? 26 : 28, fontFamily: "monospace" }}>
          {rightTag}
        </span>
      )}
    </div>
  );

  const renderBottomPill = (bg: string, textColor: string, text: string) => (
    <div style={{ display: "flex", justifyContent: "center", transform: `scale(${iconSpring})` }}>
      <div
        style={{
          background: bg,
          color: textColor,
          padding: isLandscape ? "8px 22px" : "10px 26px",
          borderRadius: 999,
          fontSize: isLandscape ? 26 : 30,
          fontWeight: 900,
          fontFamily: "'Inter', sans-serif",
          letterSpacing: 0.4,
          boxShadow: "0 8px 20px rgba(15, 23, 42, 0.22)",
        }}
      >
        {text}
      </div>
    </div>
  );

  // POLA A1: Dynamic Opening Intro Hero Bento Card (Works for ANY Episode Title & Host Pair)
  // POLA 0: Structured Data Visualization (Real Multi-Bar / Trend Line Chart)
  if (chartData && Array.isArray(chartData.items) && chartData.items.length >= 2) {
    const items = chartData.items.slice(0, 4);
    const chartType = chartData.type || "bar";
    const chartTitle = (chartData.title || overlayText || "DATA FAKTA").toUpperCase().slice(0, 34);
    const deltaStr = (chartData.delta || "").trim();
    const isNegDelta = /^-|turun|melemah|anjlok|minus/i.test(deltaStr) || (items.length >= 2 && items[items.length - 1].value < items[0].value && chartType === "trend");
    const accentCol = isNegDelta ? "#EF4444" : "#0EA5E9";
    const vals = items.map((it) => Number(it.value) || 0);
    const maxVal = Math.max(...vals, 1);
    const minVal = Math.min(...vals);

    if (chartType === "trend") {
      const span = Math.max(maxVal - minVal, 0.0001);
      const pts = items.map((it, idx) => {
        const x = items.length === 1 ? 230 : Math.round(64 + (idx / (items.length - 1)) * 332);
        const normY = (Number(it.value) - minVal) / span;
        const y = Math.round(134 - normY * 90);
        return { x, y, label: String(it.label || "").slice(0, 12), display: String(it.display || it.value) };
      });
      const polyStr = pts.map((pt) => `${pt.x},${pt.y}`).join(" ");
      const areaStr = `${pts[0].x},148 ${polyStr} ${pts[pts.length - 1].x},148`;
      const drawLen = 520 * (1 - dataProg);
      return (
        <div style={heroBoxStyle}>
          <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} accentColor={accentCol} width={cardW} minHeight={cardH}>
            {renderTopBar(accentCol, chartTitle, deltaStr || (isNegDelta ? "TREN TURUN" : "TREN NAIK"))}
            <div style={{ position: "relative", width: "100%", height: 195 }}>
              <svg width="100%" height="100%" viewBox="0 0 460 175">
                <defs>
                  <linearGradient id="chartTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accentCol} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={accentCol} stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <line x1="24" y1="148" x2="436" y2="148" stroke="#CBD5E1" strokeWidth="2" />
                <polygon points={areaStr} fill="url(#chartTrendFill)" opacity={dataProg} />
                <polyline
                  fill="none"
                  stroke={accentCol}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="520"
                  strokeDashoffset={drawLen}
                  points={polyStr}
                />
                {pts.map((pt, idx) => {
                  const ptVis = dataProg >= idx / Math.max(1, pts.length - 1) - 0.28 ? 1 : 0;
                  return (
                    <g key={idx} opacity={ptVis}>
                      <circle cx={pt.x} cy={pt.y} r="9" fill="#FFFFFF" stroke={accentCol} strokeWidth="5" />
                      <text x={pt.x} y={170} textAnchor="middle" fill="#475569" fontSize="17" fontWeight="800">
                        {pt.label}
                      </text>
                      <text x={pt.x} y={Math.max(24, pt.y - 16)} textAnchor="middle" fill="#0F172A" fontSize="19" fontWeight="900">
                        {pt.display}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {renderBottomPill(isNegDelta ? "#DC2626" : "#059669", "#FFFFFF", deltaStr ? `PERUBAHAN: ${deltaStr.toUpperCase()}` : `${pts[0].display} -> ${pts[pts.length - 1].display}`)}
          </HeroBentoShell>
        </div>
      );
    }

    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} accentColor="#0EA5E9" width={cardW} minHeight={cardH}>
          {renderTopBar("#0EA5E9", chartTitle, deltaStr || (chartData.unit || "DATA"))}
          <div style={{ display: "flex", flexDirection: "column", gap: items.length >= 4 ? 11 : 16 }}>
            {items.map((it, idx) => {
              const barSpring = spring({
                frame: Math.max(0, localFrame - (beat5 + idx * 4)),
                fps,
                config: { damping: 14, stiffness: 150 },
              });
              const targetPct = Math.max(14, Math.round((Number(it.value) / maxVal) * 100));
              const barPct = Math.round(barSpring * targetPct);
              const isHot = it.highlight || Number(it.value) === maxVal;
              return (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
                    <span style={{ color: isHot ? "#0F172A" : "#334155", fontSize: items.length >= 4 ? 23 : 26, fontWeight: isHot ? 900 : 700 }}>
                      {String(it.label || "").slice(0, 22)}
                    </span>
                    <span style={{ color: isHot ? "#D97706" : "#0284C7", fontSize: items.length >= 4 ? 25 : 28, fontWeight: 900 }}>
                      {String(it.display || it.value)}
                    </span>
                  </div>
                  <div style={{ height: items.length >= 4 ? 16 : 20, borderRadius: 99, background: "#E2E8F0", overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${barPct}%`,
                        height: "100%",
                        borderRadius: 99,
                        background: isHot ? "linear-gradient(90deg, #F59E0B, #EF4444)" : "linear-gradient(90deg, #0284C7, #38BDF8)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {renderBottomPill("#0F172A", "#FACC15", deltaStr ? `RINGKASAN: ${deltaStr.toUpperCase()}` : "DATA FAKTA TERVERIFIKASI")}
        </HeroBentoShell>
      </div>
    );
  }

  if (mode === "opening_intro") {
    const isAiTopic = /\bai\b|cuan|tekno|digital/i.test(`${title} ${dialog}`);
    const isNewsTopic = /ekonomi|harga|berita|isu|kebijakan|pajak|bbm/i.test(`${title} ${dialog}`);
    const hookOv = (overlayText || "").trim();
    const cleanMainTitle = (title || "")
      .replace(/^PODCAST\s+RAKA\s*[:|-]?\s*/i, "")
      .trim()
      .toUpperCase();
    const fallbackHookSub = isAiTopic
      ? "Bukan Sulap • Ini Realitanya"
      : isNewsTopic
      ? "Bedah Fakta & Dampaknya"
      : "Fakta Di Balik Layar";
    const hookSub =
      hookOv && cleanMainTitle && cleanMainTitle !== cleanEpTitle
        ? cleanMainTitle.slice(0, 34)
        : fallbackHookSub;
    const headlineSize = cleanEpTitle.length > 22 ? (isLandscape ? 48 : 56) : cleanEpTitle.length > 15 ? (isLandscape ? 56 : 66) : (isLandscape ? 66 : 78);
    if (isSoloStage) {
      const soloHeadSize = cleanEpTitle.length > 22 ? (isLandscape ? 50 : 60) : cleanEpTitle.length > 14 ? (isLandscape ? 58 : 72) : (isLandscape ? 68 : 84);
      return (
        <div
          style={{
            position: "absolute",
            top: isLandscape ? 36 : 135,
            left: "50%",
            width: isLandscape ? 860 : 920,
            transform: `translate(-50%, ${floatY}px) scale(${iconSpring})`,
            opacity: fadeOut,
            zIndex: 28,
            pointerEvents: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              background: "#DC2626",
              color: "#FFFFFF",
              padding: isLandscape ? "6px 18px" : "8px 22px",
              borderRadius: 999,
              border: "3px solid #0F172A",
              boxShadow: "0 8px 20px rgba(220, 38, 38, 0.45)",
              fontSize: isLandscape ? 20 : 24,
              fontWeight: 900,
              letterSpacing: 1.4,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                background: "#FACC15",
                opacity: dotAlpha,
                display: "inline-block",
              }}
            />
            PERINGATAN &bull; FAKTA PENTING
          </div>
          <div
            style={{
              background: "rgba(9, 13, 24, 0.92)",
              border: "4px solid #FACC15",
              borderRadius: 24,
              padding: isLandscape ? "18px 28px" : "22px 30px",
              boxShadow: "0 18px 42px rgba(0, 0, 0, 0.65)",
              textAlign: "center",
              width: "100%",
              transform: `scale(${pulse})`,
            }}
          >
            <div
              style={{
                color: "#FACC15",
                fontSize: soloHeadSize,
                fontWeight: 900,
                lineHeight: 1.05,
                fontFamily: "'Inter', sans-serif",
                textShadow: "0 4px 14px rgba(0,0,0,0.8)",
              }}
            >
              {cleanEpTitle}
            </div>
            <div
              style={{
                color: "#F8FAFC",
                fontSize: isLandscape ? 24 : 28,
                fontWeight: 800,
                marginTop: 10,
                fontFamily: "'Inter', sans-serif",
              }}
            >
              {hookSub}
            </div>
          </div>
        </div>
      );
    }
    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} accentColor="#2563EB" width={cardW} minHeight={cardH}>
          {renderTopBar("#EF4444", isSoloStage ? `LIVE STORYTELLING • ${host1}` : `LIVE PODCAST • ${host1} & ${host2}`, "ON AIR")}
          <div style={{ textAlign: "center", transform: `scale(${iconSpring * pulse})` }}>
            <div style={{ color: "#0F172A", fontSize: headlineSize, fontWeight: 900, lineHeight: 1.06, fontFamily: "'Inter', sans-serif" }}>
              {cleanEpTitle}
            </div>
            <div style={{ color: "#475569", fontSize: isLandscape ? 28 : 32, fontWeight: 800, marginTop: 10, fontFamily: "'Inter', sans-serif" }}>
              {hookSub}
            </div>
          </div>
          {renderBottomPill("#0F172A", "#FACC15", isSoloStage ? `SOLO • ${host1} (STORYTELLER)` : `${host1} (HOST) • ${host2}`)}
        </HeroBentoShell>
      </div>
    );
  }

  // POLA A2: Closing Social CTA Hero Bento Card
  if (mode === "social_cta") {
    const items = [
      { icon: "👍", label: "LIKE", color: "#2563EB" },
      { icon: "💬", label: "KOMEN", color: "#D97706" },
      { icon: "🔔", label: "SUB", color: "#DC2626" },
    ];
    const activeIdx = Math.floor(lf30 / 18) % items.length;
    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} tiltY={5} accentColor="#F59E0B" width={cardW} minHeight={cardH}>
          {renderTopBar("#EF4444", "DISKUSI BARENG", "9:16 SHORTS")}
          <div style={{ display: "flex", justifyContent: "center", gap: 18, transform: `scale(${iconSpring})` }}>
            {items.map((it, idx) => {
              const active = idx === activeIdx;
              return (
                <div
                  key={it.label}
                  style={{
                    flex: 1,
                    background: active ? it.color : "#E2E8F0",
                    color: active ? "#FFFFFF" : "#0F172A",
                    borderRadius: 22,
                    padding: "18px 12px",
                    textAlign: "center",
                    transform: `scale(${active ? 1.06 : 1})`,
                    boxShadow: active ? `0 12px 26px ${it.color}55` : "none",
                  }}
                >
                  <div style={{ fontSize: 44 }}>{it.icon}</div>
                  <div style={{ fontSize: 30, fontWeight: 900, marginTop: 4, fontFamily: "'Inter', sans-serif" }}>{it.label}</div>
                </div>
              );
            })}
          </div>
          {renderBottomPill("#0F172A", "#FFFFFF", "👇 TULIS PENDAPAT KALIAN!")}
        </HeroBentoShell>
      </div>
    );
  }

  // POLA C: Side Thought-Pop above active speaker's side (clears @PODKABAR neon wall & fades cleanly)
  if (mode === "side_pop") {
    const meta = pickSidePopMeta(dialog, overlayText);
    if (!meta.stat || meta.stat === "POIN UTAMA") return null;
    const alignLeft = isLeftSpeaking;
    return (
      <div
        style={{
          position: "absolute",
          top: isLandscape ? 68 : 215,
          left: alignLeft ? (isLandscape ? 54 : 46) : undefined,
          right: alignLeft ? undefined : (isLandscape ? 54 : 46),
          transform: `translateY(${floatY}px)`,
          zIndex: 28,
          pointerEvents: "none",
        }}
      >
        <HeroBentoShell
          localFrame={localFrame}
          fadeOut={fadeOut}
          tiltY={alignLeft ? 5 : -5}
          tiltX={3}
          accentColor={meta.accent}
          width={isLandscape ? 370 : 465}
          minHeight={132}
          maxHeight={185}
          padding="16px 22px"
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ fontSize: 44, transform: `scale(${iconSpring})`, flexShrink: 0 }}>{meta.icon}</div>
            <div>
              <div style={{ color: "#475569", fontSize: 23, fontWeight: 900, fontFamily: "monospace", lineHeight: 1.05, letterSpacing: 0.6 }}>
                {meta.badge}
              </div>
              <div style={{ color: "#0F172A", fontSize: meta.stat.length > 18 ? 26 : 32, fontWeight: 900, fontFamily: "'Inter', sans-serif", lineHeight: 1.12, marginTop: 4 }}>
                {meta.stat}
              </div>
            </div>
          </div>
        </HeroBentoShell>
        {/* Clean compact speech-tail chevron pointing down toward the active speaker (never crosses @PODKABAR neon sign) */}
        <div
          style={{
            position: "absolute",
            bottom: -14,
            left: alignLeft ? 64 : undefined,
            right: alignLeft ? undefined : 64,
            width: 0,
            height: 0,
            borderLeft: "14px solid transparent",
            borderRight: "14px solid transparent",
            borderTop: `16px solid ${meta.accent}`,
            opacity: fadeOut,
            filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.45))",
          }}
        />
      </div>
    );
  }

  // POLA B1: Hero Bento Comparison / Dynamic Split Comparison & Racing Bars
  if (mode === "design_content") {
    const comp = extractComparisonPair(dialog, overlayText);
    const isAi = !comp && /\bai\b|konten|umkm|desain/i.test(`${dialog} ${overlayText}`);
    const aiEase = spring({ frame: Math.max(0, localFrame - beat10), fps, config: { damping: 14, stiffness: 160 } });
    const leftBarPct = Math.round(interpolate(dataProg, [0, 1], [4, comp ? comp.leftPct : 20]));
    const rightBarPct = Math.round(aiEase * (comp ? comp.rightPct : 100));
    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} accentColor="#0EA5E9" width={cardW} minHeight={cardH}>
          {renderTopBar("#0EA5E9", comp ? "KOMPARASI DATA" : isAi ? "AI CREATIVE WORKFLOW" : "PERBANDINGAN EFEKTIF", comp ? "VS" : isAi ? "UMKM" : "DATA")}
          <div style={{ display: "flex", flexDirection: "column", gap: 18, transform: `scale(${0.96 + iconSpring * 0.04})` }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                <span style={{ color: "#334155", fontSize: 28, fontWeight: 800 }}>{comp ? comp.leftLabel : "Cara Lama"}</span>
                <span style={{ color: "#DC2626", fontSize: 32, fontWeight: 900 }}>{comp ? comp.leftVal : `${leftBarPct}%`}</span>
              </div>
              <div style={{ height: 22, borderRadius: 99, background: "#CBD5E1", overflow: "hidden" }}>
                <div style={{ width: `${leftBarPct}%`, height: "100%", borderRadius: 99, background: "linear-gradient(90deg, #DC2626, #F97316)" }} />
              </div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                <span style={{ color: "#0F172A", fontSize: 30, fontWeight: 900 }}>{comp ? comp.rightLabel : isAi ? "Pakai AI" : "Strategi Baru"}</span>
                <span style={{ color: "#059669", fontSize: 34, fontWeight: 900 }}>{comp ? comp.rightVal : `${rightBarPct}%`}</span>
              </div>
              <div style={{ height: 26, borderRadius: 99, background: "#CBD5E1", overflow: "hidden" }}>
                <div style={{ width: `${rightBarPct}%`, height: "100%", borderRadius: 99, background: "linear-gradient(90deg, #0284C7, #10B981)" }} />
              </div>
            </div>
          </div>
          {renderBottomPill(comp ? "#0F172A" : "#059669", comp ? "#FACC15" : "#FFFFFF", comp ? `DATA NYATA: ${comp.leftLabel} vs ${comp.rightLabel}` : isAi ? "+340% LEBIH CEPAT" : `${overlayText || "HASIL MAKSIMAL"}`)}
        </HeroBentoShell>
      </div>
    );
  }

  // POLA B2: Hero Bento Connected Node Diagram (Parses custom overlayText arrows or adapts to topic)
  if (mode === "step_flow" || mode === "automation_chat") {
    const arrowParts = (overlayText || "")
      .replace(/->/g, "→")
      .split("→")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const nodes =
      mode === "automation_chat"
        ? [
            { icon: "📩", title: "INPUT", color: "#0284C7" },
            { icon: "🤖", title: "OTOMASI", color: "#7C3AED" },
            { icon: "✅", title: "BERES", color: "#059669" },
          ]
        : arrowParts.length >= 3
        ? [
            { icon: "🔍", title: arrowParts[0].slice(0, 10), color: "#DC2626" },
            { icon: "⚡", title: arrowParts[1].slice(0, 10), color: "#0284C7" },
            { icon: "🎯", title: arrowParts[2].slice(0, 10), color: "#059669" },
          ]
        : [
            { icon: "🔍", title: "MASALAH", color: "#DC2626" },
            { icon: "⚡", title: "SKILL", color: "#0284C7" },
            { icon: "💰", title: "SOLUSI", color: "#059669" },
          ];
    const dotFlow = (Math.max(0, lf30 - 10) * 0.04) % 1;
    const dotX1 = 195 + dotFlow * 90;
    const dotX2 = 465 + dotFlow * 90;
    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} tiltY={sceneIdx % 2 === 0 ? -5 : 5} accentColor="#7C3AED" width={cardW} minHeight={cardH}>
          {renderTopBar("#7C3AED", "ALUR STRATEGI", "3 STEP")}
          <svg width="100%" height={isLandscape ? 140 : 190} viewBox="0 0 780 180">
            <line x1="190" y1="90" x2="290" y2="90" stroke="#94A3B8" strokeWidth="5" strokeDasharray="8 8" />
            <line x1="490" y1="90" x2="590" y2="90" stroke="#94A3B8" strokeWidth="5" strokeDasharray="8 8" />
            {localFrame >= beat10 && (
              <>
                <circle cx={dotX1} cy="90" r="9" fill="#0284C7" />
                <circle cx={dotX2} cy="90" r="9" fill="#059669" />
              </>
            )}
            {nodes.map((n, idx) => {
              const nx = 10 + idx * 280;
              const nodePop = spring({ frame: Math.max(0, localFrame - beat5 - idx * 3), fps, config: { damping: 12, stiffness: 170 } });
              return (
                <g key={n.title} transform={`translate(${nx + 100}, 90) scale(${nodePop}) translate(-100, -76)`}>
                  <rect x="0" y="0" width="200" height="152" rx="24" fill="#FFFFFF" stroke={n.color} strokeWidth="4" />
                  <text x="100" y="72" textAnchor="middle" fontSize="48">{n.icon}</text>
                  <text x="100" y="124" textAnchor="middle" fill="#0F172A" fontSize="27" fontWeight="900" fontFamily="sans-serif">{n.title}</text>
                </g>
              );
            })}
          </svg>
          {renderBottomPill("#0F172A", "#4ADE80", "🎯 FOKUS SOLUSI NYATA")}
        </HeroBentoShell>
      </div>
    );
  }

  // POLA A3: Universal Topic / News Spotlight Hero Bento (For ANY Non-AI Theme: Ekonomi, Kesehatan, Berita, Edukasi)
  if (mode === "topic_spotlight") {
    const statText = extractHighlightStat(dialog, overlayText);
    const numCallout = extractNumericCallout(dialog, overlayText);
    const bigHeadline = numCallout || statText;
    const epFallback = (title || "")
      .replace(/^@?(?:PODKABAR|PODCAST\s+RAKA)\s*[:|-]?\s*/i, "")
      .trim()
      .toUpperCase();
    const rawSubLabel = numCallout ? statText : (epFallback || "BEDAH FAKTA & DAMPAKNYA");
    const subLabel =
      rawSubLabel.trim().toUpperCase() === bigHeadline.trim().toUpperCase()
        ? (epFallback && epFallback !== bigHeadline.trim().toUpperCase()
            ? epFallback.slice(0, 32)
            : "BEDAH FAKTA & DAMPAKNYA")
        : rawSubLabel;
    const barEase = spring({ frame: Math.max(0, localFrame - beat10), fps, config: { damping: 14, stiffness: 150 } });
    return (
      <div style={heroBoxStyle}>
        <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} tiltY={sceneIdx % 2 === 0 ? -5 : 5} accentColor="#F59E0B" width={cardW} minHeight={cardH}>
          {renderTopBar("#F59E0B", "SOROTAN UTAMA", numCallout ? "DATA" : "FAKTA")}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18 }}>
            <div style={{ transform: `scale(${0.92 + iconSpring * 0.08})` }}>
              <div style={{ color: numCallout ? "#B45309" : "#0F172A", fontSize: bigHeadline.length > 18 ? 44 : bigHeadline.length > 10 ? 58 : 80, fontWeight: 900, lineHeight: 1.02, fontFamily: "'Inter', sans-serif", overflowWrap: "break-word" }}>
                {bigHeadline}
              </div>
              <div style={{ color: "#334155", fontSize: 30, fontWeight: 800, marginTop: 8 }}>
                {subLabel}
              </div>
            </div>
            <svg width={220} height={115} viewBox="0 0 220 115" style={{ flexShrink: 0 }}>
              {[0, 1, 2, 3].map((bi) => {
                const bh = (32 + bi * 20) * barEase;
                return (
                  <rect
                    key={bi}
                    x={16 + bi * 48}
                    y={104 - bh}
                    width="32"
                    height={Math.max(8, bh)}
                    rx="8"
                    fill={bi === 3 ? "#F59E0B" : "#0284C7"}
                  />
                );
              })}
            </svg>
          </div>
          {renderBottomPill("#0F172A", "#FACC15", "📌 POIN PENTING EPISODE")}
        </HeroBentoShell>
      </div>
    );
  }

  // POLA A4: Financial / Economy / Digital Revenue Hero Bento + Self-Drawing Curve
  const isDigitalProd = mode === "digital_product";
  const isNewsEconomy = /harga|ekonomi|inflasi|pajak|bbm|gaji/i.test(`${dialog} ${overlayText}`);
  const targetRp = isDigitalProd ? 7_500_000 : 15_000_000;
  const rollingRp = formatRupiahShort(interpolate(dataProg, [0, 1], [0, targetRp]));
  const isBearish = isNewsEconomy && /melemah|turun|anjlok|ambruk|defisit|krisis|phk|kabur|rugi/i.test(`${dialog} ${overlayText}`);
  const accentCol = isBearish ? "#EF4444" : isNewsEconomy ? "#F59E0B" : "#10B981";
  const econNum = isNewsEconomy ? extractNumericCallout(dialog, overlayText) : null;
  const heroHeadline = isNewsEconomy ? (econNum || extractHighlightStat(dialog, overlayText)) : `+${rollingRp}`;

  return (
    <div style={heroBoxStyle}>
      <HeroBentoShell localFrame={localFrame} fadeOut={fadeOut} accentColor={accentCol} width={cardW} minHeight={cardH}>
        {renderTopBar(accentCol, isNewsEconomy ? "TREN EKONOMI" : isDigitalProd ? "PRODUK DIGITAL" : "LIVE REVENUE", isNewsEconomy ? "UPDATE" : "24/7 AUTO")}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ transform: `scale(${0.92 + iconSpring * 0.08})` }}>
            <div style={{ color: isNewsEconomy ? "#B45309" : "#059669", fontSize: heroHeadline.length > 16 ? (isLandscape ? 44 : 52) : isLandscape ? 64 : 80, fontWeight: 900, lineHeight: 1.0, fontFamily: "'Inter', sans-serif", letterSpacing: -1.5, overflowWrap: "break-word" }}>
              {heroHeadline}
            </div>
            <div style={{ color: "#334155", fontSize: isLandscape ? 26 : 30, fontWeight: 800, marginTop: 6 }}>
              {isNewsEconomy ? (econNum && extractHighlightStat(dialog, overlayText).trim().toUpperCase() !== heroHeadline.trim().toUpperCase() ? extractHighlightStat(dialog, overlayText) : "Dampak ke Biaya Harian") : isDigitalProd ? "E-Book • Template • Stiker" : "Profit Jasa & Solusi"}
            </div>
          </div>
          <svg width={isLandscape ? 230 : 270} height={isLandscape ? 90 : 120} viewBox="0 0 260 120" style={{ flexShrink: 0 }}>
            <line x1="10" y1="106" x2="250" y2="106" stroke="#CBD5E1" strokeWidth="3" />
            <polyline
              fill="none"
              stroke={accentCol}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="340"
              strokeDashoffset={340 * (1 - dataProg)}
              points={isBearish ? "14,22 68,36 122,48 170,42 214,82 246,100" : "14,102 68,86 122,72 170,78 214,34 246,16"}
            />
            {dataProg > 0.05 && (
              <circle cx={14 + 232 * dataProg} cy={isBearish ? 22 + 78 * dataProg : 102 - 86 * dataProg} r="9" fill={accentCol} />
            )}
          </svg>
        </div>
        {renderBottomPill(
          isNewsEconomy ? "#0F172A" : "#059669",
          isNewsEconomy ? "#FACC15" : "#FFFFFF",
          isNewsEconomy ? "📊 ANALISIS DAMPAK NYATA" : isDigitalProd ? "💎 BIKIN SEKALI • JUAL BERKALI-KALI" : "💰 ASET PRODUKTIF"
        )}
      </HeroBentoShell>
    </div>
  );
};
