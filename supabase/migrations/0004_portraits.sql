-- 월하사주: 인연의 초상(연인, 벗)과 "끌리는 쪽" 입력
--
-- 초상은 리포트를 연 사람에게만, 사주에서 정한 유형으로 한 번씩 생성한다.
-- 그림 파일은 비공개 저장소(portraits)에 두고, 서버가 본인 확인 뒤 잠깐 유효한 주소를 내준다.

alter table public.reports
  add column if not exists preferred_gender text not null default 'any'
  check (preferred_gender in ('male', 'female', 'any'));

create table if not exists public.report_portraits (
  report_id uuid not null references public.reports (id) on delete cascade,
  kind text not null check (kind in ('lover', 'friend')),
  -- pending: 그리는 중 (같은 그림을 두 번 그리지 않기 위한 표시), ready: 저장 완료
  status text not null default 'pending' check (status in ('pending', 'ready')),
  storage_path text,
  spec jsonb not null,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (report_id, kind)
);

revoke all on public.report_portraits from anon, authenticated;
grant select on public.report_portraits to authenticated;
alter table public.report_portraits enable row level security;

drop policy if exists "report_portraits: 본인 것만, 결제 뒤" on public.report_portraits;
create policy "report_portraits: 본인 것만, 결제 뒤" on public.report_portraits
  for select to authenticated using (
    exists (
      select 1 from public.reports r
      where r.id = report_portraits.report_id and r.user_id = (select auth.uid())
    )
    and (select public.has_paid())
  );

-- 비공개 저장소. 접근 정책을 두지 않으므로 브라우저에서는 직접 읽거나 쓸 수 없다.
insert into storage.buckets (id, name, public)
values ('portraits', 'portraits', false)
on conflict (id) do nothing;
