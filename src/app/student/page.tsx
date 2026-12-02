import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/isConfigured";
import { getSignedPhotoUrl } from "@/lib/supabase/storage";
import { currentStudyDateStr, studyStreak } from "@/lib/date";
import { HOME_QUERY_TIMEOUT_MS, withTimeout } from "@/lib/async/withTimeout";
import { unclaimedRewards } from "@/lib/rewards";
import { streakMessage } from "@/lib/streakMessage";
import { songiMood } from "@/components/student/Songi";
import { CLASSIC_DESIGN, isGoldenBonus, RANDOM_STAMPS_FROM, stampDesignFor } from "@/lib/stampDesigns";
import { studyDateLabel } from "@/lib/date";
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

  // 부가 조회들: 하나라도 느리거나 실패해도 홈 화면은 뜨도록 각각 timeout + 빈 값 처리.
  const [plannerPhotoUrl, studyPhotoUrl, noticesRes, recentAwardsRes, doneRes, claimsRes, oldGiftsRes, allAwardsRes, goldClaimsRes, snapRes, oldAllRes] =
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
          .select("id, record_date, study_minutes")
          .eq("student_id", user.id)
          .eq("status", "approved")
          .order("record_date"),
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
      // 도장판·도감용: 받은 선물 도장 전체(id 로 도장 디자인이 정해져요).
      withTimeout(
        supabase
          .from("stamp_awards")
          .select("id, awarded_at")
          .eq("student_id", user.id)
          .order("awarded_at"),
        HOME_QUERY_TIMEOUT_MS,
        { data: null },
      ),
      withTimeout(
        supabase.from("golden_bonus_claims").select("record_id").eq("student_id", user.id),
        HOME_QUERY_TIMEOUT_MS,
        { data: null, error: null },
      ),
      // 지난 도장판(12/1까지, 20칸 판) 보관용
      withTimeout(
        supabase
          .from("season1_snapshot")
          .select("round, stamp_count, stamp_goal")
          .eq("student_id", user.id)
          .maybeSingle(),
        HOME_QUERY_TIMEOUT_MS,
        { data: null, error: null },
      ),
      withTimeout(
        supabase
          .from("season1_rewards")
          .select("round, needed, rounded_up, claimed_at")
          .eq("student_id", user.id),
        HOME_QUERY_TIMEOUT_MS,
        { data: null, error: null },
      ),
    ]);

  // RPC/조회 결과가 실패·타임아웃하면 data 가 null 이거나 예상 밖의 형태일 수
  // 있으므로, 클라이언트 컴포넌트에 넘기기 전에 항상 배열로 정규화합니다.
  const notices = Array.isArray(noticesRes?.data) ? noticesRes.data : [];
  const recentAwards = Array.isArray(recentAwardsRes?.data) ? recentAwardsRes.data : [];
  const doneRecords = Array.isArray(doneRes?.data) ? doneRes.data : [];
  const streak = studyStreak(doneRecords.map((r) => r.record_date), date);
  const lastDone = doneRecords.at(-1)?.record_date ?? null;
  const daysAway = lastDone
    ? Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${lastDone}T00:00:00Z`)) / 86_400_000)
    : null;
  const streakText = streakMessage({
    name: profile.name,
    streak,
    doneToday: lastDone === date,
    daysAway,
    seed: `${date}:${user.id}`,
  });

  // 황금 도장 보너스 중 아직 안 받아 간 것(수령 기록을 못 읽으면 띄우지 않음).
  const goldClaimed =
    Array.isArray(goldClaimsRes?.data) && !goldClaimsRes.error
      ? new Set(goldClaimsRes.data.map((g) => g.record_id))
      : null;
  const goldGifts = goldClaimed
    ? doneRecords
        .filter((r) => isGoldenBonus(r) && !goldClaimed.has(r.id))
        .map((r) => ({ id: r.id, label: studyDateLabel(r.record_date) }))
    : [];

  // 지금까지 받은 모든 도장(시간 순). 도장판에는 마지막 stamp_count 개가 들어갑니다.
  const allAwards = Array.isArray(allAwardsRes?.data) ? allAwardsRes.data : [];
  // 12/2 전에 받은 도장은 예전 '참 잘했어요' 도장(도감 제외), 그 뒤부터 랜덤·도전 도장.
  const randomFromMs = new Date(`${RANDOM_STAMPS_FROM}T00:00:00+09:00`).getTime();
  const doneDates: string[] = [];
  const stamps = [
    ...doneRecords.map((r) => {
      doneDates.push(r.record_date);
      const design =
        r.record_date >= RANDOM_STAMPS_FROM
          ? stampDesignFor(r.id, { streak: studyStreak(doneDates, r.record_date), minutes: r.study_minutes })
          : CLASSIC_DESIGN;
      return { recordId: r.id, designId: design.id, at: `${r.record_date}T23:59:59+09:00` };
    }),
    ...allAwards.map((a) => ({
      recordId: null,
      designId:
        new Date(a.awarded_at).getTime() >= randomFromMs ? stampDesignFor(a.id).id : CLASSIC_DESIGN.id,
      at: a.awarded_at,
    })),
  ].sort((x, y) => new Date(x.at).getTime() - new Date(y.at).getTime());
  const stampDesignIds = stamps.map((x) => x.designId);
  const todayDesignId = record ? stamps.find((x) => x.recordId === record.id)?.designId : undefined;
  // 지난 도장판: 1회차 ~ 마지막 회차(마지막 판은 12/1 당시 모은 만큼).
  const snap = snapRes?.error ? null : (snapRes?.data ?? null);
  const oldAll = Array.isArray(oldAllRes?.data) && !oldAllRes.error ? oldAllRes.data : [];
  const pastBoards = snap
    ? Array.from({ length: snap.round }, (_, i) => {
        const round = i + 1;
        return {
          round,
          goal: snap.stamp_goal,
          count: round < snap.round ? snap.stamp_goal : snap.stamp_count,
          gifts: oldAll
            .filter((g) => g.round === round)
            .map((g) => ({ needed: g.needed, roundedUp: g.rounded_up, claimed: Boolean(g.claimed_at) })),
        };
      }).filter((b) => b.count > 0)
    : [];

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
      streakText={streakText}
      mood={songiMood(lastDone === date, streak, daysAway)}
      pendingGifts={pendingGifts}
      oldGifts={Array.isArray(oldGiftsRes?.data) ? oldGiftsRes.data : []}
      stampDesignIds={stampDesignIds}
      todayDesignId={todayDesignId}
      goldGifts={goldGifts}
      pastBoards={pastBoards}
    />
  );
}
