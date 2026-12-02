"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Gift, Search } from "lucide-react";
import { RealTopBar } from "@/components/RealTopBar";
import { setGoldenClaim, setRewardClaim, setSeason1Claim } from "@/lib/actions/rewards";
import { formatSeoulDate, studyDateLabel } from "@/lib/date";
import { earnedRewards } from "@/lib/rewards";
import type { Database } from "@/lib/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type StudentRow = Pick<Profile, "id" | "name" | "username" | "round" | "stamp_count" | "stamp_goal">;
type Claim = Pick<Database["public"]["Tables"]["reward_claims"]["Row"], "student_id" | "round" | "stage" | "claimed_at">;
type OldReward = Pick<
  Database["public"]["Tables"]["season1_rewards"]["Row"],
  "student_id" | "round" | "stage" | "needed" | "rounded_up" | "claimed_at"
>;

// 한 학생이 받을 선물 한 칸. 지난 시즌(7·15·20)과 새 시즌(3·5·7)을 한 줄에 같이 보여줍니다.
interface GiftItem {
  key: string;
  kind: "old" | "new" | "gold";
  recordId?: string;
  round: number;
  stage: number;
  label: string;
}

const itemKey = (old: boolean, studentId: string, round: number, stage: number) =>
  `${old ? "old" : "new"}:${studentId}:${round}:${stage}`;
const goldKey = (recordId: string) => `gold:${recordId}`;

