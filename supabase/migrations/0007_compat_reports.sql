-- 월하사주: 궁합 풀이 (7단계)
--
-- 접근 원칙
--   - 궁합 풀이는 두 사람이 모두 자기 풀이를 결제했고 친구로 이어져 있을 때만 열린다.
--     "상대가 결제했는가"는 사용자가 직접 확인할 수 없는 값이라(결제 기록은 본인만 읽는다),
--     이 테이블은 브라우저에서 읽지 못하게 하고 서버가 조건을 확인한 뒤에만 내려 준다.
--   - 그래서 권한을 아예 주지 않는다. 접근 정책도 두지 않는다(행 단위 제한만 켜 둔다).
--   - 친구 관계가 지워지면 함께 지워진다.

create table if not exists public.compat_reports (
  friendship_id uuid primary key references public.friendships (id) on delete cascade,
  -- pending: 쓰는 중, done: 다 씀
  status text not null default 'pending' check (status in ('pending', 'done')),
  score int check (score between 0 and 100),
  -- 섹션 내용(두 기운의 만남, 관계별 풀이, 서로 조심할 것)과 화면에 그릴 값
  content jsonb,
  model text,
  engine_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

revoke all on public.compat_reports from anon, authenticated;
alter table public.compat_reports enable row level security;
