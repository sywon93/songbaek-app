-- =========================================================
-- 학생이 자기 '지난 도장판'(12/1까지, 20칸 판)을 볼 수 있게
-- season1_snapshot 의 자기 줄만 읽기 허용. 데이터는 바꾸지 않아요. 재실행 안전.
-- =========================================================

drop policy if exists "season1_snapshot_select_own" on public.season1_snapshot;
create policy "season1_snapshot_select_own" on public.season1_snapshot
  for select to authenticated using (student_id = auth.uid());
