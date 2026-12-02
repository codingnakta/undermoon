/**
 * 궁합용 공유 카드. 이어진 두 사람의 별명과 일간, 점수, 실 가닥 수, 한 줄 평으로 만든다.
 * 그 관계의 당사자만 만들 수 있다 (친구 관계를 본인 권한으로 읽는다).
 */
import { loadPairCard } from '@/lib/data/compat';
import { renderPairCard } from '@/lib/share/card';
import { cardHost } from '@/lib/share/host';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

export const maxDuration = 30;

const fail = (message: string, status: number) => new Response(message, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('로그인이 필요합니다.', 401);

  const friendshipId = new URL(request.url).searchParams.get('f') ?? '';
  try {
    const source = await loadPairCard(supabase, friendshipId);
    if (!source) return fail('이어진 실을 찾지 못했습니다.', 404);
    return await renderPairCard({ ...source, host: cardHost(request) });
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) return fail('지금은 카드를 만들 수 없습니다.', 503);
    console.error('[share] 궁합용 카드 생성 실패', error);
    return fail('카드를 만들지 못했습니다.', 500);
  }
}
