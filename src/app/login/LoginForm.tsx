"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { GraduationCap, KeyRound, UserPlus } from "lucide-react";
import { signInStudent, signUpStudent } from "@/lib/actions/auth";
import { Songi } from "@/components/student/Songi";
import { InstallHint } from "@/components/InstallHint";

type Tab = "login" | "signup";

export function LoginForm() {
  const [tab, setTab] = useState<Tab>("login");
  const [studentState, studentAction, studentPending] = useActionState(
    signInStudent,
    null,
  );
  const [signupState, signupAction, signupPending] = useActionState(
    signUpStudent,
    null,
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div className="mb-6 text-center">
        <Songi mood="happy" size={84} className="mx-auto" />
        <h1 className="mt-2 text-xl font-bold text-purple-700">
          송백실 도장판
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          공부를 인증하면 바로 도장! 3·5·7개마다 선물을 받아요 🎁
        </p>
      </div>

      <div className="mb-4">
        <InstallHint />
      </div>

      <div className="rounded-2xl border-2 border-white/70 bg-white/85 p-4 shadow-md backdrop-blur">
        <div className="mb-4 flex gap-1.5 rounded-full bg-rose-50 p-1">
          <TabButton active={tab === "login"} onClick={() => setTab("login")}>
            <GraduationCap size={16} /> 로그인
          </TabButton>
          <TabButton active={tab === "signup"} onClick={() => setTab("signup")}>
            <UserPlus size={16} /> 가입 신청
          </TabButton>
        </div>

        {tab === "login" ? (
          <form key="login" action={studentAction} className="space-y-3">
            <Field
              label="학번"
              name="username"
              placeholder="예: 10101 (4~5자리)"
              inputMode="numeric"
              maxLength={5}
            />
            <Field label="비밀번호" name="password" type="password" />
            {studentState?.error && <ErrorText message={studentState.error} />}
            <SubmitButton pending={studentPending} label="학생 로그인" />
          </form>
        ) : signupState?.success ? (
          <div className="space-y-3 text-center">
            <p className="text-3xl">📮</p>
            <p className="rounded-xl bg-green-50 p-3 text-sm font-medium text-green-700">
              {signupState.success}
            </p>
            <button
              type="button"
              onClick={() => setTab("login")}
              className="min-h-12 w-full rounded-full border border-rose-200 bg-white py-3 text-sm font-bold text-rose-500"
            >
              로그인 화면으로
            </button>
          </div>
        ) : (
          <form key="signup" action={signupAction} className="space-y-3">
            <Field label="이름" name="name" placeholder="예: 홍길동" autoComplete="name" maxLength={20} />
            <Field
              label="학번"
              name="username"
              placeholder="예: 10101 (4~5자리)"
              inputMode="numeric"
              maxLength={5}
            />
            <Field label="비밀번호 (6자 이상)" name="password" type="password" autoComplete="new-password" />
            <Field label="비밀번호 확인" name="password2" type="password" autoComplete="new-password" />
            {signupState?.error && <ErrorText message={signupState.error} />}
            <SubmitButton pending={signupPending} label="가입 신청하기" />
            <p className="text-center text-[11px] text-gray-400">
              선생님이 확인하고 승인하면 바로 쓸 수 있어요.
            </p>
          </form>
        )}
      </div>

      <Link
        href="/login/admin"
        className="mt-4 flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white/70 py-3 text-sm font-semibold text-gray-500 hover:bg-white"
      >
        <KeyRound size={14} /> 선생님(관리자) 접속하기
      </Link>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-bold transition ${
        active ? "bg-gradient-to-r from-rose-400 to-orange-300 text-white shadow-md" : "text-gray-500"
      }`}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
  inputMode,
  maxLength,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  inputMode?: "numeric";
  maxLength?: number;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-500">
        {label}
      </label>
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        required
        autoComplete={autoComplete ?? (type === "password" ? "current-password" : "username")}
        className="min-h-12 w-full rounded-xl border border-gray-300 px-3 py-3 text-base focus:border-rose-500 focus:outline-none"
      />
    </div>
  );
}

function ErrorText({ message }: { message: string }) {
  return (
    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
      {message}
    </p>
  );
}

function SubmitButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-12 w-full rounded-full bg-gradient-to-r from-rose-400 to-orange-300 py-3 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
    >
      {pending ? "로그인 중..." : label}
    </button>
  );
}
