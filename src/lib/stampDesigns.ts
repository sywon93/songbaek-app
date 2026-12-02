/**
 * 모으는 재미를 위한 도장 디자인.
 * 도장마다(학습 기록·선물 도장의 id 기준) 디자인이 정해지므로 DB 를 바꾸지 않아도
 * 새로고침해도 같은 도장이 보입니다. weight 가 작을수록 잘 안 나와요(합계 100).
 */
export type StampRarity = "common" | "challenge" | "rare" | "legend";

export interface StampDesign {
  id: string;
  text: string;
  emoji: string;
  rarity: StampRarity;
  weight: number;
  /** 도장 테두리·글자 색 */
  color: string;
  /** 칸 배경 */
  bg: string;
  /** 도전 도장: 이 조건을 채운 날 받아요(랜덤으로는 안 나와요). */
  condition?: string;
}

export const STAMP_DESIGNS: StampDesign[] = [
  // 랜덤 도장
  { id: "good", text: "참 잘했어요", emoji: "💮", rarity: "common", weight: 15, color: "text-rose-500 border-rose-400", bg: "from-rose-50 to-pink-100" },
  { id: "best", text: "최고야", emoji: "👍", rarity: "common", weight: 15, color: "text-orange-500 border-orange-400", bg: "from-orange-50 to-amber-100" },
  { id: "cool", text: "멋져요", emoji: "✨", rarity: "common", weight: 15, color: "text-violet-500 border-violet-400", bg: "from-violet-50 to-purple-100" },
  { id: "star", text: "훌륭해요", emoji: "🌟", rarity: "common", weight: 15, color: "text-amber-500 border-amber-400", bg: "from-yellow-50 to-amber-100" },
  { id: "clover", text: "잘했어요", emoji: "🍀", rarity: "common", weight: 15, color: "text-emerald-600 border-emerald-400", bg: "from-emerald-50 to-green-100" },
  { id: "party", text: "대단해요", emoji: "🎉", rarity: "common", weight: 15, color: "text-pink-500 border-pink-400", bg: "from-pink-50 to-fuchsia-100" },
  // 도전 도장: 조건을 채운 날 받아요
  { id: "turtle", text: "꾸준해요", emoji: "🐢", rarity: "challenge", weight: 0, condition: "3일 연속 인증", color: "text-teal-600 border-teal-400", bg: "from-teal-50 to-cyan-100" },
  { id: "muscle", text: "개근왕", emoji: "🏅", rarity: "challenge", weight: 0, condition: "5일 연속 인증", color: "text-sky-600 border-sky-400", bg: "from-sky-50 to-blue-100" },
  { id: "fire", text: "집중왕", emoji: "🔥", rarity: "challenge", weight: 0, condition: "하루 4시간 이상 공부", color: "text-red-500 border-red-400", bg: "from-red-50 to-orange-100" },
  // 희귀·전설 도장: 랜덤
  { id: "brain", text: "천재다", emoji: "🧠", rarity: "rare", weight: 4, color: "text-indigo-600 border-indigo-500", bg: "from-indigo-100 to-violet-200" },
  { id: "crown", text: "공부왕", emoji: "👑", rarity: "rare", weight: 3, color: "text-yellow-600 border-yellow-500", bg: "from-yellow-100 to-amber-200" },
  { id: "gold", text: "황금 도장", emoji: "🏆", rarity: "legend", weight: 3, color: "text-amber-700 border-amber-500", bg: "from-yellow-200 via-amber-200 to-yellow-300" },
];

/** 하루 이만큼 공부하면 집중왕 도장. */
export const FOCUS_MINUTES = 240;

/**
 * 황금 도장(전설)이 나오면 선물 하나 더! 이 날짜(학습일) 이후의 인증 도장부터 적용.
 * (선생님이 주는 선물 도장은 제외 — 공부 인증 도장만)
 */
export const GOLDEN_BONUS_FROM = "2026-12-02";

/**
 * 랜덤 도장(12종)은 이 학습일부터. 그 전에 받은 도장은 예전 그대로 '참 잘했어요' 도장이고
 * 도감에는 들어가지 않아요. 도장 id 앞에 CLASSIC_PREFIX 를 붙여 구분합니다.
 */
export const RANDOM_STAMPS_FROM = GOLDEN_BONUS_FROM;
export const CLASSIC_PREFIX = "classic:";

export const CLASSIC_DESIGN: StampDesign = {
  id: "classic",
  text: "참 잘했어요",
  emoji: "💮",
  rarity: "common",
  weight: 0,
  color: "text-red-500 border-red-400",
  bg: "from-white to-red-50",
};
export const GOLDEN_DESIGN_ID = "gold";

export function isGoldenBonus(record: { id: string; record_date: string }): boolean {
  return record.record_date >= GOLDEN_BONUS_FROM && stampDesignFor(record.id).id === GOLDEN_DESIGN_ID;
}

export const RARITY_LABEL: Record<StampRarity, string> = {
  common: "",
  challenge: "도전",
  rare: "희귀",
  legend: "전설",
};

// FNV-1a: 같은 id 는 항상 같은 숫자.
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 도장을 받은 그날의 기록(도전 도장 조건 확인용). 선물 도장에는 없어요. */
export interface StampContext {
  /** 그날까지 연속 인증 일수(주말 제외) */
  streak: number;
  /** 그날 공부 시간(분) */
  minutes: number | null;
}

const BY_ID = new Map(STAMP_DESIGNS.map((d) => [d.id, d]));

export function designById(id: string): StampDesign {
  return id === CLASSIC_DESIGN.id ? CLASSIC_DESIGN : (BY_ID.get(id) ?? STAMP_DESIGNS[0]);
}

/**
 * 도장 디자인 정하기.
 * 1) 희귀·전설(황금) 도장은 운: id 로 정해지고 조건보다 먼저예요(황금 확률 3% 유지).
 * 2) 아니면 그날 조건을 채웠으면 도전 도장(개근왕 > 꾸준해요 > 집중왕).
 * 3) 둘 다 아니면 보통 랜덤 도장.
 */
export function stampDesignFor(id: string, ctx?: StampContext): StampDesign {
  if (id.startsWith(CLASSIC_PREFIX)) return CLASSIC_DESIGN;
  let n = hash(id) % 100;
  let lucky = STAMP_DESIGNS[0];
  for (const d of STAMP_DESIGNS) {
    if (d.weight === 0) continue;
    if (n < d.weight) {
      lucky = d;
      break;
    }
    n -= d.weight;
  }
  if (lucky.rarity !== "common" || !ctx) return lucky;
  if (ctx.streak >= 5 && ctx.streak % 5 === 0) return BY_ID.get("muscle")!;
  if (ctx.streak === 3) return BY_ID.get("turtle")!;
  if ((ctx.minutes ?? 0) >= FOCUS_MINUTES) return BY_ID.get("fire")!;
  return lucky;
}
