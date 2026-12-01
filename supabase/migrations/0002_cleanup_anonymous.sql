-- 월하사주: 가입하지 않은 익명 계정을 7일 뒤에 지운다
--
-- 실행 방법: 0001_core.sql을 실행한 뒤, SQL Editor에 이 파일을 붙여 넣고 Run.
-- pg_cron 확장을 쓴다. 실행이 실패하면 Database → Extensions에서 pg_cron을 켠 뒤 다시 실행한다.
--
-- 계정을 지우면 그 계정의 프로필, 생년월일시, 사주, 리포트가 함께 지워진다 (on delete cascade).
-- 구글 계정을 연결한 사용자는 is_anonymous가 false가 되므로 지워지지 않는다.
-- 보관 기간을 바꾸려면 아래의 '7 days'와 src/config/app.ts의 ANON_RETENTION_DAYS를 함께 고친다.

create extension if not exists pg_cron;

create or replace function public.delete_stale_anonymous_users()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from auth.users
  where is_anonymous is true
    and created_at < now() - interval '7 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.delete_stale_anonymous_users() from public, anon, authenticated;

-- 매일 새벽 4시 13분(한국 시각, UTC 19:13)에 실행
select cron.unschedule(jobid) from cron.job where jobname = 'delete-stale-anonymous-users';
select cron.schedule(
  'delete-stale-anonymous-users',
  '13 19 * * *',
  $$select public.delete_stale_anonymous_users();$$
);
