/**
 * 결제를 시작한다. PayApp에 결제요청을 보내고, 사용자를 보낼 결제 화면 주소를 돌려준다.
 *
 * 구글 로그인을 하고 자기 사주를 펼친 사람만 결제할 수 있다. 금액은 서버의 설정값(REPORT_PRICE)만 쓴다.
 * 화면에서 받는 것은 구매자 휴대폰 번호 하나다 (PayApp 결제요청의 필수값이고, 저장하지 않는다).
 */
import { NextResponse } from 'next/server';
import { startPayment } from '@/lib/data/payment';
import { siteOrigin } from '@/lib/payment/origin';
import { normalizePhone } from '@/lib/payment/payapp';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

export const maxDuration = 40;

export type PaymentRequestResponse =
  | { ok: true; payUrl: string }
  | { ok: false; message: string; field?: 'phone' };

const fail = (message: string, status: number, field?: 'phone') =>
  NextResponse.json<PaymentRequestResponse>({ ok: false, message, field }, { status });

export async function POST(request: Request) {
  let body: { phone?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail('요청을 읽지 못했어.', 400);
  }

  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('먼저 네 정보를 적어 줘.', 401);
  if (user.is_anonymous) return fail('결제는 로그인한 뒤에 할 수 있어.', 403);

  const { data: report } = await supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle();
  if (!report) return fail('먼저 네 정보를 적어 줘.', 404);

  const phone = normalizePhone(body.phone);
  if (!phone) return fail('휴대폰 번호를 다시 봐 줘. 010으로 시작하는 번호를 적어 줘.', 400, 'phone');

  const origin = siteOrigin(request);
  if (!origin) return fail('지금은 결제를 열 수 없어. 잠시 뒤에 다시 와 줘.', 503);

  try {
    const result = await startPayment({ userId: user.id, phone, origin });
    if (result.ok) return NextResponse.json<PaymentRequestResponse>({ ok: true, payUrl: result.payUrl });
    if (result.reason === 'already-paid') return fail('이미 결제한 풀이야. 새로 고쳐 볼래?', 409);
    if (result.reason === 'not-ready') return fail('결제는 아직 준비 중이야.', 503);
    if (result.reason === 'too-many') return fail('결제 창을 너무 여러 번 열었어. 조금 뒤에 다시 해 줘.', 429);
    if (result.reason === 'phone') return fail('휴대폰 번호를 다시 봐 줘.', 400, 'phone');
    if (result.reason === 'no-answer') return fail('결제 대행사(페이앱)가 지금 답을 안 해. 잠시 뒤에 다시 해 줘.', 504);
    return fail('결제 창을 열지 못했어. 잠시 뒤에 다시 해 줘.', 502);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[payment] SUPABASE_SECRET_KEY가 없어 결제 기록을 만들지 못함');
      return fail('지금은 결제를 열 수 없어. 잠시 뒤에 다시 와 줘.', 503);
    }
    throw error;
  }
}
