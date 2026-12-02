"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  Gift,
  Lock,
  MapPin,
  Megaphone,
  MessageCircleQuestion,
  NotebookPen,
  Pin,
  PlayCircle,
  RefreshCw,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { PhotoUploader } from "@/components/ui/PhotoUploader";
import { RealTopBar } from "@/components/RealTopBar";
import { startNextRound, startToday, submitToday } from "@/lib/actions/study";
import { formatSeoulDateTime } from "@/lib/date";
import type { EarnedReward } from "@/lib/rewards";
import { CLASSIC_DESIGN, RARITY_LABEL, STAMP_DESIGNS, designById, stampDesignFor } from "@/lib/stampDesigns";
import { StampBig, StampCell } from "@/components/student/StampMark";
import { Songi, type SongiMood } from "@/components/student/Songi";
import { InstallHint } from "@/components/InstallHint";
import { friendlyErrorMessage } from "@/components/ui/Toast";
import type { Database } from "@/lib/supabase/types";

type NoticePreview = Pick<
  Database["public"]["Tables"]["notices"]["Row"],
  "id" | "title" | "is_pinned" | "created_at"
>;
type StampAward = Pick<
  Database["public"]["Tables"]["stamp_awards"]["Row"],
  "id" | "reason" | "awarded_at"
>;

const AddToHomeScreenTip = dynamic(
  () => import("@/components/AddToHomeScreenTip").then((m) => m.AddToHomeScreenTip),
  { ssr: false },
);

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type StudyRecord = Database["public"]["Tables"]["study_records"]["Row"];

const REWARD_TIERS = [
  { count: 3, icon: "🎁", stage: "1차", bg: "from-orange-200 via-amber-200 to-orange-300", ring: "ring-orange-300", border: "border-amber-300" },
  { count: 5, icon: "🎁", stage: "2차", bg: "from-slate-100 via-violet-100 to-slate-200", ring: "ring-violet-300", border: "border-violet-300" },
  { count: 7, icon: "🎁", stage: "3차", bg: "from-yellow-200 via-amber-200 to-yellow-300", ring: "ring-yellow-300", border: "border-yellow-300" },
];

const STAMP_PALETTE = [
  { border: "border-pink-200", bg: "from-pink-300 to-rose-300" },
  { border: "border-amber-200", bg: "from-amber-200 to-orange-300" },
  { border: "border-emerald-200", bg: "from-emerald-200 to-teal-300" },
  { border: "border-sky-200", bg: "from-sky-200 to-blue-300" },
  { border: "border-violet-200", bg: "from-violet-200 to-purple-300" },
];

