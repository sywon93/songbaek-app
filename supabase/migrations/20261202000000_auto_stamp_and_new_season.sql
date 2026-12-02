-- =========================================================
-- 멘토 없는 송백실: 자동 도장 + 7칸 새 시즌 (2026-12)
--
--  1. 학생이 "학습 마감"을 제출하면 바로 '참 잘했어요!' 도장이 찍힙니다.
--     (멘토 승인 단계 없음. started → submitted 순간에만 자동 승인하므로,
--      관리자가 도장을 취소해 approved → submitted 로 되돌린 기록은
--      다시 자동 승인되지 않습니다.)
--  2. 지금까지 승인을 기다리던(밀린) 제출 기록을 모두 승인합니다.
--  3. 도장판을 7칸(선물 3·5·7개)으로 바꾸고 새 시즌을 시작합니다.
--     - 학생마다 "지금 회차에 모아 둔 도장"을 그대로 가져갑니다.
--       7개마다 한 판을 채운 것으로 쳐서 회차가 올라갑니다.
--       예) 12개 → 1회차 완료(선물 3개) + 2회차 5개(선물 2개)
--     - 지난 시즌 상태는 season1_snapshot, 지난 선물 수령 기록은
--       reward_claims_season1 에 보관하고 reward_claims 는 비웁니다.
--  4. 관리자 "재계산"이 새 시즌 기준으로 맞도록 profiles.stamp_base
--     (지난 시즌에 쓰고 끝난 도장 수)를 둡니다.
--
-- 실행 전 supabase/manual/preview_new_season.sql 로 결과를 미리 볼 수 있어요.
-- 순서: 이 SQL 을 Supabase SQL Editor 에서 실행 → 앱 배포.
-- 시즌 전환(3번)은 season1_snapshot 이 이미 있으면 건너뛰므로 다시
-- 실행해도 도장이 두 번 옮겨지지 않습니다.
-- =========================================================

-- ---------------------------------------------------------
-- 1. 자동 승인에는 승인한 사람이 없으므로 reviewed_by 필수 조건을 뺍니다.
-- ---------------------------------------------------------
alter table public.study_records drop constraint if exists reviewed_fields_present;
alter table public.study_records add constraint reviewed_fields_present
  check (status <> 'approved' or reviewed_at is not null);

-- ---------------------------------------------------------
-- 2. 자동 도장 트리거
--    학생의 마감 제출(started → submitted) 직후 같은 행을 approved 로
--    바꿉니다. 이 UPDATE 가 기존 award_stamp_on_approval 트리거를 다시
--    태워 도장 +1 이 됩니다. security definer(소유자 권한)라 학생 RLS 의
--    "approved 로는 못 바꿈" 조건에 걸리지 않습니다.
-- ---------------------------------------------------------
create or replace function public.auto_approve_on_submit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'submitted' and old.status = 'started' then
    update public.study_records
    set status = 'approved',
        reviewed_by = null,
        reviewed_at = now(),
        encouragement_message = coalesce(encouragement_message, '참 잘했어요! 💮')
    where id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists study_records_auto_approve on public.study_records;
create trigger study_records_auto_approve
  after update of status on public.study_records
  for each row execute function public.auto_approve_on_submit();

-- ---------------------------------------------------------
-- 3. stamp_base 컬럼 + 학생이 직접 못 바꾸게 보호
--    (round 도 이제 보호합니다. start_next_round 등은 우회 플래그를 씀)
-- ---------------------------------------------------------
alter table public.profiles add column if not exists stamp_base int not null default 0;
alter table public.profiles alter column stamp_goal set default 7;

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
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------
-- 4. 밀린 제출 기록 일괄 승인 (도장 +1 은 기존 트리거가 처리)
--    encouragement_message 가 있는 submitted 는 관리자가 취소한 기록이라 제외.
-- ---------------------------------------------------------
update public.study_records
set status = 'approved',
    reviewed_at = now(),
    encouragement_message = '참 잘했어요! 💮'