export function AdminRewardsView({
  admin,
  students,
  claims,
  oldRewards,
  goldens,
  goldClaims,
  loadError,
}: {
  admin: Profile;
  students: StudentRow[];
  claims: Claim[];
  oldRewards: OldReward[];
  goldens: { id: string; student_id: string; record_date: string }[];
  goldClaims: { record_id: string; claimed_at: string }[];
  loadError: string | null;
}) {
  // key → 받은 시각. 체크/해제 결과를 이 상태에만 반영해 페이지 전체를 다시 불러오지 않습니다.
  const [claimed, setClaimed] = useState<Map<string, string>>(() => {
    const m = new Map<string, string>();
    for (const c of claims) m.set(itemKey(false, c.student_id, c.round, c.stage), c.claimed_at);
    for (const o of oldRewards) if (o.claimed_at) m.set(itemKey(true, o.student_id, o.round, o.stage), o.claimed_at);
    for (const g of goldClaims) m.set(goldKey(g.record_id), g.claimed_at);
    return m;
  });

  const itemsByStudent = useMemo(() => {
    const map = new Map<string, GiftItem[]>();
    for (const o of oldRewards) {
      const list = map.get(o.student_id) ?? [];
      list.push({
        key: itemKey(true, o.student_id, o.round, o.stage),
        kind: "old",
        round: o.round,
        stage: o.stage,
        label: `지난 시즌 ${o.round}회차 ${o.needed}개${o.rounded_up ? " (올림)" : ""}`,
      });
      map.set(o.student_id, list);
    }
    for (const s of students) {
      const list = map.get(s.id) ?? [];
      for (const r of earnedRewards(s)) {
        list.push({
          key: itemKey(false, s.id, r.round, r.stage),
          kind: "new",
          round: r.round,
          stage: r.stage,
          label: `${r.round}회차 ${r.count}개`,
        });
      }
      map.set(s.id, list);
    }
    for (const g of goldens) {
      const list = map.get(g.student_id) ?? [];
      list.push({
        key: goldKey(g.id),
        kind: "gold",
        recordId: g.id,
        round: 0,
        stage: 0,
        label: `🏆 황금 도장 보너스 · ${studyDateLabel(g.record_date)}`,
      });
      map.set(g.student_id, list);
    }
    return map;
  }, [students, oldRewards, goldens]);

  // 처음 열었을 때 미수령이 있던 학생. 체크하자마자 카드가 사라지면 실수로 눌렀을 때 되돌리기 어려워서
  // "안 받은 학생" 보기에서도 이 학생들은 새로고침 전까지 남겨 둡니다.
  const [initiallyPending] = useState(
    () =>
      new Set(
        students
          .filter((s) => (itemsByStudent.get(s.id) ?? []).some((it) => !claimed.has(it.key)))
          .map((s) => s.id),
      ),
  );
  const [onlyPending, setOnlyPending] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(loadError);

  const rows = students.map((s) => {
    const items = itemsByStudent.get(s.id) ?? [];
    const pending = items.filter((it) => !claimed.has(it.key)).length;
    return { student: s, items, pending };
  });
  const totalPending = rows.reduce((n, r) => n + r.pending, 0);
  const pendingStudents = rows.filter((r) => r.pending > 0).length;

  const q = query.trim();
  const visible = rows
    .filter((r) => (onlyPending ? r.pending > 0 || initiallyPending.has(r.student.id) : true))
    .filter((r) => !q || r.student.name.includes(q) || (r.student.username ?? "").includes(q))
    // 체크할 때마다 순서가 바뀌지 않도록 처음 상태 기준으로만 미수령 학생을 위로 올립니다.
    .sort((a, b) => Number(initiallyPending.has(b.student.id)) - Number(initiallyPending.has(a.student.id)));

  const toggle = (studentId: string, item: GiftItem) => {
    const next = !claimed.has(item.key);
    const prevAt = claimed.get(item.key);
    const apply = (at: string | undefined) =>
      setClaimed((m) => {
        const copy = new Map(m);
        if (at) copy.set(item.key, at);
        else copy.delete(item.key);
        return copy;
      });
    setError(null);
    apply(next ? new Date().toISOString() : undefined);
    const saved =
      item.kind === "gold" && item.recordId
        ? setGoldenClaim(studentId, item.recordId, next)
        : (item.kind === "old" ? setSeason1Claim : setRewardClaim)(studentId, item.round, item.stage, next);
    return saved.then((res) => {
      if (!res.ok) {
        apply(prevAt);
        setError(res.message ?? "저장하지 못했어요. 잠시 후 다시 시도해주세요.");
      } else if (next && res.claimedAt) {
        apply(res.claimedAt);
      }
    });
  };

  return (
    <div>
      <RealTopBar name={admin.name} roleLabel="관리자" />
      <main className="mx-auto max-w-2xl space-y-4 px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-4">
        <Link
          href="/admin"
          className="flex min-h-11 w-fit items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-50"
        >
          <ArrowLeft size={14} /> 학생 관리로
        </Link>

        <div className="rounded-2xl border-2 border-white/70 bg-white/70 p-4 shadow-md backdrop-blur">
          <h1 className="flex items-center gap-2 text-lg font-bold text-purple-700">
            <Gift size={20} className="text-amber-500" /> 선물 수령 체크
          </h1>
          <p className="text-sm text-gray-500">
            아직 안 받아 간 선물 {totalPending}개 · 학생 {pendingStudents}명
          </p>
          <p className="mt-1 text-xs text-gray-400">
            <b className="text-violet-500">지난 시즌</b>은 12/2까지 모은 도장(7·15·20개, 2개 이내 올림),
            나머지는 새 도장판(3·5·7개) 선물, <b className="text-amber-600">🏆</b>는 황금 도장 보너스예요. 건넨 칸을 누르면 받음, 다시 누르면 취소돼요.
            이미 줬는데 체크를 못 한 선물도 여기서 눌러 주세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 flex-1 items-center gap-2 rounded-full border border-gray-200 bg-white px-3.5">
            <Search size={15} className="text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이름 또는 학번으로 찾기"
              className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
            />
          </label>
          <div className="flex rounded-full border border-gray-200 bg-white p-1 text-xs font-semibold">
            {[
              [true, "안 받은 학생"],
              [false, "전체"],
            ].map(([value, label]) => (
              <button
                key={String(value)}
                type="button"
                onClick={() => setOnlyPending(value as boolean)}
                className={`min-h-9 rounded-full px-3 ${onlyPending === value ? "bg-amber-500 text-white" : "text-gray-500"}`}
              >
                {label as string}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-600">{error}</p>}

        <section className="space-y-2.5">
          {visible.map(({ student, items, pending }) => (
            <div
              key={student.id}
              className="rounded-2xl border-2 border-white/70 bg-white/85 p-3.5 shadow-md backdrop-blur"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-semibold text-gray-800">
                  {student.name}
                  {student.username && <span className="ml-1.5 text-xs font-normal text-gray-400">{student.username}</span>}
                </p>
                <p className="shrink-0 text-xs text-gray-500">
                  {student.round}회차 · 도장 {student.stamp_count}/{student.stamp_goal}
                  {pending > 0 && <span className="ml-1.5 font-bold text-amber-600">미수령 {pending}</span>}
                </p>
              </div>
              {items.length === 0 ? (
                <p className="mt-2 text-xs text-gray-400">아직 받을 선물이 없어요.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {items.map((it) => (
                    <RewardChip
                      key={it.key}
                      item={it}
                      claimedAt={claimed.get(it.key)}
                      onToggle={() => toggle(student.id, it)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
          {visible.length === 0 && (
            <p className="rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-400">
              {onlyPending && !q ? "모든 학생이 선물을 받아 갔어요. 🎉" : "해당하는 학생이 없어요."}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

function RewardChip({
  item,
  claimedAt,
  onToggle,
}: {
  item: GiftItem;
  claimedAt: string | undefined;
  onToggle: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(onToggle)}
      aria-pressed={Boolean(claimedAt)}
      className={`flex min-h-10 items-center gap-1 rounded-full border-2 px-3 py-1.5 text-xs font-bold transition active:scale-[0.97] disabled:opacity-60 ${
        claimedAt
          ? "border-green-200 bg-green-50 text-green-700"
          : item.kind === "old"
            ? "border-violet-300 bg-violet-50 text-violet-700"
            : item.kind === "gold"
              ? "border-yellow-400 bg-gradient-to-r from-yellow-100 to-amber-200 text-amber-800"
              : "border-amber-300 bg-amber-50 text-amber-700"
      }`}
    >
      {claimedAt ? <Check size={13} /> : <Gift size={13} />}
      {item.label}
      <span className="font-medium opacity-75">
        {claimedAt ? `받음 · ${formatSeoulDate(claimedAt)}` : "미수령"}
      </span>
    </button>
  );
}
