/**
 * 개인용 공유 카드. 로그인한 사용자의 별명, 일간, 한 줄 평(1장 「나라는 사람」의 한 줄)으로 만든다.
 * 본인의 것만 만들 수 있다. 화면에서 값을 받지 않는다.
 */
import { ILGAN_EMBLEM } from '@/lib/assets';
import { dayMasterLabelOf } from '@/lib/data/friends';
import { loadChapter } from '@/lib/data/report';
import { renderSoloCard } from '@/lib/share/card';
import { cardHost } from '@/lib/share/host';
import { getCurrentUser } from '@/lib/supabase/server';

export const maxDuration = 30;

const fail = (message: string, status: number) => new Response(message, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('로그인이 필요합니다.', 401);

  const [profile, chart, report] = await Promise.all([
    supabase.from('profiles').select('nickname').eq('id', user.id).maybeSingle(),
    supabase.from('saju_charts').select('day_master').eq('user_id', user.id).maybeSingle(),
    supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle(),
  ]);
  if (!profile.data || !chart.data || !report.data) return fail('먼저 사주를 펼쳐야 합니다.', 404);

  const key = chart.data.day_master as string;
  const self = await loadChapter(supabase, report.data.id as string, 1);
  try {
    return await renderSoloCard({
      nickname: profile.data.nickname as string,
      dayMasterKey: key,
      dayMasterLabel: dayMasterLabelOf(key),
      // 1장의 한 줄이 아직 없으면 문양으로 한 줄을 만든다
      oneLiner: self?.headline ?? `${ILGAN_EMBLEM[key] ?? '달'}의 기운을 타고난 사람.`,
      host: cardHost(request),
    });
  } catch (error) {
    console.error('[share] 개인용 카드 생성 실패', error);
    return fail('카드를 만들지 못했습니다.', 500);
  }
}
