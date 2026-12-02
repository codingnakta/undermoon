-- 월하사주: 관계 유형을 네 가지로 나눈다 (연인·썸 / 친구 / 가족 / 동료)
-- 전에는 가족과 동료가 한 묶음('family')이었다. 이미 저장된 'family'는 가족으로 둔다.

alter table public.invite_previews drop constraint if exists invite_previews_relation_check;
alter table public.invite_previews add constraint invite_previews_relation_check
  check (relation in ('lover', 'friend', 'family', 'coworker'));

alter table public.friendships drop constraint if exists friendships_relation_check;
alter table public.friendships add constraint friendships_relation_check
  check (relation in ('lover', 'friend', 'family', 'coworker'));
