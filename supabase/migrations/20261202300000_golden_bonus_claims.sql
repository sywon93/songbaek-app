-- =========================================================
-- 황금 도장 보너스 선물 수령 체크
--
-- 황금 도장(전설, 3%)은 앱이 학습 기록 id 로 정합니다(src/lib/stampDesigns.ts).
-- 12/2 학습일부터 황금 도장이 나온 인증 기록마다 선물 1개를 더 주고,
-- 받아 갔는지는 이 테이블에 기록 id 로 남깁니다.
-- 관리자만 체크/해제, 학생은 자기 것 읽기. 재실행 안전.
-- 순서: 이 SQL 실행 → 앱 배포.
-- =========================================================

create table if not exists public.golden_bonus_claims (
  record_id uuid primary key references public.study_records (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  claimed_by uuid default auth.uid() references public.profiles (id) on delete set null
);

comment on table public.golden_bonus_claims is '황금 도장 보너스 선물을 받아 간 기록(학습 기록 1건당 1개)';

alter table public.golden_bonus_claims enable row level security;

drop policy if exists "golden_bonus_select_admin_or_own" on public.golden_bonus_claims;
create policy "golden_bonus_select_admin_or_own"
  on public.golden_bonus_claims for select
  to authenticated
  using (public.is_admin() or student_id = auth.uid());

drop policy if exists "golden_bonus_insert_admin" on public.golden_bonus_claims;
create policy "golden_bonus_insert_admin"
  on public.golden_bonus_claims for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "golden_bonus_delete_admin" on public.golden_bonus_claims;
create policy "golden_bonus_delete_admin"
  on public.golden_bonus_claims for delete
  to authenticated
  using (public.is_admin());
