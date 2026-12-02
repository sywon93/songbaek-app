/**
 * 모으는 재미를 위한 도장 디자인.
 * 도장마다(학습 기록·선물 도장의 id 기준) 디자인이 정해지므로 DB 를 바꾸지 않아도
 * 새로고침해도 같은 도장이 보입니다. weight 가 작을수록 잘 안 나와요(합계 100).
 */
export type StampRarity = "common" | "rare" | "legend";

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
}

export const STAMP_DESIGNS: StampDesign[] = [
  { id: "good", text: "참 잘했어요", emoji: "💮", rarity: "common", weight: 10, color: "text-rose-500 border-rose-400", bg: "from-rose-50 to-pink-100" },
  { id: "best", text: "최고야", emoji: "👍", rarity: "common", weight: 10, color: "text-orange-500 border-orange-400", bg: "from-orange-50 to-amber-100" },
  { id: "cool", text: "멋져요", emoji: "✨", rarity: "common", weight: 10, color: "text-violet-500 border-violet-400", bg: "from-violet-50 to-purple-100" },
  { id: "star", text: "훌륭해요", emoji: "🌟", rarity: "common", weight: 10, color: "text-amber-500 border-amber-400", bg: "from-yellow-50 to-amber-100" },
  { id: "clover", text: "잘했어요", emoji: "🍀", rarity: "common", weight: 10, color: "text-emerald-600 border-emerald-400", bg: "from-emerald-50 to-green-100" },
  { id: "turtle", text: "꾸준해요", emoji: "🐢", rarity: "common", weight: 10, color: "text-teal-600 border-teal-400", bg: "from-teal-50 to-cyan-100" },
  { id: "fire", text: "집중왕", emoji: "🔥", rarity: "common", weight: 10, color: "text-red-500 border-red-400", bg: "from-red-50 to-orange-100" },
  { id: "muscle", text: "노력상", emoji: "💪", rarity: "common", weight: 10, color: "text-sky-600 border-sky-400", bg: "from-sky-50 to-blue-100" },
  { id: "party", text: "대단해요", emoji: "🎉", rarity: "common", weight: 10, color: "text-pink-500 border-pink-400", bg: "from-pink-50 to-fuchsia-100" },
  { id: "brain", text: "천재다", emoji: "🧠", rarity: "rare", weight: 4, color: "text-indigo-600 border-indigo-500", bg: "from-indigo-100 to-violet-200" },
  { id: "crown", text: "공부왕", emoji: "👑", rarity: "rare", weight: 3, color: "text-yellow-600 border-yellow-500", bg: "from-yellow-100 to-amber-200" },
  { id: "gold", text: "황금 도장", emoji: "🏆", rarity: "legend", weight: 3, color: "text-amber-700 border-amber-500", bg: "from-yellow-200 via-amber-200 to-yellow-300" },
];

/**
 * 황금 도장(전설)이 나오면 선물 하나 더! 이 날짜(학습일) 이후의 인증 도장부터 적용.
 * (선생님이 주는 선물 도장은 제외 — 공부 인증 도장만)
 */
export const GOLDEN_BONUS_FROM = "2026-12-02";
export const GOLDEN_DESIGN_ID = "gold";

export function isGoldenBonus(record: { id: string; record_date: string }): boolean {
  return record.record_date >= GOLDEN_BONUS_FROM && stampDesignFor(record.id).id === GOLDEN_DESIGN_ID;
}

export const RARITY_LABEL: Record<StampRarity, string> = {
  common: "",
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

export function stampDesignFor(id: string): StampDesign {
  let n = hash(id) % 100;
  for (const d of STAMP_DESIGNS) {
    if (n < d.weight) return d;
    n -= d.weight;
  }
  return STAMP_DESIGNS[0];
}
