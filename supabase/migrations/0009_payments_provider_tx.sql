-- 월하사주: 결제 대행사의 거래 번호는 대행사 안에서 하나뿐이다
-- PayApp의 결제요청번호(mul_no)가 두 결제 기록에 붙는 일이 없게 한다.

create unique index if not exists payments_provider_tx_idx
  on public.payments (provider, provider_tx_id)
  where provider_tx_id is not null;