export function RealStudentView({
  profile,
  record,
  plannerPhotoUrl,
  studyPhotoUrl,
  notices,
  recentAwards,
  streakText,
  mood,
  pendingGifts,
  oldGifts,
  stampDesignIds,
  todayDesignId,
  goldGifts,
  pastBoards,
}: {
  profile: Profile;
  record: StudyRecord | null;
  plannerPhotoUrl: string | null;
  studyPhotoUrl: string | null;
  notices: NoticePreview[] | null | undefined;
  recentAwards: StampAward[] | null | undefined;
  streakText: string;
  mood: SongiMood;
  pendingGifts: EarnedReward[];
  oldGifts: { round: number; stage: number; needed: number }[];
  stampDesignIds: string[];
  todayDesignId?: string;
  goldGifts: { id: string; label: string }[];
  pastBoards: PastBoard[];
}) {
  const { stamp_count: stampCount, stamp_goal: stampGoal, round } = profile;
  const achieved = stampCount >= stampGoal;
  const [pending, startTransitionFn] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  // 새로 받을 선물이 생겼을 때 한 번만 축하 창을 띄웁니다(폰마다 기억).
  const latestGift = pendingGifts.at(-1);
  const latestGiftKey = latestGift ? `${profile.id}:${latestGift.round}:${latestGift.stage}` : null;
  useEffect(() => {
    if (!latestGiftKey) return;
    try {
      if (localStorage.getItem("songbaek:lastGiftSeen") === latestGiftKey) return;
    } catch {}
    const t = setTimeout(() => {
      try {
        localStorage.setItem("songbaek:lastGiftSeen", latestGiftKey);
      } catch {}
      setShowCelebration(true);
    }, 400);
    return () => clearTimeout(t);
  }, [latestGiftKey]);

  const cells = Array.from({ length: stampGoal }, (_, i) => i < stampCount);
  // 도장판 칸마다 들어갈 도장 디자인: 가장 최근에 받은 도장들(stamp_count 개)을 순서대로.
  const shown = Math.min(stampCount, stampGoal);
  const boardIds = stampDesignIds.slice(Math.max(0, stampDesignIds.length - stampCount)).slice(0, shown);
  const boardDesign = (i: number) => designById(boardIds[i] ?? "classic");
  const tiers = REWARD_TIERS.filter((t) => t.count <= stampGoal);
  const status = record?.status ?? "none";

  const run = (fn: () => Promise<void>) => {
    setError(null);
    startTransitionFn(async () => {
      try {
        await fn();
      } catch (e) {
        setError(friendlyErrorMessage(e));
      }
    });
  };

  return (
    <div>
      <RealTopBar name={profile.name} roleLabel="학생" />
      <main className="mx-auto max-w-2xl space-y-4 px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-4">
        <InstallHint />
        <AddToHomeScreenTip />
        <div className="flex items-center gap-3 rounded-2xl border-2 border-white/70 bg-white/70 p-4 shadow-md backdrop-blur">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-purple-700">
              안녕하세요, {profile.name}님! 👋
            </h1>
            <p className="text-sm text-gray-500">
              학번 {profile.username ?? "미지정"} · 오늘도 화이팅! 🌸
            </p>
            <p className="mt-2 inline-flex items-center gap-1 rounded-2xl bg-orange-50 px-2.5 py-1 text-xs font-bold leading-snug text-orange-600">
              {streakText}
            </p>
          </div>
          <Songi mood={mood} size={76} className="shrink-0" />
        </div>

        {pendingGifts.length + oldGifts.length + goldGifts.length > 0 && (
          <GiftAlert
            gifts={[
              ...oldGifts.map((g) => ({ key: `old:${g.round}:${g.stage}`, text: `지난 도장판 ${g.needed}개` })),
              ...pendingGifts.map((g) => ({ key: `${g.round}:${g.stage}`, text: `${g.round}회차 · 도장 ${g.count}개` })),
              ...goldGifts.map((g) => ({ key: `gold:${g.id}`, text: `🏆 황금 도장 보너스 (${g.label})` })),
            ]}
          />
        )}

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
            {error}
          </p>
        )}

        <NoticesPreviewSection notices={notices} />

        <Link
          href="/student/records"
          className="flex items-center gap-2.5 rounded-2xl border-2 border-white/70 bg-white/85 p-3.5 shadow-md backdrop-blur active:scale-[0.99] sm:p-4"
        >
          <NotebookPen size={18} className="shrink-0 text-rose-500" />
          <div className="flex-1">
            <p className="text-sm font-bold text-gray-800">내 학습 기록</p>
            <p className="text-[11px] text-gray-400">지금까지 인증한 공부 일지를 모아봐요</p>
          </div>
          <span className="shrink-0 text-[11px] font-medium text-gray-400">전체보기 →</span>
        </Link>

        {/* 도장판 */}
        <section className="rounded-2xl border-2 border-white/70 bg-white/80 p-3 shadow-md backdrop-blur sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-bold text-rose-500">
              🐣 나의 도장판
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-500">
                {round}회차
              </span>
            </h2>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-sm font-bold text-rose-500">
              {Math.min(stampCount, stampGoal)} / {stampGoal}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((filled, i) => {
              const position = i + 1;
              const tier = tiers.find((t) => t.count === position);
              const palette = STAMP_PALETTE[i % STAMP_PALETTE.length];
              const tilt = i % 2 === 0 ? "-rotate-6" : "rotate-6";

              if (tier && filled) {
                return (
                  <div key={i} className="relative aspect-square">
                    <StampCell design={boardDesign(i)} tilt={tilt} />
                    <span className="absolute -right-1 -top-1.5 text-base leading-none drop-shadow sm:text-xl">🎁</span>
                  </div>
                );
              }

              if (tier) {
                return (
                  <div
                    key={i}
                    className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl border-2 sm:rounded-2xl border-dashed ${tier.border} ${
                      filled
                        ? `border-solid bg-gradient-to-br ${tier.bg} shadow-lg ring-4 ring-offset-1 ${tier.ring} animate-stamp-pop`
                        : "bg-white/50"
                    }`}
                  >
                    <span className={`leading-none drop-shadow-md ${filled ? "animate-sparkle text-2xl sm:text-4xl" : "text-xl opacity-50 sm:text-3xl"}`}>
                      {tier.icon}
                    </span>
                    <span className={`text-[10px] font-bold leading-none ${filled ? "text-white" : "text-slate-800"}`}>
                      {tier.count}개
                    </span>
                    {filled && <Sparkles size={14} className="absolute -right-1 -top-1 text-yellow-400 animate-sparkle" />}
                  </div>
                );
              }

              if (filled) {
                return (
                  <div key={i} className="aspect-square">
                    <StampCell design={boardDesign(i)} tilt={tilt} />
                  </div>
                );
              }

              return (
                <div
                  key={i}
                  className={`flex aspect-square items-center justify-center rounded-xl border-2 border-dashed text-base font-bold text-gray-300 sm:rounded-2xl sm:text-xl ${palette.border} bg-white/50`}
                >
                  {position}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {tiers.map((t) => (
              <span key={t.count} className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {t.icon} {t.count}개
              </span>
            ))}
          </div>

          <p className="mt-2 text-center text-[11px] text-gray-400">
            도장 3개 · 5개 · 7개마다 학용품 선물! 7개를 채우면 새 도장판이 시작돼요.
          </p>

          {achieved && (
            <div className="mt-4 rounded-2xl bg-gradient-to-br from-rose-300 via-orange-300 to-amber-300 p-4 text-white shadow-md">
              <p className="flex items-center gap-2 font-bold">
                🎉 {round}회차 도장판 완성! 새 도장판으로 계속 모아요
              </p>
              {achieved && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => startNextRound(profile.id))}
                  className="mt-3 flex min-h-11 items-center justify-center gap-1 rounded-full bg-white px-3 py-2.5 text-xs font-bold text-rose-500 hover:bg-white/90 disabled:opacity-60"
                >
                  <RefreshCw size={14} /> 🎉 다음 회차 도장판 시작하기
                </button>
              )}
            </div>
          )}

          <Modal open={showCelebration} onClose={() => setShowCelebration(false)}>
            <div className="flex flex-col items-center text-center">
              <span className="mb-2 text-4xl animate-sparkle">🎁</span>
              <h3 className="text-lg font-bold text-purple-700">선물 받을 시간! 🎉</h3>
              <p className="mt-1 text-sm text-gray-600">
                {latestGift ? `${latestGift.round}회차 도장 ${latestGift.count}개를 모았어요!` : "도장을 모았어요!"}
                <br />
                1학년부 교무실로 찾아와 선물 {pendingGifts.length}개를 받아가세요!
              </p>
              <div className="mt-4 flex w-full items-start gap-2 rounded-2xl bg-rose-50 p-3 text-left text-sm text-gray-700">
                <MapPin size={18} className="mt-0.5 shrink-0 text-rose-400" />
                <div>
                  <p className="font-semibold">1학년부 교무실</p>
                  <p className="text-gray-500">본관 2층, 1학년 교실 옆</p>
                  <p className="text-gray-500">평일 08:00 ~ 17:00</p>
                </div>
              </div>
              {achieved && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => startNextRound(profile.id))}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-400 to-orange-300 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
                >
                  <RefreshCw size={16} /> 다음 회차 도장판 시작하기
                </button>
              )}
            </div>
          </Modal>
        </section>

        <StampCollection designIds={stampDesignIds} />
        <PastBoards boards={pastBoards} total={stampDesignIds.length} />

        <RecentAwardsSection awards={recentAwards} />

        {/* 오늘의 학습 시작 */}
        <section className="rounded-2xl border-2 border-white/70 bg-white/85 p-3 shadow-md backdrop-blur sm:p-4">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-800">
            <PlayCircle size={18} className="text-rose-500" /> 오늘의 학습 시작
          </h2>
          {status !== "none" ? (
            <div className="flex items-center gap-3 rounded-xl bg-green-50 p-3">
              {plannerPhotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={plannerPhotoUrl} alt="플래너 사진" className="h-16 w-16 rounded-lg object-cover" />
              )}
              <div className="flex items-center gap-1.5 text-sm font-medium text-green-700">
                <CheckCircle2 size={16} /> 오늘 학습을 시작했어요!
              </div>
            </div>
          ) : (
            <StartForm
              pending={pending}
              onStart={(photo) => run(() => startToday(photo))}
            />
          )}
        </section>

        {/* 오늘의 학습 마감 */}
        <section className="rounded-2xl border-2 border-white/70 bg-white/85 p-3 shadow-md backdrop-blur sm:p-4">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-800">
            <Clock size={18} className="text-rose-500" /> 오늘의 학습 마감
          </h2>

          {status === "none" && (
            <div className="flex items-center gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-400">
              <Lock size={16} /> 먼저 오늘의 학습을 시작해주세요.
            </div>
          )}

          {status === "started" && (
            <EndForm
              pending={pending}
              onSubmit={(payload) => run(() => submitToday(payload))}
            />
          )}

          {(status === "submitted" || status === "approved") && record && (
            <div className="space-y-3">
              <div
                className={`flex items-center gap-1.5 rounded-lg p-2.5 text-sm font-medium ${
                  status === "approved" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                <CheckCircle2 size={16} />
                {status === "approved" ? "인증 완료! 도장을 받았어요." : "제출 완료! 도장을 찍고 있어요..."}
              </div>
              {status === "approved" && <StampBig design={designById(todayDesignId ?? stampDesignFor(record.id).id)} />}
              <div className="flex gap-3">
                {studyPhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={studyPhotoUrl} alt="공부 인증 사진" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                )}
                <div className="flex-1 space-y-1 text-sm">
                  <p className="font-medium text-gray-700">{record.study_minutes}분</p>
                  <p className="flex items-start gap-1 text-gray-500">
                    <StickyNote size={14} className="mt-0.5 shrink-0" /> {record.study_content}
                  </p>
                </div>
              </div>
              {record.student_note && (
                <div className="flex items-start gap-2 rounded-xl bg-violet-50 p-3">
                  <MessageCircleQuestion size={16} className="mt-0.5 shrink-0 text-violet-500" />
                  <div>
                    <p className="text-xs font-semibold text-violet-700">오늘의 한 줄 소감</p>
                    <p className="mt-0.5 text-sm text-violet-900">{record.student_note}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

// "도장 선물하기"로 부여된 보너스 도장을 가장 최근 것부터 보여줍니다.
// 갑자기 도장이 늘어나 당황하지 않도록, 도장판 바로 아래(가장 먼저 눈에
// 띄는 자리)에서 사유를 명확히 알려줍니다. 전체 이력은 "내 학습 기록" 쪽에서도
// 볼 수 있어요.
function RecentAwardsSection({ awards }: { awards: StampAward[] | null | undefined }) {
  const list = Array.isArray(awards) ? awards : [];
  if (list.length === 0) return null;

  return (
    <section className="space-y-2">
      {list.map((a) => (
        <div
          key={a.id}
          className="flex items-start gap-2.5 rounded-2xl border-2 border-amber-200 bg-amber-50/80 p-3.5 shadow-md backdrop-blur"
        >
          <Gift size={18} className="mt-0.5 shrink-0 text-amber-500" />
          <div>
            <p className="text-sm font-bold text-amber-800">🎁 선생님의 특별 도장</p>
            <p className="mt-0.5 text-sm text-amber-900">{a.reason}</p>
            <p className="mt-1 text-[11px] text-amber-600">
              {formatSeoulDateTime(a.awarded_at) ?? ""}
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}

// 받을 자격이 생겼는데 아직 안 받아 간 선물. 선생님이 "선물 수령 체크"에서
// 체크하면 사라집니다.
function GiftAlert({ gifts }: { gifts: { key: string; text: string }[] }) {
  return (
    <section className="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-md">
      <p className="flex items-center gap-1.5 text-base font-bold text-amber-800">
        <Gift size={18} className="animate-sparkle text-amber-500" /> 받아 갈 선물이 {gifts.length}개 있어요!
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {gifts.map((g) => (
          <span
            key={g.key}
            className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-700 shadow-sm"
          >
            🎁 {g.text}
          </span>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-amber-700">
        <MapPin size={13} /> 1학년부 교무실(본관 2층)로 와서 받아 가세요 · 평일 08:00~17:00
      </p>
    </section>
  );
}

interface PastBoard {
  round: number;
  goal: number;
  count: number;
  gifts: { needed: number; roundedUp: boolean; claimed: boolean }[];
}

// 지난 도장판(12/1까지, 20칸 판). 접어 두었다가 누르면 펼쳐져요.
function PastBoards({ boards, total }: { boards: PastBoard[]; total: number }) {
  if (boards.length === 0) return null;
  const pastStamps = boards.reduce((n, b) => n + b.count, 0);
  return (
    <details className="group rounded-2xl border-2 border-white/70 bg-white/80 p-3 shadow-md backdrop-blur sm:p-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2">
        <span className="text-base font-bold text-rose-600">📚 지난 도장판 {boards.length}판</span>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
          지금까지 도장 총 {total}개
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-500 group-open:hidden">펼치기</span>
          <span className="hidden rounded-full bg-gray-100 px-2 py-0.5 group-open:inline">접기</span>
        </span>
      </summary>
      <p className="mt-1 text-[11px] text-gray-400">12월 1일까지 모은 도장 {pastStamps}개 · 7·15·20개마다 선물</p>
      <div className="mt-3 space-y-3">
        {boards.map((b) => {
          const giftAt = new Map(b.gifts.map((g) => [g.needed, g]));
          return (
            <div key={b.round} className="rounded-xl bg-rose-50/60 p-2.5">
              <p className="mb-1.5 text-xs font-bold text-gray-700">
                {b.round}회차 · {b.count}/{b.goal}
                {b.count >= b.goal && <span className="ml-1 text-rose-500">완성 🎉</span>}
              </p>
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: b.goal }, (_, i) => {
                  const n = i + 1;
                  const gift = giftAt.get(n);
                  return (
                    <div
                      key={n}
                      className={`relative flex aspect-square items-center justify-center rounded-md text-[13px] ${
                        i < b.count ? "-rotate-6 border border-red-300 bg-white" : "border border-dashed border-gray-200 bg-white/60"
                      }`}
                    >
                      {i < b.count ? "💮" : <span className="text-[9px] text-gray-300">{n}</span>}
                      {gift && <span className="absolute -right-1 -top-1.5 text-[10px]">🎁</span>}
                    </div>
                  );
                })}
              </div>
              {b.gifts.length > 0 && (
                <p className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-semibold">
                  {b.gifts.map((g) => (
                    <span
                      key={g.needed}
                      className={`rounded-full px-2 py-0.5 ${g.claimed ? "bg-green-50 text-green-600" : "bg-amber-100 text-amber-700"}`}
                    >
                      🎁 {g.needed}개{g.roundedUp ? "(올림)" : ""} · {g.claimed ? "받음" : "받으러 오세요!"}
                    </span>
                  ))}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}

// 도장 도감: 지금까지 모은 도장 종류. 안 나온 도장은 ? 로 가려 둡니다.
function StampCollection({ designIds }: { designIds: string[] }) {
  const counts = new Map<string, number>();
  for (const id of designIds) {
    if (id === CLASSIC_DESIGN.id) continue; // 12/2 전 도장은 도감에 안 들어가요.
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return (
    <section className="rounded-2xl border-2 border-white/70 bg-white/80 p-3 shadow-md backdrop-blur sm:p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-bold text-violet-600">📒 도장 도감</h2>
        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-500">
          {counts.size} / {STAMP_DESIGNS.length} 종류
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {STAMP_DESIGNS.map((d) => {
          const n = counts.get(d.id) ?? 0;
          const rarity = RARITY_LABEL[d.rarity];
          return n > 0 ? (
            <div
              key={d.id}
              className={`relative flex flex-col items-center rounded-xl border-2 bg-gradient-to-br px-1 py-2 ${d.bg} ${d.color}`}
            >
              <span className="text-2xl leading-none">{d.emoji}</span>
              <span className="mt-1 text-[10px] font-black leading-tight">{d.text}</span>
              <span className="text-[10px] font-semibold opacity-70">×{n}</span>
              {rarity && (
                <span className="absolute -top-2 rounded-full bg-amber-400 px-1.5 text-[9px] font-black text-white">{rarity}</span>
              )}
            </div>
          ) : (
            <div
              key={d.id}
              className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-1 py-2 text-gray-300"
            >
              <span className="text-2xl font-black leading-none">?</span>
              <span className="mt-1 text-[10px] font-bold leading-tight">
                {d.condition ? `🎯 ${d.condition}` : rarity ? `${rarity} 도장` : "아직 못 모았어요"}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[11px] text-gray-400">🎯 도전 도장은 조건을 채운 날 받아요. 나머지는 랜덤! 🏆 황금 도장이 나오면 선물 하나 더!</p>
    </section>
  );
}

function NoticesPreviewSection({
  notices,
}: {
  notices: NoticePreview[] | null | undefined;
}) {
  const list = Array.isArray(notices) ? notices : [];
  if (list.length === 0) return null;
  return (
    <Link
      href="/student/notices"
      className="block rounded-2xl border-2 border-white/70 bg-white/85 p-3.5 shadow-md backdrop-blur active:scale-[0.99] sm:p-4"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-800">
          <Megaphone size={16} className="text-rose-500" /> 공지사항
        </h2>
        <span className="text-[11px] font-medium text-gray-400">전체보기 →</span>
      </div>
      <ul className="space-y-1">
        {list.map((n) => (
          <li key={n.id} className="flex items-center gap-1.5 truncate text-xs text-gray-600">
            {n.is_pinned && <Pin size={11} className="shrink-0 text-rose-400" />}
            <span className="truncate">{n.title}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}

function StartForm({
  pending,
  onStart,
}: {
  pending: boolean;
  onStart: (photoDataUrl: string) => void;
}) {
  const [photo, setPhoto] = useState<string | undefined>();
  return (
    <div className="space-y-3">
      <PhotoUploader label="오늘 계획을 적은 플래너 사진을 올려주세요" value={photo} onChange={setPhoto} />
      <button
        type="button"
        disabled={!photo || pending}
        onClick={() => photo && onStart(photo)}
        className="min-h-12 w-full rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        {pending ? "제출 중..." : "학습 시작 제출하기"}
      </button>
    </div>
  );
}

function EndForm({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (payload: {
    studyPhotoDataUrl: string;
    studyMinutes: number;
    studyContent: string;
    studentNote: string;
  }) => void;
}) {
  const [photo, setPhoto] = useState<string | undefined>();
  const [minutes, setMinutes] = useState("");
  const [content, setContent] = useState("");
  const [note, setNote] = useState("");
  const canSubmit = photo && Number(minutes) > 0 && content.trim().length > 0;

  return (
    <div className="space-y-3">
      <PhotoUploader label="공부한 내용을 인증할 사진을 올려주세요" value={photo} onChange={setPhoto} />
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">공부 시간 (분)</label>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="예: 90"
          className="min-h-12 w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-rose-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">학습 내용</label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          placeholder="오늘 공부한 내용을 간단히 적어주세요"
          className="w-full resize-none rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-rose-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-1 flex items-center gap-1 text-xs font-medium text-gray-500">
          📝 오늘의 한 줄 소감 (선택)
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="예) 오늘 비문학 지문이 잘 안 읽혔어요 / 오늘 계획한 분량 완벽 달성!"
          className="w-full resize-none rounded-lg border border-violet-200 bg-violet-50/30 px-3 py-3 text-base focus:border-violet-400 focus:outline-none"
        />
      </div>
      <button
        type="button"
        disabled={!canSubmit || pending}
        onClick={() =>
          photo &&
          onSubmit({
            studyPhotoDataUrl: photo,
            studyMinutes: Number(minutes),
            studyContent: content.trim(),
            studentNote: note.trim(),
          })
        }
        className="min-h-12 w-full rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        {pending ? "제출 중..." : "학습 마감 제출하기"}
      </button>
    </div>
  );
}
