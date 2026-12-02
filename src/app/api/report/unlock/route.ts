/**
 * 풀이 열 장을 연다 (가격이 0원일 때).
 *
 * 구글 로그인을 한 사람만 열 수 있다. 가격(REPORT_PRICE)이 0원이면 결제 창 없이
 * 0원 결제 기록을 남기고, 0원이 아니면 결제가 필요하다고 답한다 (결제는 POST /api/payment/request에서 시작한다).
 */
import { NextResponse } from 'next/server';
import { REPORT_PRICE } from '@/config/app';
import { unlockReport } from '@/lib/data/report';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

export type UnlockResponse = { ok: true } | { ok: false; message: string };

const fail = (message: string, status: number) => NextResponse.json<UnlockResponse>({ ok: false, message }, { status });

export async function POST() {
  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('먼저 네 정보를 적어 줘.', 401);
  if (user.is_anonymous) return fail('남은 이야기는 로그인한 뒤에 열 수 있어.', 403);

  const { data: report } = await supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle();
  if (!report) return fail('먼저 네 정보를 적어 줘.', 404);

  try {
    const result = await unlockReport(supabase, user.id, REPORT_PRICE);
    if (result.ok) return NextResponse.json<UnlockResponse>({ ok: true });
    if (result.reason === 'payment-required') return fail('결제를 마쳐야 열 수 있어.', 402);
    return fail('여는 중에 막혔어. 잠시 뒤에 다시 해 줘.', 500);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[unlock] SUPABASE_SECRET_KEY가 없어 저장하지 못함');
      return fail('지금은 열 수 없어. 잠시 뒤에 다시 와 줘.', 503);
    }
    throw error;
  }
}
