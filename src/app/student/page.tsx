import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/isConfigured";
import { getSignedPhotoUrl } from "@/lib/supabase/storage";
import { currentStudyDateStr, studyStreak } from "@/lib/date";
import { HOME_QUERY_TIMEOUT_MS, withTimeout } from "@/lib/async/withTimeout";
import { unclaimedRewards } from "@/lib/rewards";
import { RealStudentView } from "@/components/student/real/RealStudentView";

export default async function StudentPage() {
  if (!isSupabaseConfigured) redirect("/");

  const supabase = await createClient();
  const userRes = await withTimeout(
    supabase.auth.getUser(),
    HOME_QUERY_TIMEOUT_MS,
    null,
  );
  const user = userRes?.data.user ?? null;
  if (!user) redirect("/login");

  const profileRes = await withTimeout(
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    HOME_QUERY_TIMEOUT_MS,
    null,
  );
  const profile = profileRes?.data ?? null;
  if (!profile) redirect("/login");
  if (profile.role !== "student") redirect(`/${profile.role}`);

  const date = currentStudyDateStr();
  const recordRes = await withTimeout(
    supabase
      .from("study_records")
      .select("*")
      .eq("student_id", user.id)
      .eq("record_date", date)
      .maybeSingle(),
    HOME_QUERY_TIMEOUT_MS,
    { data: null },
  );
  const record = recordRes.data ?? null;

  // 연속 인증 계산용으로 최근 120일 인증 날짜만 가져옵니다.
  const since = new Date(`${date}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 120);

  // 부가 조회들: 하나라도 느리거나 실패해도 홈 화면은 뜨도록 각각 timeout + 빈 값 처리.
  const [plannerPhotoUrl, studyPhotoUrl, noticesRes, recentAwardsRes, doneRes, claimsRes, oldGiftsRes] =
    await Promise.all([
      withTimeout(getSignedPhotoUrl(supabase, record?.planner_photo_url), HOME_QUERY_TIMEOUT_MS, null),
      withTimeout(getSignedPhotoUrl(supabase, record?.study_photo_url), HOME_QUERY_TIMEOUT_MS, null),
      withTimeout(
        supabase
          .from("notices")
          .select("id, title, is_pinned, created_at")
          .order("is_pinned", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(3),
        HOME_QUERY_TIMEOUT_MS,
        { data: null },
      ),
      // 선생님이 "도장 선물하기"로 준 보너스 도장(최근 3개).
      withTimeout(
        supabase
          .from("stamp_awards")
          .select("id, reason, awarded_at")
          .eq("student_id", user.id)
          .order("awarded_at", { ascending: false })
          .limit(3),
        HOME_QUERY_TIMEOUT_MS,
        { data: null },
      ),
      withTimeout(
        supabase
          .from("study_records")
          .select("record_date")
          .eq("student_id", user.id)
          .eq("status", "approved")
          .gte("record_date", since.toISOString().slice(0, 10)),
        HOME_QUERY_TIMEOUT_MS,
        { data: null },
      ),
      withTimeout(
        supabase.from("reward_claims").select("round, stage").eq("student_id", user.id),
        HOME_QUERY_TIMEOUT_MS,
        { data: null, error: null },
      ),
      // 지난 시즌(12/2까지, 7·15·20개) 선물 중 아직 안 받아 간 것.
      withTimeout(
        supabase
          .from("season1_rewards")
          .select("round, stage, needed")
          .eq("student_id", user.id)
          .is("claimed_at", null)
          .order("round")
          .order("stage"),
        HOME_QUERY_TIMEOUT_MS,
        { data: null, error: null },
      ),
    ]);

  // RPC/조회 결과가 실패·타임아웃하면 data 가 null 이거나 예상 밖의 형태일 수
  // 있으므로, 클라이언트 컴포넌트에 넘기기 전에 항상 배열로 정규화합니다.
  const notices = Array.isArray(noticesRes?.data) ? noticesRes.data : [];
  const recentAwards = Array.isArray(recentAwardsRes?.data) ? recentAwardsRes.data : [];
  const doneDates = Array.isArray(doneRes?.data) ? doneRes.data.map((r) => r.record_date) : [];
  const streak = studyStreak(doneDates, date);
  // 수령 기록을 못 불러왔으면 "받을 선물" 알림을 잘못 띄우지 않도록 비워 둡니다.
  const pendingGifts =
    Array.isArray(claimsRes?.data) && !claimsRes.error
      ? unclaimedRewards(profile, claimsRes.data)
      : [];

  return (
    <RealStudentView
      profile={profile}
      record={record ?? null}
      plannerPhotoUrl={plannerPhotoUrl}
      studyPhotoUrl={studyPhotoUrl}
      notices={notices}
      recentAwards={recentAwards}
      streak={streak}
      pendingGifts={pendingGifts}
      oldGifts={Array.isArray(oldGiftsRes?.data) ? oldGiftsRes.data : []}
    />
  );
}
