-- 새 시즌(7칸) 전환 미리보기 — 아무것도 바꾸지 않는 SELECT 입니다.
-- 20261202000000_auto_stamp_and_new_season.sql 실행 "전에" SQL Editor 에서 돌려 보세요.
--
-- 지금 회차 도장 = 현재 stamp_count + 밀린 제출(자동 승인될 것)
-- 새 회차/도장 = 7개씩 나눠서 계산, 받을 선물 = 끝낸 판마다 3개 + 지금 판에서 3·5개 도달분

with pending as (
  select student_id, count(*) as n
  from public.study_records
  where status = 'submitted' and encouragement_message is null
  group by student_id
),
s as (
  select p.name, p.username, p.round as old_round, p.stamp_count as old_count,
         coalesce(pd.n, 0) as pending_submits,
         p.stamp_count + coalesce(pd.n, 0) as carry
  from public.profiles p
  left join pending pd on pd.student_id = p.id
  where p.role = 'student'
)
select name, username, old_round, old_count, pending_submits, carry,
       1 + carry / 7 as new_round,
       carry % 7 as new_count,
       (carry / 7) * 3
         + case when carry % 7 >= 5 then 2 when carry % 7 >= 3 then 1 else 0 end
         as gifts_to_give
from s
order by gifts_to_give desc, username;

-- 위 결과의 선물 합계(학용품 몇 개 필요한지):
-- 위 쿼리를 감싸서 select sum(gifts_to_give) from (...) t; 로 보면 됩니다.

-- 지난 시즌(7·15·20개) 선물 중 아직 안 받아 간 학생 — 전환 뒤엔 앱에 안 보이니 따로 챙기세요.
select p.name, p.username, p.round, p.stamp_count,
       st.stage, st.cnt as needed,
       r.round as for_round
from public.profiles p
cross join (values (1, 7), (2, 15), (3, 20)) as st(stage, cnt)
cross join lateral generate_series(1, p.round) as r(round)
where p.role = 'student'
  and st.cnt <= p.stamp_goal
  and (r.round < p.round or p.stamp_count >= st.cnt)
  and not exists (
    select 1 from public.reward_claims c
    where c.student_id = p.id and c.round = r.round and c.stage = st.stage
  )
order by p.username, r.round, st.stage;
