-- 월하사주: 결제 대행사가 보낸 통보의 기록
--
-- 통보가 왔는지, 검증을 통과했는지, 어떻게 반영했는지를 남긴다. 결제가 반영되지 않을 때 원인을 찾는 데 쓴다.
-- 가맹점 정보(연동 KEY/VALUE, 해시)와 구매자 휴대폰 번호는 남기지 않는다.
-- 서버만 쓰고 읽는다 (권한과 접근 정책을 주지 않는다).

create table if not exists public.payment_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  provider text not null,
  -- 통보에 실려 온 주문 번호(var1). 우리 결제 기록의 id와 같아야 한다
  order_id text,
  -- 결제 대행사의 결제요청번호
  provider_tx_id text,
  pay_state text,
  price text,
  -- 가맹점 정보와 해시 검증을 통과했는지
  verified boolean not null,
  -- 어떻게 처리했는지 (예: "pending → paid", "금액이 주문과 다름")
  outcome text not null
);
create index if not exists payment_events_created_at_idx on public.payment_events (created_at desc);
revoke all on public.payment_events from anon, authenticated;
alter table public.payment_events enable row level security;
