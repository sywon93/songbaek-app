"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { BarChart3, Check, ClipboardList, Gift, Megaphone, Pencil, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { RealTopBar } from "@/components/RealTopBar";
import { Modal } from "@/components/ui/Modal";
import { approveSignup, createStudent, deleteProfile, updateUsername } from "@/lib/actions/admin";
import { formatSeoulDateTime } from "@/lib/date";
import type { Database } from "@/lib/supabase/types";
import type { RecordStatus } from "@/lib/mock/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export function RealAdminView({
  admin,
  students,
  mentors,
  giftWaiting,
  pendingSignups,
  todayStatus,
}: {
  admin: Profile;
  students: Profile[];
  mentors: Profile[];
  giftWaiting: { name: string; count: number }[];
  pendingSignups: Profile[];
  todayStatus: Map<string, RecordStatus>;
}) {
  const total = students.length;
  const approvedToday = students.filter((s) => todayStatus.get(s.id) === "approved").length;
  const notStartedToday = students.filter((s) => !todayStatus.has(s.id)).length;
  const giftTotal = giftWaiting.reduce((n, g) => n + g.count, 0);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);

  return (
    <div>
      <RealTopBar name={admin.name} roleLabel="관리자" />
      <main className="mx-auto max-w-2xl space-y-4 px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-4">
        <div className="rounded-2xl border-2 border-white/70 bg-white/70 p-4 shadow-md backdrop-blur">
          <h1 className="flex items-center gap-2 text-lg font-bold text-purple-700">
            <ShieldCheck size={20} className="text-rose-500" /> 전체 학생 도장 현황
          </h1>
          <p className="text-sm text-gray-500">
            전체 {total}명 · 오늘 인증 완료 {approvedToday}명 · 미시작 {notStartedToday}명
          </p>
        </div>

        {pendingSignups.length > 0 && <PendingSignups list={pendingSignups} />}

        {giftWaiting.length > 0 && (
          <Link
            href="/admin/rewards"
            className="block rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-md active:scale-[0.99]"
          >
            <p className="flex items-center gap-1.5 text-base font-bold text-amber-800">
              <Gift size={18} className="text-amber-500" /> 선물 받으러 올 학생 {giftWaiting.length}명 · 선물 {giftTotal}개
            </p>
            <p className="mt-1 line-clamp-2 text-xs text-amber-700">
              {giftWaiting.map((g) => (g.count > 1 ? `${g.name}(${g.count})` : g.name)).join(", ")}
            </p>
            <p className="mt-1.5 text-[11px] font-semibold text-amber-600">주고 나서 체크하기 →</p>
          </Link>
        )}

        <Link
          href="/admin/records"
          className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-white/70 bg-white/85 px-4 py-3 text-sm font-bold text-gray-800 shadow-md backdrop-blur active:scale-[0.99]"
        >
          <span className="flex items-center gap-2">
            <ClipboardList size={16} className="text-rose-500" /> 전체 학생 학습 기록 및 도장 관리
          </span>
          <span className="text-xs font-medium text-gray-400">날짜별 조회 · 수동 승인 →</span>
        </Link>

        <Link
          href="/admin/notices"
          className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-white/70 bg-white/85 px-4 py-3 text-sm font-bold text-gray-800 shadow-md backdrop-blur active:scale-[0.99]"
        >
          <span className="flex items-center gap-2">
            <Megaphone size={16} className="text-rose-500" /> 공지사항 관리
          </span>
          <span className="text-xs font-medium text-gray-400">작성 · 수정 · 삭제 →</span>
        </Link>

        <Link
          href="/admin/rewards"
          className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-white/70 bg-white/85 px-4 py-3 text-sm font-bold text-gray-800 shadow-md backdrop-blur active:scale-[0.99]"
        >
          <span className="flex items-center gap-2">
            <Gift size={16} className="text-amber-500" /> 선물 수령 체크
          </span>
          <span className="text-xs font-medium text-gray-400">누가 받아 갔는지 →</span>
        </Link>

        <div className="grid grid-cols-3 gap-2">
          <SummaryTile label="전체 학생" value={`${total}명`} />
          <SummaryTile label="오늘 인증 완료" value={`${approvedToday}명`} accent="text-green-600" />
          <SummaryTile label="오늘 미시작" value={`${notStartedToday}명`} accent="text-gray-500" />
        </div>

        <section className="overflow-x-auto rounded-2xl border-2 border-white/70 bg-white/85 shadow-md backdrop-blur">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2 font-medium">학생</th>
                <th className="px-3 py-2 font-medium">회차</th>
                <th className="px-3 py-2 font-medium">도장</th>
                <th className="px-3 py-2 font-medium">오늘</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.map((s) => (
                <StudentRow
                  key={s.id}
                  student={s}
                  status={todayStatus.get(s.id) ?? "none"}
                  onEditUsername={() => setEditingProfile(s)}
                />
              ))}
            </tbody>
          </table>
        </section>

        <CreateStudentForm />
        {mentors.length > 0 && <MentorRoster mentors={mentors} onEditUsername={setEditingProfile} />}
      </main>

      <Modal open={editingProfile !== null} onClose={() => setEditingProfile(null)}>
        {editingProfile && (
          <EditUsernameForm profile={editingProfile} onDone={() => setEditingProfile(null)} />
        )}
      </Modal>
    </div>
  );
}

