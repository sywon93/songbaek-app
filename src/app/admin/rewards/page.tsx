import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/isConfigured";
import { AdminRewardsView } from "@/components/admin/real/AdminRewardsView";
import { GOLDEN_BONUS_FROM, isGoldenBonus } from "@/lib/stampDesigns";

export default async function AdminRewardsPage() {
  if (!isSupabaseConfigured) redirect("/");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login/admin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!profile) redirect("/login/admin");
  if (profile.role !== "admin") redirect(`/${profile.role}`);

  const [studentsRes, claimsRes, oldRes, recentRecordsRes, goldClaimsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, username, round, stamp_count, stamp_goal")
      .eq("role", "student")
      .eq("is_approved", true)
      .order("username"),
    supabase.from("reward_claims").select("student_id, round, stage, claimed_at"),
    supabase
      .from("season1_rewards")
      .select("student_id, round, stage, needed, rounded_up, claimed_at")
      .order("round")
      .order("stage"),
    supabase
      .from("study_records")
      .select("id, student_id, record_date")
      .eq("status", "approved")
      .gte("record_date", GOLDEN_BONUS_FROM),
    supabase.from("golden_bonus_claims").select("record_id, claimed_at"),
  ]);
  // 황금 도장 보너스: 12/2 이후 인증 도장 중 황금 도장이 나온 기록.
  const goldens = (recentRecordsRes.data ?? []).filter(isGoldenBonus);

  return (
    <AdminRewardsView
      admin={profile}
      students={studentsRes.data ?? []}
      claims={claimsRes.data ?? []}
      oldRewards={oldRes.data ?? []}
      goldens={goldens}
      goldClaims={goldClaimsRes.data ?? []}
      loadError={claimsRes.error || oldRes.error || goldClaimsRes.error ? "선물 수령 기록을 불러오지 못했어요. 새로고침해 주세요." : null}
    />
  );
}
