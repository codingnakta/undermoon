-- 월하사주: 결제 여부 확인 함수를 호출한 사용자의 권한으로 실행하게 바꾼다
--
-- payments에는 "본인만 읽기" 정책이 있어서, 이 함수가 호출자 권한으로 돌아도
-- 자기 결제 기록만 보인다. 접근 제한을 건너뛰는 권한(SECURITY DEFINER)이 필요 없다.

create or replace function public.has_paid()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.payments p
    where p.user_id = (select auth.uid()) and p.status = 'paid'
  );
$$;

revoke all on function public.has_paid() from public, anon;
grant execute on function public.has_paid() to authenticated;