// 학생 가입 신청 목록: 승인하면 바로 로그인 가능, 거절하면 계정 삭제.
function PendingSignups({ list }: { list: Profile[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<void>) => {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch {
        setError("처리하지 못했어요. 잠시 후 다시 눌러 주세요.");
      }
    });
  };
  const approveAll = () =>
    run(async () => {
      for (const s of list) await approveSignup(s.id);
    });

  return (
    <section className="rounded-2xl border-2 border-sky-300 bg-sky-50/90 p-4 shadow-md">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-base font-bold text-sky-800">
          <UserPlus size={18} className="text-sky-500" /> 가입 신청 {list.length}명
        </h2>
        {list.length > 1 && (
          <button
            type="button"
            disabled={pending}
            onClick={approveAll}
            className="min-h-10 rounded-full bg-sky-500 px-3.5 text-xs font-bold text-white disabled:opacity-60"
          >
            모두 승인
          </button>
        )}
      </div>
      <p className="mb-2 text-[11px] text-sky-700">이름과 학번이 우리 학생이 맞는지 보고 승인해 주세요.</p>
      <ul className="space-y-1.5">
        {list.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-gray-800">
                {s.name} <span className="font-medium text-gray-500">· {s.username ?? "학번 없음"}</span>
              </p>
              <p className="text-[11px] text-gray-400">{formatSeoulDateTime(s.created_at) ?? ""} 신청</p>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => approveSignup(s.id))}
              className="flex min-h-10 items-center gap-1 rounded-full bg-sky-500 px-3 text-xs font-bold text-white disabled:opacity-60"
            >
              <Check size={14} /> 승인
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => deleteProfile(s.id))}
              className="min-h-10 rounded-full border border-gray-200 px-3 text-xs font-semibold text-gray-500 disabled:opacity-60"
            >
              거절
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-xs font-medium text-red-500">{error}</p>}
    </section>
  );
}

function SummaryTile({ label, value, accent = "text-rose-600" }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border-2 border-white/70 bg-white/85 p-3 text-center shadow-md backdrop-blur">
      <p className={`text-lg font-bold ${accent}`}>{value}</p>
      <p className="mt-0.5 flex items-center justify-center gap-1 text-[11px] text-gray-400">
        <BarChart3 size={11} /> {label}
      </p>
    </div>
  );
}

