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
    return fail('요청을 읽지 못했습니다.', 400);
  }

  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('먼저 정보를 입력해 주세요.', 401);
  if (user.is_anonymous) return fail('결제는 로그인한 뒤에 할 수 있습니다.', 403);

  const { data: report } = await supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle();
  if (!report) return fail('먼저 정보를 입력해 주세요.', 404);

  const phone = normalizePhone(body.phone);
  if (!phone) return fail('휴대폰 번호를 확인해 주세요. 010으로 시작하는 번호를 입력해 주세요.', 400, 'phone');

  const origin = siteOrigin(request);
  // 통보가 오지 않을 때 어느 주소로 받기로 했는지 확인할 수 있게 남긴다
  console.log(`[payment] 결제요청: 통보를 받을 주소 ${origin ?? '(없음)'}, 접속한 주소 ${new URL(request.url).host}`);
  if (!origin) return fail('지금은 결제를 열 수 없습니다. 잠시 뒤에 다시 시도해 주세요.', 503);

  try {
    const result = await startPayment({ userId: user.id, phone, origin });
    if (result.ok) return NextResponse.json<PaymentRequestResponse>({ ok: true, payUrl: result.payUrl });
    if (result.reason === 'already-paid') return fail('이미 결제하신 풀이입니다. 화면을 새로 고쳐 주세요.', 409);
    if (result.reason === 'not-ready') return fail('결제는 아직 준비 중입니다.', 503);
    if (result.reason === 'too-many') return fail('결제 창을 여러 번 여셨습니다. 조금 뒤에 다시 시도해 주세요.', 429);
    if (result.reason === 'phone') return fail('휴대폰 번호를 확인해 주세요.', 400, 'phone');
    if (result.reason === 'no-answer') return fail('결제 대행사(페이앱)가 지금 응답하지 않습니다. 잠시 뒤에 다시 시도해 주세요.', 504);
    return fail('결제 창을 열지 못했습니다. 잠시 뒤에 다시 시도해 주세요.', 502);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[payment] SUPABASE_SECRET_KEY가 없어 결제 기록을 만들지 못함');
      return fail('지금은 결제를 열 수 없습니다. 잠시 뒤에 다시 시도해 주세요.', 503);
    }
    throw error;
  }
}
