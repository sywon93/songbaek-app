-- =========================================================
-- 지난 시즌 정산: "오늘(2026-12-02)까지는 7·15·20개 규칙"
--
-- 20261202000000 은 모아 둔 도장을 7칸 판(3·5·7)으로 바꿔 계산해서
-- 선물이 151개나 생겼습니다. 선생님 결정에 따라 다시 정리합니다.
--
--  1. season1_rewards: 지난 시즌(20칸, 7·15·20개) 선물 목록
--     - 끝낸 회차(1 ~ round-1)는 3단계 모두
--     - 진행 중이던 회차는 도장이 기준보다 2개 이내로 모자라도 올림
--       (5·6→7개, 13·14→15개, 18·19→20개). rounded_up 으로 표시
--     - 앱에서 이미 "받아 감" 체크한 81건은 claimed_at 을 채워 둠
--     - 선생님이 관리자 "선물 수령 체크"에서 체크/해제, 학생은 자기 것 읽기
--  2. 새 7칸 도장판은 "선물에 쓰이고 남은 도장"부터 시작
--     - 마지막으로 받은 기준을 빼고 남은 만큼 (10개 → 7개 선물 + 3개)
--     - 올림을 받은 단계는 남는 도장 0 (13개 → 15개 선물 + 0개)
--     - 7개 미만인데 올림도 못 받으면 전부 이어감 (4개 → 4개)
--     - 전환(오늘 09:30) 뒤에 새로 받은 도장도 더해 줌
--     - 모두 1회차부터, reward_claims(새 시즌 수령 기록)는 비움
--  3. snapshot(season1_snapshot)은 오늘 승인된 밀린 제출 48건이
--     이미 들어간 상태이므로 그대로 "오늘까지" 도장으로 씁니다.
--
-- season1_rewards 에 행이 이미 있으면 2번(도장판 재설정)을 건너뜁니다.
-- 순서: 이 SQL 실행 → 앱 배포.
-- =========================================================

create table if not exists public.season1_rewards (
  student_id uuid not null references public.profiles (id) on delete cascade,
  round int not null,
  stage smallint not null check (stage between 1 and 3),
  needed int not null,               -- 7 / 15 / 20
  rounded_up boolean not null default false,
  claimed_at timestamptz,
  claimed_by uuid references public.profiles (id) on delete set null,
  primary key (student_id, round, stage)
);

comment on table public.season1_rewards is
  '지난 시즌(20칸, 7·15·20개) 선물 목록과 수령 체크. 2026-12-02 정산.';

alter table public.season1_rewards enable row level security;

drop policy if exists "season1_rewards_select_admin_or_own" on public.season1_rewards;
create policy "season1_rewards_select_admin_or_own"
  on public.season1_rewards for select
  to authenticated
  using (public.is_admin() or student_id = auth.uid());

drop policy if exists "season1_rewards_update_admin" on public.season1_rewards;
create policy "season1_rewards_update_admin"
  on public.season1_rewards for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

do $$
begin
  if exists (select 1 from public.season1_rewards) then
    raise notice '이미 정산됨 — 건너뜀';
    return;
  end if;

  -- 1-a. 끝낸 회차: 7·15·20 모두
  insert into public.season1_rewards (student_id, round, stage, needed, rounded_up)
  select s.student_id, r.round, t.stage, t.needed, false
  from public.season1_snapshot s
  cross join lateral generate_series(1, s.round - 1) as r(round)
  cross join (values (1, 7), (2, 15), (3, 20)) as t(stage, needed);

  -- 1-b. 진행 중이던 회차: 2개 이내 올림
  insert into public.season1_rewards (student_id, round, stage, needed, rounded_up)
  select s.student_id, s.round, t.stage, t.needed, s.stamp_count < t.needed
  from public.season1_snapshot s
  cross join (values (1, 7), (2, 15), (3, 20)) as t(stage, needed)
  where s.stamp_count >= t.needed - 2;

  -- 1-c. 앱에서 이미 체크해 둔 수령 기록 옮기기
  update public.season1_rewards sr
  set claimed_at = c.claimed_at,
      claimed_by = c.claimed_by
  from public.reward_claims_season1 c
  where c.student_id = sr.student_id
    and c.round = sr.round
    and c.stage = sr.stage;

  -- 2. 새 도장판: 남은 도장 + 전환 뒤 새 도장
  perform set_config('app.bypass_profile_protection', 'true', true);

  with x as (
    select s.student_id,
           s.stamp_count as c,
           (select max(v.needed) from (values (7), (15), (20)) as v(needed)
             where s.stamp_count >= v.needed - 2) as hit
    from public.season1_snapshot s
  ),
  y as (
    select x.student_id, x.c,
           case when x.hit is null then x.c else greatest(x.c - x.hit, 0) end as left_over
    from x
  ),
  tot as (
    select p.id,
           (select count(*) from public.study_records sr
              where sr.student_id = p.id and sr.status = 'approved')
           + (select count(*) from public.stamp_awards sa
              where sa.student_id = p.id) as total
    from public.profiles p
  ),
  z as (
    select y.student_id,
           y.left_over + greatest(tot.total - p.stamp_base - y.c, 0) as new_count,
           tot.total
    from y
    join tot on tot.id = y.student_id
    join public.profiles p on p.id = y.student_id
  )
  update public.profiles p
  set round = 1,
      stamp_goal = 7,
      stamp_count = z.new_count,
      stamp_base = z.total - z.new_count   -- 재계산해도 같은 값
  from z
  where p.id = z.student_id;

  delete from public.reward_claims;
end;
$$;
