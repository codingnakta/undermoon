import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { loadInviteCard, loadPreview, type InviteCard } from '@/lib/data/friends';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';
import { InviteView } from './InviteView';

export const metadata: Metadata = {
  title: `붉은 실이 도착했어 · ${APP_NAME}`,
  // 초대 링크는 받은 사람만 보는 주소라 검색에 걸리지 않게 한다
  robots: { index: false, follow: false },
};

export default async function InvitePage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ again?: string }>;
}) {
  const { token } = await params;
  const { again } = await searchParams;
  let card: InviteCard;
  try {
    card = await loadInviteCard(token);
  } catch (error) {
    if (!(error instanceof AdminNotConfiguredError)) throw error;
    card = { status: 'missing' };
  }

  const { supabase, user } = await getCurrentUser();
  const isSelf = card.status === 'ok' && user?.id === card.senderId;
  let hasChart = false;
  if (user && card.status === 'ok' && !isSelf) {
    // 이미 맛보기를 본 사람은 결과로 바로 보낸다 (?again=1이면 사이를 다시 고른다)
    if (again !== '1' && (await loadPreview(supabase, token, user.id))) redirect(`/invite/${token}/result`);
    const { data } = await supabase.from('saju_charts').select('user_id').eq('user_id', user.id).maybeSingle();
    hasChart = Boolean(data);
  }

  return <InviteView token={token} card={card} isSelf={isSelf} hasChart={hasChart} />;
}
