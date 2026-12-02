import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { createPreview, isConnected, loadInviteCard, loadPreview, type InviteCard } from '@/lib/data/friends';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';
import type { ResultState } from './ResultActions';
import { ResultView } from './ResultView';

export const metadata: Metadata = {
  title: `우리 사이의 붉은 실 · ${APP_NAME}`,
  robots: { index: false, follow: false },
};

export default async function InviteResultPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ login?: string }>;
}) {
  const { token } = await params;
  const { login } = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect(`/invite/${token}`);

  let card: InviteCard;
  try {
    card = await loadInviteCard(token);
  } catch (error) {
    if (!(error instanceof AdminNotConfiguredError)) throw error;
    card = { status: 'missing' };
  }
  // 링크가 풀렸거나 본인이 연 경우는 초대 화면이 안내한다
  if (card.status !== 'ok' || card.senderId === user.id) redirect(`/invite/${token}`);

  let preview = await loadPreview(supabase, token, user.id);
  if (!preview) redirect(`/invite/${token}`);

  const [profile, report, connected] = await Promise.all([
    supabase.from('profiles').select('nickname').eq('id', user.id).maybeSingle(),
    supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle(),
    isConnected(supabase, user.id, card.senderId),
  ]);

  // 맛보기를 본 뒤에 자기 사주를 펼쳤다면, 저장된 사주로 다시 잰다 (이을 때 남는 점수와 같게)
  if (report.data && preview.fromBirthInput) {
    try {
      const again = await createPreview({ token, guestId: user.id, relation: preview.relation, birth: null });
      if (again.ok) preview = (await loadPreview(supabase, token, user.id)) ?? preview;
    } catch (error) {
      if (!(error instanceof AdminNotConfiguredError)) throw error;
    }
  }

  // 자기 사주는 펼치지 않았어도 로그인만 하면 이을 수 있다
  const state: ResultState = connected ? 'connected' : user.is_anonymous ? 'needs-login' : 'can-connect';

  return (
    <ResultView
      token={token}
      sender={card.sender}
      me={{
        nickname: (profile.data?.nickname as string | undefined) ?? preview.guestNickname ?? '나',
        dayMasterKey: preview.guestDayMasterKey,
        dayMasterLabel: preview.guestDayMasterLabel,
      }}
      preview={preview}
      state={state}
      hasReport={Boolean(report.data)}
      loginResult={login === 'exists' || login === 'failed' ? login : null}
    />
  );
}
