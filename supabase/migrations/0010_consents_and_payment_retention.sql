-- 월하사주: 약관·개인정보 동의 기록, 결제 기록 보관
--
--   - consents: 이용약관과 개인정보 수집·이용에 동의한 시각과 그때의 문서 버전. 서버만 쓰고 본인만 읽는다.
--   - payments: 계정을 지워도 결제 기록은 남긴다(전자상거래법의 거래 기록 보관). 누구의 것인지는 지운다.

create table if not exists public.consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  version text not null,
  agreed_at timestamptz not null default now()
);
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;
alter table public.consents enable row level security;
drop policy if exists "consents: 본인만 읽기" on public.consents;
create policy "consents: 본인만 읽기" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));

alter table public.payments alter column user_id drop not null;
alter table public.payments drop constraint if exists payments_user_id_fkey;
alter table public.payments add constraint payments_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