function StudentRow({
  student,
  status,
  onEditUsername,
}: {
  student: Profile;
  status: RecordStatus;
  onEditUsername: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const achieved = student.stamp_count >= student.stamp_goal;
  const pct = Math.min(100, Math.round((student.stamp_count / student.stamp_goal) * 100));

  const handleDelete = () => {
    startTransition(async () => {
      await deleteProfile(student.id);
    });
  };

  return (
    <tr>
      <td className="px-3 py-2.5">
        <p className="font-medium text-gray-800">{student.name}</p>
        <button
          type="button"
          onClick={onEditUsername}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-rose-500"
        >
          학번 {student.username ?? "미지정"}
          <Pencil size={10} />
        </button>
      </td>
      <td className="px-3 py-2.5">
        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-600">
          {student.round}회차
        </span>
      </td>
      <td className="px-3 py-2.5">
        <div className="w-28">
          <div className="flex items-center justify-between text-[11px]">
            <span className={achieved ? "font-semibold text-rose-600" : "text-gray-500"}>
              {student.stamp_count}/{student.stamp_goal}
            </span>
            {achieved && <span title="목표 달성">🎉</span>}
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className={`h-full rounded-full ${achieved ? "bg-rose-500" : "bg-rose-300"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </td>
      <td className="px-3 py-2.5">
        <StatusBadge status={status} />
      </td>
      <td className="px-3 py-2.5 text-right">
        <button
          type="button"
          disabled={pending}
          onClick={handleDelete}
          title="학생 계정 삭제"
          className="rounded-full p-2.5 text-gray-300 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
        >
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  );
}

function MentorRoster({
  mentors,
  onEditUsername,
}: {
  mentors: Profile[];
  onEditUsername: (mentor: Profile) => void;
}) {
  const [pending, startTransition] = useTransition();
  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteProfile(id);
    });
  };
  return (
    <section className="rounded-2xl border-2 border-white/70 bg-white/85 p-4 shadow-md backdrop-blur">
      <h2 className="text-base font-bold text-gray-800">예전 멘토 계정</h2>
      <p className="mb-3 text-[11px] text-gray-400">멘토링이 끝났어요. 필요 없으면 휴지통으로 지워 주세요.</p>
      <div className="space-y-2">
        {mentors.map((m) => (
          <div key={m.id} className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-sm">
            <div>
              <span className="font-medium text-gray-700">{m.name}</span>
              <button
                type="button"
                onClick={() => onEditUsername(m)}
                className="ml-2 inline-flex items-center gap-1 text-xs text-gray-400 hover:text-rose-500"
              >
                아이디 {m.username ?? "미지정"}
                <Pencil size={10} />
              </button>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => handleDelete(m.id)}
              className="rounded-full p-2.5 text-gray-300 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {mentors.length === 0 && <p className="text-center text-xs text-gray-400">등록된 멘토가 없어요.</p>}
      </div>
    </section>
  );
}

function CreateStudentForm() {
  const [state, action, pending] = useActionState(createStudent, null);
  return (
    <form action={action} className="space-y-2 rounded-2xl border-2 border-white/70 bg-white/85 p-4 shadow-md backdrop-blur">
      <h2 className="flex items-center gap-1.5 text-base font-bold text-gray-800">
        <UserPlus size={16} className="text-rose-500" /> 학생 계정 추가
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <input name="name" placeholder="이름" required className="min-h-12 rounded-lg border border-gray-300 px-3 py-3 text-base" />
        <input
          name="studentIdNumber"
          inputMode="numeric"
          pattern="\d{4,5}"
          maxLength={5}
          placeholder="학번 (예: 10101)"
          required
          className="min-h-12 rounded-lg border border-gray-300 px-3 py-3 text-base"
        />
      </div>
      <input
        name="password"
        type="password"
        placeholder="초기 비밀번호 (6자 이상)"
        required
        minLength={6}
        className="min-h-12 w-full rounded-lg border border-gray-300 px-3 py-3 text-base"
      />
      {state?.error && <p className="text-xs font-medium text-red-500">{state.error}</p>}
      {state?.success && <p className="text-xs font-medium text-green-600">{state.success}</p>}
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-rose-500 py-3 text-sm font-bold text-white active:scale-[0.99] disabled:opacity-60"
      >
        <Plus size={14} /> {pending ? "생성 중..." : "학생 추가"}
      </button>
    </form>
  );
}

function EditUsernameForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [state, action, pending] = useActionState(
    updateUsername.bind(null, profile.id),
    null,
  );
  const isStudent = profile.role === "student";

  useEffect(() => {
    if (state?.success) onDone();
  }, [state?.success, onDone]);

  return (
    <form action={action} className="space-y-3">
      <h2 className="text-base font-bold text-gray-800">
        {profile.name} {isStudent ? "학번" : "아이디"} 수정
      </h2>
      <input
        name="username"
        inputMode={isStudent ? "numeric" : "text"}
        pattern={isStudent ? "\\d{4,5}" : "[a-zA-Z0-9_]{3,20}"}
        maxLength={isStudent ? 5 : 20}
        defaultValue={profile.username ?? ""}
        placeholder={isStudent ? "학번 (예: 10101)" : "아이디 (예: mentor1)"}
        required
        className="min-h-12 w-full rounded-lg border border-gray-300 px-3 py-3 text-base"
      />
      {state?.error && <p className="text-xs font-medium text-red-500">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-violet-500 py-3 text-sm font-bold text-white active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? "저장 중..." : "저장하기"}
      </button>
    </form>
  );
}
