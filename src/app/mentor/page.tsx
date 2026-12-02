import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/isConfigured";
import { RealTopBar } from "@/components/RealTopBar";

// 멘토링은 끝났어요. 예전 멘토 계정으로 로그인하면 안내만 보여줍니다.
export default async function MentorPage() {
  if (!isSupabaseConfigured) redirect("/");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role")
    .eq("id", user.id)
    .single();
  if (!profile) redirect("/login");
  if (profile.role !== "mentor") redirect(`/${profile.role}`);

  return (
    <div>
      <RealTopBar name={profile.name} roleLabel="멘토" />
      <main className="mx-auto max-w-md px-4 pt-10 text-center">
        <div className="rounded-2xl border-2 border-white/70 bg-white/85 p-6 shadow-md backdrop-blur">
          <p className="text-4xl">💐</p>
          <h1 className="mt-3 text-lg font-bold text-purple-700">송백실 멘토링이 끝났어요</h1>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">
            그동안 후배들의 공부를 응원해 줘서 정말 고마워요.
            <br />
            이제 학생들은 공부를 인증하면 도장을 바로 받아요.
          </p>
        </div>
      </main>
    </div>
  );
}
