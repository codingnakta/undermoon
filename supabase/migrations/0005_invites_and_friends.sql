-- 월하사주: 초대 링크, 궁합 맛보기, 친구 관계
--
-- 접근 원칙
--   - 초대 링크는 만든 사람만 읽는다. 링크를 받은 사람에게는 서버가 보낸 사람의 별명과 일간만 보여 준다.
--   - 궁합 맛보기 기록은 맛보기를 본 사람(손님)만 읽는다. 보낸 사람은 읽지 못한다.
--     (연결이 성립하기 전에는 받은 사람의 일간이 보낸 사람에게 보이지 않아야 한다)
--   - 친구 관계는 두 당사자만 읽는다. 상대의 별명과 일간은 서버가 관계를 확인한 뒤 내려 준다.
--     상대의 생년월일시와 사주 원본은 어떤 경우에도 내려 주지 않는다.
--   - 세 테이블 모두 서버(비밀 키)만 쓴다.

create table if not exists public.invites (
  token text primary key check (char_length(token) between 16 and 64),
  sender_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists invites_sender_id_idx on public.invites (sender_id);

create table if not exists public.invite_previews (
  id uuid primary key default gen_random_uuid(),
  invite_token text not null references public.invites (token) on delete cascade,
  guest_id uuid not null references auth.users (id) on delete cascade,
  relation text not null check (relation in ('lover', 'friend', 'family')),
  -- 손님이 맛보기를 위해 넣은 생년월일. 이미 자기 사주가 있는 사람이면 비워 둔다
  birth_calendar text check (birth_calendar in ('solar', 'lunar')),
  birth_year int check (birth_year between 1900 and 2050),
  birth_month int check (birth_month between 1 and 12),
  birth_day int check (birth_day between 1 and 31),
  birth_is_leap_month boolean,
  guest_day_master text not null,
  score int not null check (score between 0 and 100),
  strands int not null check (strands between 1 and 5),
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (invite_token, guest_id)
);
create index if not exists invite_previews_guest_id_idx on public.invite_previews (guest_id);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  -- 초대를 보낸 사람
  requester_id uuid not null references auth.users (id) on delete cascade,
  -- 초대를 받고 "붉은 실 잇기"를 누른 사람
  addressee_id uuid not null references auth.users (id) on delete cascade,
  relation text not null check (relation in ('lover', 'friend', 'family')),
  status text not null default 'accepted' check (status in ('pending', 'accepted', 'declined')),
  score int not null check (score between 0 and 100),
  strands int not null check (strands between 1 and 5),
  result jsonb not null,
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
-- 같은 두 사람 사이에는 방향과 상관없이 관계가 하나만 있다
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_id_idx on public.friendships (addressee_id);

revoke all on public.invites, public.invite_previews, public.friendships from anon, authenticated;
grant select on public.invites, public.invite_previews, public.friendships to authenticated;

alter table public.invites enable row level security;
alter table public.invite_previews enable row level security;
alter table public.friendships enable row level security;

drop policy if exists "invites: 만든 사람만 읽기" on public.invites;
create policy "invites: 만든 사람만 읽기" on public.invites
  for select to authenticated using (sender_id = (select auth.uid()));

drop policy if exists "invite_previews: 맛보기를 본 사람만 읽기" on public.invite_previews;
create policy "invite_previews: 맛보기를 본 사람만 읽기" on public.invite_previews
  for select to authenticated using (guest_id = (select auth.uid()));

drop policy if exists "friendships: 두 당사자만 읽기" on public.friendships;
create policy "friendships: 두 당사자만 읽기" on public.friendships
  for select to authenticated using (
    requester_id = (select auth.uid()) or addressee_id = (select auth.uid())
  );
