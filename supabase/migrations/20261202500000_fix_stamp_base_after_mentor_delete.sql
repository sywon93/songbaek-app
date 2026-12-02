-- =========================================================
-- 멘토 계정을 지울 때 멘토가 준 선물 도장(stamp_awards) 10개가 함께 지워졌어요.
-- 지금 학생 화면의 도장 수(stamp_count)는 그대로지만,
-- '재계산'을 누르면 줄어들 수 있어서 기준값(stamp_base)을 지금 도장 수에 맞춥니다.
-- 학생 도장 수는 바뀌지 않아요. 재실행 안전.
-- =========================================================

-- 앞으로 선물 도장은 준 사람이 지워져도 남도록.
alter table public.stamp_awards alter column mentor_id drop not null;
alter table public.stamp_awards drop constraint if exists stamp_awards_mentor_id_fkey;
alter table public.stamp_awards
  add constraint stamp_awards_mentor_id_fkey
  foreign key (mentor_id) references public.profiles (id) on delete set null;

do $$
begin
  perform set_config('app.bypass_profile_protection', 'true', true);

  update public.profiles p
  set stamp_base = t.total - (p.round - 1) * p.stamp_goal - p.stamp_count
  from (
    select pr.id,
           (select count(*) from public.study_records sr
              where sr.student_id = pr.id and sr.status = 'approved')
           + (select count(*) from public.stamp_awards sa
              where sa.student_id = pr.id) as total
    from public.profiles pr
    where pr.role = 'student'
  ) t
  where p.id = t.id
    and p.stamp_base <> t.total - (p.round - 1) * p.stamp_goal - p.stamp_count;
end;
$$;
