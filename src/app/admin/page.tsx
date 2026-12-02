import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/isConfigured";
import { currentStudyDateStr } from "@/lib/date";
import { HOME_QUERY_TIMEOUT_MS, withTimeout } from "@/lib/async/withTimeout";
import { RealAdminView } from "@/components/admin/real/RealAdminView";
import { unclaimedRewards } from "@/lib/rewards";
import { GOLDEN_BONUS_FROM, isGoldenBonus } from "@/lib/stampDesigns";
import type { RecordStatus } from "@/lib/mock/types";

export default async function AdminPage() {
  if (!isSupabaseConfigured) redirect("/");

  const supabase = await createClient();
  const userRes = await withTimeout(
    supabase.auth.getUser(),
    HOME_QUERY_TIMEOUT_MS,
    null,
  );
  const user = userRes?.data.user ?? null;
  if (!user) redirect("/login/admin");

  const profileRes = await withTimeout(
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    HOME_QUERY_TIMEOUT_MS,
    null,
  );
  const profile = profileRes?.data ?? null;
  if (!profile) redirect("/login/admin");
  if (profile.role !== "admin") redirect(`/${profile.role}`);

  const date = currentStudyDateStr();
  const [studentsRes, mentorsRes, claimsRes, recordsRes] = await Promise.all([
    withTimeout(
      supabase.from("profiles").select("*").eq("role", "student").order("username"),
      HOME_QUERY_TIMEOUT_MS,
      { data: null },
    ),
    withTimeout(
      supabase.from("profiles").select("*").eq("role", "mentor").order("name"),
      HOME_QUERY_TIMEOUT_MS,
      { data: null },
    ),
    withTimeout(
      supabase.from("reward_claims").select("student_id, round, stage"),
      HOME_QUERY_TIMEOUT_MS,
      { data: null, error: null },
    ),
    withTimeout(
      supabase.from("study_records").select("student_id, status").eq("record_date", date),
      HOME_QUERY_TIMEOUT_MS,
      { data: null },
    ),
  ]);
  // 지난 시즌(7·15·20개) 선물 중 아직 체크 안 된 것.
  const oldRes = await withTimeout(
    supabase.from("season1_rewards").select("student_id").is("claimed_at", null),
    HOME_QUERY_TIMEOUT_MS,
    { data: null, error: null },
  );
  const oldPending = new Map<string, number>();
  for (const o of oldRes.error ? [] : (oldRes.data ?? [])) {
    oldPending.set(o.student_id, (oldPending.get(o.student_id) ?? 0) + 1);
  }
  // 황금 도장 보너스 중 아직 체크 안 된 것도 같이 셉니다.
  const [goldRecordsRes, goldClaimsRes] = await Promise.all([
    withTimeout(
      supabase
        .from("study_records")
        .select("id, student_id, record_date")
        .eq("status", "approved")
        .gte("record_date", GOLDEN_BONUS_FROM),
      HOME_QUERY_TIMEOUT_MS,
      { data: null, error: null },
    ),
    withTimeout(
      supabase.from("golden_bonus_claims").select("record_id"),
      HOME_QUERY_TIMEOUT_MS,
      { data: null, error: null },
    ),
  ]);
  if (!goldRecordsRes.error && !goldClaimsRes.error) {
    const claimedGold = new Set((goldClaimsRes.data ?? []).map((g) => g.record_id));
    for (const r of goldRecordsRes.data ?? []) {
      if (isGoldenBonus(r) && !claimedGold.has(r.id)) {
        oldPending.set(r.student_id, (oldPending.get(r.student_id) ?? 0) + 1);
      }
    }
  }

  const todayStatus = new Map<string, RecordStatus>(
    (recordsRes.data ?? []).map((r) => [r.student_id, r.status as RecordStatus]),
  );

  const allStudents = studentsRes.data ?? [];
  // 가입 신청 후 승인 대기 중인 학생은 따로 보여주고 현황표에서는 뺍니다.
  const pendingSignups = allStudents.filter((s) => s.is_approved === false);
  const students = allStudents.filter((s) => s.is_approved !== false);
  // 받을 자격이 생겼는데 아직 안 받아 간 선물(학생별 개수). 수령 기록을 못 읽었으면 비워 둡니다.
  const claims = claimsRes.error ? null : (claimsRes.data ?? []);
  const giftWaiting = claims
    ? students
        .map((s) => ({
          name: s.name,
          count:
            unclaimedRewards(s, claims.filter((c) => c.student_id === s.id)).length +
            (oldPending.get(s.id) ?? 0),
        }))
        .filter((g) => g.count > 0)
    : [];

  return (
    <RealAdminView
      admin={profile}
      students={students}
      mentors={mentorsRes.data ?? []}
      giftWaiting={giftWaiting}
      pendingSignups={pendingSignups}
      todayStatus={todayStatus}
    />
  );
}
