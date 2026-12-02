"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidStudentUsername, isValidUsername, usernameToEmail } from "@/lib/auth/username";

export interface AuthActionState {
  error?: string;
  success?: string;
}

// 학생 직접 가입 신청. 계정은 만들되 "정지" 상태로 두고, 선생님이 관리자
// 화면에서 승인해야 로그인할 수 있습니다(남의 학번으로 먼저 가입하는 것 방지).
// role 은 정하지 않습니다 → DB 트리거가 student 로, self_signup 표시를 보고
// is_approved=false 로 만듭니다.
export async function signUpStudent(
  _prevState: AuthActionState | null,
  formData: FormData,
): Promise<AuthActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const password2 = String(formData.get("password2") ?? "");

  if (name.length < 2 || name.length > 20) {
    return { error: "이름을 2~20자로 입력해주세요." };
  }
  if (!isValidStudentUsername(username)) {
    return { error: "학번은 4~5자리 숫자예요. (예: 10101)" };
  }
  if (password.length < 6) {
    return { error: "비밀번호는 6자 이상으로 정해주세요." };
  }
  if (password !== password2) {
    return { error: "비밀번호 확인이 달라요. 다시 입력해주세요." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true,
    user_metadata: { name, username },
    app_metadata: { self_signup: true },
    ban_duration: "876000h", // 승인 전까지 로그인 불가(약 100년, 승인 시 해제)
  });
  if (error) {
    if (error.code === "email_exists" || error.code === "user_already_exists") {
      return { error: "이미 가입(또는 신청)된 학번이에요. 본인이 아니라면 선생님께 말씀해 주세요." };
    }
    return { error: "가입 신청에 실패했어요. 잠시 후 다시 시도해주세요." };
  }

  return { success: `${name}님, 가입 신청 완료! 선생님이 승인하면 학번과 비밀번호로 로그인할 수 있어요.` };
}

export async function signInStudent(
  _prevState: AuthActionState | null,
  formData: FormData,
): Promise<AuthActionState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!isValidStudentUsername(username)) {
    return { error: "학번은 4~5자리 숫자예요. (예: 10101)" };
  }
  if (!password) {
    return { error: "비밀번호를 입력해주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });

  if (error) {
    // 가입 신청 후 아직 선생님 승인 전인 계정은 정지 상태라 user_banned 로 옵니다.
    if (error.code === "user_banned") {
      return { error: "가입 신청이 접수됐어요. 선생님이 승인하면 로그인할 수 있어요! ⏳" };
    }
    return { error: "학번 또는 비밀번호가 올바르지 않아요." };
  }

  redirect("/");
}

export async function signInMentor(
  _prevState: AuthActionState | null,
  formData: FormData,
): Promise<AuthActionState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!isValidUsername(username)) {
    return { error: "아이디는 영문 소문자/숫자/밑줄 3~20자로 입력해주세요." };
  }
  if (!password) {
    return { error: "비밀번호를 입력해주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });

  if (error) {
    return { error: "아이디 또는 비밀번호가 올바르지 않아요." };
  }

  redirect("/");
}

export async function signInAdmin(
  _prevState: AuthActionState | null,
  formData: FormData,
): Promise<AuthActionState> {
  const identifier = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!identifier || !password) {
    return { error: "아이디(또는 이메일)와 비밀번호를 입력해주세요." };
  }

  // 관리자는 아이디(예: admin2)만 입력해도 로그인할 수 있고, 예전처럼 실제
  // 이메일을 그대로 입력해도 동작하도록 둘 다 지원합니다.
  const email = identifier.includes("@") ? identifier : usernameToEmail(identifier.toLowerCase());

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    return { error: "아이디(또는 이메일) 또는 비밀번호가 올바르지 않아요." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "관리자 권한이 없는 계정이에요." };
  }

  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
