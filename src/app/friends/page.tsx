import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { dayMasterLabelOf, listFriends, listPendingInvites, type FriendItem, type PersonCard } from '@/lib/data/friends';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';
import { FriendsView } from './FriendsView';

export const metadata: Metadata = { title: `내 사람들 · ${APP_NAME}` };

export default async function FriendsPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect('/start');

  const [profile, chart, invite] = await Promise.all([
    supabase.from('profiles').select('nickname').eq('id', user.id).maybeSingle(),
    supabase.from('saju_charts').select('day_master').eq('user_id', user.id).maybeSingle(),
    supabase
      .from('invites')
      .select('token, expires_at')
      .eq('sender_id', user.id)
      .gt('expires_at', new Date().toISOString())
      .order('expires_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!profile.data || !chart.data) redirect('/start');
  // 실을 보내고 잇는 것은 구글 로그인을 한 뒤부터다
  if (user.is_anonymous) redirect('/report/preview');

  let friends: FriendItem[] = [];
  let pending: Array<{ token: string; sender: PersonCard }> = [];
  try {
    [friends, pending] = await Promise.all([listFriends(supabase, user.id), listPendingInvites(supabase, user.id)]);
  } catch (error) {
    // 상대의 별명과 일간은 서버 전용 키로 읽는다. 키가 없는 환경에서는 빈 목록으로 둔다
    if (!(error instanceof AdminNotConfiguredError)) throw error;
  }

  return (
    <FriendsView
      me={{ nickname: profile.data.nickname as string, dayMasterLabel: dayMasterLabelOf(chart.data.day_master as string) }}
      friends={friends}
      pending={pending}
      invite={invite.data ? { token: invite.data.token as string, expiresAt: invite.data.expires_at as string } : null}
    />
  );
}
