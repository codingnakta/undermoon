-- 월하사주: 사용자, 사주, 리포트, 결제 테이블과 행 단위 접근 제한
--
-- 실행 방법: Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run.
-- 여러 번 실행해도 안전하다 (이미 있으면 건너뛰거나 다시 만든다).
--
-- 접근 원칙
--   1. 모든 테이블에 행 단위 접근 제한(RLS)을 건다.
--   2. 로그인하지 않은 요청(anon 역할)은 어떤 테이블도 읽거나 쓰지 못한다.
--   3. 로그인한 사용자(익명 계정 포함)는 자기 행만 읽는다.
--   4. 생년월일시(birth_info)는 본인만 읽는다. 한 번 넣으면 고치거나 지울 수 없다.
--   5. 사주 계산 결과, 리포트, 결제는 서버(비밀 키)만 쓴다. 사용자는 읽기만 한다.
--   6. 유료 챕터는 결제가 끝난 사용자만 읽는다.

-- ---------------------------------------------------------------------------
-- 테이블
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 10),
  created_at timestamptz not null default now()
);

-- 개인정보. 본인만 읽는다.
create table if not exists public.birth_info (
  user_id uuid primary key references auth.users (id) on delete cascade,
  calendar text not null check (calendar in ('solar', 'lunar')),
  year int not null check (year between 1900 and 2050),
  month int not null check (month between 1 and 12),
  day int not null check (day between 1 and 31),
  is_leap_month boolean not null default false,
  hour int check (hour between 0 and 23),
  minute int check (minute between 0 and 59),
  gender text not null check (gender in ('male', 'female')),
  created_at timestamptz not null default now()
);

-- 계산된 사주. day_master는 나중에 친구에게 보이는 값이다.
create table if not exists public.saju_charts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  chart jsonb not null,
  day_master text not null,
  engine_version text not null,
  created_at timestamptz not null default now()
);

-- 리포트 한 건. 한 계정에 하나.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  status text not null default 'preview' check (status in ('preview', 'generating', 'complete')),
  questions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.report_chapters (
  report_id uuid not null references public.reports (id) on delete cascade,
  chapter_no int not null check (chapter_no between 0 and 9),
  content jsonb not null,
  is_free boolean not null,
  model text,
  created_at timestamptz not null default now(),
  primary key (report_id, chapter_no)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount int not null check (amount >= 0),
  status text not null check (status in ('pending', 'paid', 'failed', 'refunded')),
  provider text not null,
  provider_tx_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id);

-- ---------------------------------------------------------------------------
-- 권한: 기본 권한을 모두 걷어 내고 필요한 것만 다시 준다
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.birth_info, public.saju_charts,
  public.reports, public.report_chapters, public.payments
  from anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.birth_info to authenticated;
grant select on public.saju_charts, public.reports, public.report_chapters, public.payments to authenticated;

alter table public.profiles enable row level security;
alter table public.birth_info enable row level security;
alter table public.saju_charts enable row level security;
alter table public.reports enable row level security;
alter table public.report_chapters enable row level security;
alter table public.payments enable row level security;

-- ---------------------------------------------------------------------------
-- 결제 여부 확인 함수
-- 정책 안에서 payments를 읽기 위한 것. 자기 자신의 결제 여부만 알려 준다.
-- ---------------------------------------------------------------------------

create or replace function public.has_paid()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.payments p
    where p.user_id = (select auth.uid()) and p.status = 'paid'
  );
$$;

revoke all on function public.has_paid() from public, anon;
grant execute on function public.has_paid() to authenticated;

-- ---------------------------------------------------------------------------
-- 정책
-- ---------------------------------------------------------------------------

drop policy if exists "profiles: 본인만 읽기" on public.profiles;
create policy "profiles: 본인만 읽기" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles: 본인만 만들기" on public.profiles;
create policy "profiles: 본인만 만들기" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "profiles: 본인만 고치기" on public.profiles;
create policy "profiles: 본인만 고치기" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "birth_info: 본인만 읽기" on public.birth_info;
create policy "birth_info: 본인만 읽기" on public.birth_info
  for select to authenticated using (user_id = (select auth.uid()));

-- 한 번만 넣을 수 있다 (기본 키가 user_id). 고치기·지우기 정책은 두지 않는다.
drop policy if exists "birth_info: 본인만 넣기" on public.birth_info;
create policy "birth_info: 본인만 넣기" on public.birth_info
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "saju_charts: 본인만 읽기" on public.saju_charts;
create policy "saju_charts: 본인만 읽기" on public.saju_charts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "reports: 본인만 읽기" on public.reports;
create policy "reports: 본인만 읽기" on public.reports
  for select to authenticated using (user_id = (select auth.uid()));

-- 무료 챕터는 본인이면 읽고, 유료 챕터는 결제까지 끝나야 읽는다.
drop policy if exists "report_chapters: 본인 것만, 유료는 결제 뒤" on public.report_chapters;
create policy "report_chapters: 본인 것만, 유료는 결제 뒤" on public.report_chapters
  for select to authenticated using (
    exists (
      select 1 from public.reports r
      where r.id = report_chapters.report_id and r.user_id = (select auth.uid())
    )
    and (is_free or (select public.has_paid()))
  );

drop policy if exists "payments: 본인만 읽기" on public.payments;
create policy "payments: 본인만 읽기" on public.payments
  for select to authenticated using (user_id = (select auth.uid()));
