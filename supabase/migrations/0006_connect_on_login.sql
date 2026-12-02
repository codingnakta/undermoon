-- 월하사주: 초대받은 사람이 자기 사주를 펼치지 않고도 로그인만으로 이어질 수 있게 한다
--
--   - invite_previews.guest_nickname: 초대 화면에서 적은 별명. 본인(손님)만 읽는다.
--     이을 때 서버가 이것으로 프로필을 만들어 주고, 나중에 사주를 펼칠 때 다시 묻지 않는다.
--   - friendships.addressee_day_master: 이은 시점에 받은 사람의 사주가 아직 없을 때,
--     맛보기에 넣은 생년월일로 낸 일간을 적어 둔다. 사주를 펼치면 그 사주의 일간으로 바뀐다.
--     친구 관계는 두 당사자만 읽으므로, 이 값은 이어진 상대에게만 보인다.

alter table public.invite_previews
  add column if not exists guest_nickname text
  check (guest_nickname is null or char_length(guest_nickname) between 1 and 10);

alter table public.friendships
  add column if not exists addressee_day_master text;
