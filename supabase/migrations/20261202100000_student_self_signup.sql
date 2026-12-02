-- =========================================================
-- 학생 직접 가입 신청 + 선생님 승인
--
-- 앱의 가입 신청(서버 액션, 서비스 키)은 계정을 "정지(ban)" 상태로 만들고
-- app_metadata.self_signup = true 를 붙입니다. 이 트리거가 그 표시를 보고
-- profiles.is_approved = false 로 만들고, 선생님이 승인하면 정지를 풀고
-- is_approved = true 가 됩니다. 정지된 계정은 로그인 자체가 안 되므로
-- 승인 전에는 아무 데이터도 만들 수 없습니다.
--
-- 보안 보강: 역할(role)을 이제 user_metadata 가 아니라 app_metadata 에서만
-- 읽습니다. user_metadata 는 가입하는 사람이 마음대로 넣을 수 있어서, 공개
-- 가입이 켜져 있으면 누구나 role=admin 으로 가입할 수 있었습니다.
-- app_metadata 는 서비스 키로만 쓸 수 있습니다. (없으면 student)
--
-- 순서: 이 SQL 실행 → 배포. 재실행 안전.
-- =========================================================

alter table public.profiles add column if not exists is_approved boolean not null default true;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

comment on column public.profiles.is_approved is
  '학생 직접 가입 신청은 false 로 시작, 선생님이 승인하면 true';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, name, username, is_approved)
  values (
    new.id,
    coalesce((new.raw_app_meta_data ->> 'role')::public.user_role, 'student'),
    coalesce(new.raw_user_meta_data ->> 'name', new.email, '이름없음'),
    nullif(new.raw_user_meta_data ->> 'username', ''),
    not coalesce((new.raw_app_meta_data ->> 'self_signup')::boolean, false)
  );
  return new;
end;
$$;

-- 학생이 스스로 승인 상태를 바꾸지 못하게 보호 항목에 추가
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin()
     and coalesce(current_setting('app.bypass_profile_protection', true), 'false') <> 'true' then
    new.role = old.role;
    new.stamp_count = old.stamp_count;
    new.stamp_goal = old.stamp_goal;
    new.stamp_base = old.stamp_base;
    new.round = old.round;
    new.is_approved = old.is_approved;
  end if;
  return new;
end;
$$;
