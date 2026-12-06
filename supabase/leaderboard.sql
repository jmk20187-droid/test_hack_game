-- =========================================================
-- CYBER: INFILTRATION 순위표 테이블
-- Supabase 대시보드 → SQL Editor 에 붙여 넣고 Run
-- =========================================================

create table if not exists public.scores (
  id          bigint generated always as identity primary key,
  name        text        not null check (char_length(trim(name)) between 1 and 12),
  score       integer     not null check (score between 0 and 20000),
  clear_time  real        not null check (clear_time >= 0 and clear_time < 36000), -- 초
  cleared     boolean     not null default false,                                 -- 탈출 성공 여부
  rank        text        not null default '-' check (rank in ('S', 'A', 'B', 'C', '-')),
  stage       smallint    not null check (stage between 1 and 6),                 -- 도달 단계
  detections  integer     not null default 0 check (detections between 0 and 1000),
  created_at  timestamptz not null default now()
);

create index if not exists scores_score_idx on public.scores (score desc, clear_time asc);

-- 행 단위 보안(RLS): 누구나 읽기와 추가만 가능, 수정·삭제는 불가
alter table public.scores enable row level security;

drop policy if exists "scores are readable by everyone" on public.scores;
create policy "scores are readable by everyone"
  on public.scores for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can submit a score" on public.scores;
create policy "anyone can submit a score"
  on public.scores for insert
  to anon, authenticated
  with check (true);

grant select, insert on public.scores to anon, authenticated;
