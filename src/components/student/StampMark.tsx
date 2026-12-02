import { RARITY_LABEL, type StampDesign } from "@/lib/stampDesigns";

/** 도장판 칸 안에 들어가는 작은 도장. 폰에서는 이모지만, 넓은 화면에서는 글자도 보여요. */
export function StampCell({ design, tilt }: { design: StampDesign; tilt: string }) {
  return (
    <div
      title={design.text}
      className={`flex h-full w-full flex-col items-center justify-center rounded-xl border-2 bg-gradient-to-br ${design.bg} ${design.color} ${tilt} animate-stamp-pop shadow-md sm:rounded-2xl ${
        design.rarity === "legend" ? "ring-2 ring-yellow-400 ring-offset-1" : ""
      }`}
    >
      <span className="text-xl leading-none sm:text-3xl">{design.emoji}</span>
      <span className="mt-0.5 hidden text-[10px] font-black leading-none sm:block">{design.text}</span>
    </div>
  );
}

/** 오늘 받은 도장을 크게 보여주는 도장. */
export function StampBig({ design }: { design: StampDesign }) {
  const rarity = RARITY_LABEL[design.rarity];
  return (
    <div className="flex flex-col items-center gap-1 py-1">
      <div
        className={`flex h-28 w-28 -rotate-12 animate-stamp-pop flex-col items-center justify-center rounded-full border-[5px] border-double bg-gradient-to-br ${design.bg} ${design.color} ${
          design.rarity === "legend" ? "shadow-[0_0_24px_rgba(251,191,36,0.8)]" : "shadow-md"
        }`}
      >
        <span className="text-3xl leading-none">{design.emoji}</span>
        <span className="mt-1 text-base font-black leading-tight">{design.text}</span>
      </div>
      {rarity && (
        <span className="rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-2.5 py-0.5 text-[11px] font-black text-white shadow">
          {design.condition
            ? `🎯 ${design.condition} 달성! 도전 도장`
            : `✨ ${rarity} 도장이 나왔어요!${design.rarity === "legend" ? " 선물 하나 더! 🎁" : ""}`}
        </span>
      )}
    </div>
  );
}