where status = 'submitted'
  and encouragement_message is null;

-- ---------------------------------------------------------
-- 5. 새 시즌(7칸) 전환 — 한 번만 실행
-- ---------------------------------------------------------
do $$
begin
  if to_regclass('public.season1_snapshot') is not null then
    raise notice '이미 새 시즌으로 전환됨 — 건너뜀';
    return;
  end if;

  create table public.season1_snapshot as
  select id as student_id, name, username, round, stamp_count, stamp_goal,
         now() as taken_at
  from public.profiles
  where role = 'student';

  create table public.reward_claims_season1 as
  select * from public.reward_claims;

  alter table public.season1_snapshot enable row level security;
  alter table public.reward_claims_season1 enable row level security;
  create policy "season1_snapshot_select_admin" on public.season1_snapshot
    for select to authenticated using (public.is_admin());
  create policy "reward_claims_season1_select_admin" on public.reward_claims_season1
    for select to authenticated using (public.is_admin());

  delete from public.reward_claims;

  perform set_config('app.bypass_profile_protection', 'true', true);

  -- 지금 회차에 모아 둔 도장(c)을 7칸 판으로 옮김: 회차 = 1 + c/7, 남은 도장 = c%7
  -- stamp_base = (전체 승인 기록 + 선물 도장) - c  → 재계산해도 같은 값이 나옴
  update public.profiles p
  set stamp_goal = 7,
      round = 1 + p.stamp_count / 7,
      stamp_count = p.stamp_count % 7,
      stamp_base = greatest(
        (select count(*) from public.study_records sr
           where sr.student_id = p.id and sr.status = 'approved')
        + (select count(*) from public.stamp_awards sa
           where sa.student_id = p.id)
        - p.stamp_count,
        0)
  where p.role = 'student';

  update public.profiles
  set stamp_goal = 7
  where role <> 'student';
end;
$$;

-- ---------------------------------------------------------
-- 6. 재계산 함수: 새 시즌 기준(stamp_base 제외)
-- ---------------------------------------------------------
create or replace function public.recompute_stamp_count_internal(p_student uuid)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.profiles;
begin
  perform set_config('app.bypass_profile_protection', 'true', true);

  update public.profiles p
  set stamp_count = greatest(
    (
      (select count(*) from public.study_records sr
         where sr.student_id = p.id and sr.status = 'approved')
      + (select count(*) from public.stamp_awards sa
         where sa.student_id = p.id)
    ) - p.stamp_base - (p.round - 1) * p.stamp_goal,
    0)
  where p.id = p_student
  returning * into result;

  return result;
end;
$$;

revoke execute on function public.recompute_stamp_count_internal(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------
-- 7. 멘토 기능 잠그기: 도장 선물은 관리자만
-- ---------------------------------------------------------
create or replace function public.mentor_award_free_stamp(
  p_student uuid,
  p_reason text
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_goal int;
  v_count int;
  v_reason text;
  result public.profiles;
begin
  v_reason := btrim(coalesce(p_reason, ''));
  if v_reason = '' then
    raise exception '도장을 선물하는 이유를 입력해주세요.';
  end if;

  if not public.is_admin() then
    raise exception '선생님만 도장을 선물할 수 있어요.';
  end if;

  if not exists (select 1 from public.profiles where id = p_student and role = 'student') then
    raise exception '학생에게만 도장을 선물할 수 있어요.';
  end if;

  perform set_config('app.bypass_profile_protection', 'true', true);

  select stamp_goal into v_goal
  from public.profiles
  where id = p_student
  for update;

  update public.profiles
  set stamp_count = stamp_count + 1
  where id = p_student
  returning stamp_count into v_count;

  insert into public.stamp_awards (student_id, mentor_id, reason)
  values (p_student, auth.uid(), v_reason);

  select * into result from public.profiles where id = p_student;
  return result;
end;
$$;

-- 멘토는 더 이상 기록을 승인하지 않습니다.
drop policy if exists "records_update_mentor_approve" on public.study_records;
