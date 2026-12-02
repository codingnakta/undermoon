/**
 * 결제 기록을 만들고 바꾸는 곳 (PayApp).
 *
 * 흐름: 결제 시작(startPayment) → 사용자가 PayApp 결제 화면에서 결제 → PayApp이 우리 서버로 통보(applyFeedback)
 *       → 결제 기록이 paid가 되면 유료 장과 궁합 풀이의 조건이 그대로 열린다.
 * 결제 기록은 서버만 쓴다. "결제됨"으로 바꾸는 것은 PayApp의 통보뿐이다 (사용자가 돌아온 주소로는 바꾸지 않는다).
 * 구매자 휴대폰 번호는 PayApp에 결제요청으로만 넘기고 저장하지 않는다.
 */
import 'server-only';

import { APP_NAME, REPORT_PRICE } from '@/config/app';
import {
  PAYAPP_MIN_PRICE, payappConfig, planFeedback, requestPayment, verifyFeedback,
  type FeedbackForm, type PaymentRecord, type PaymentStatus,
} from '@/lib/payment/payapp';
import { getAdminSupabase } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 같은 사람이 짧은 시간에 결제요청을 너무 많이 만들지 못하게 한다 */
const MAX_REQUESTS_PER_WINDOW = 5;
const REQUEST_WINDOW_MS = 10 * 60 * 1000;

/** 지금 결제를 받을 수 있는 상태인지: 가격이 정해졌고 가맹점 정보가 들어 있다 */
export function paymentReady(): boolean {
  return REPORT_PRICE >= PAYAPP_MIN_PRICE && payappConfig() !== null;
}

export type StartPaymentResult =
  | { ok: true; payUrl: string }
  | { ok: false; reason: 'not-ready' | 'already-paid' | 'too-many' | 'phone' | 'no-answer' | 'failed' };

/**
 * 결제를 시작한다. 결제 기록을 pending으로 만들고 PayApp에 결제요청을 보내 결제 화면 주소를 받는다.
 * origin은 PayApp이 통보를 보내고 사용자를 돌려보낼 우리 사이트 주소다.
 */
export async function startPayment(input: { userId: string; phone: string; origin: string }): Promise<StartPaymentResult> {
  const config = payappConfig();
  if (!config || REPORT_PRICE < PAYAPP_MIN_PRICE) return { ok: false, reason: 'not-ready' };

  const admin = getAdminSupabase();
  const since = new Date(Date.now() - REQUEST_WINDOW_MS).toISOString();
  const [paid, recent] = await Promise.all([
    admin.from('payments').select('id').eq('user_id', input.userId).eq('status', 'paid').limit(1),
    admin.from('payments').select('id', { count: 'exact', head: true })
      .eq('user_id', input.userId).eq('provider', 'payapp').gte('created_at', since),
  ]);
  if ((paid.data?.length ?? 0) > 0) return { ok: false, reason: 'already-paid' };
  if ((recent.count ?? 0) >= MAX_REQUESTS_PER_WINDOW) return { ok: false, reason: 'too-many' };

  const created = await admin
    .from('payments')
    .insert({ user_id: input.userId, amount: REPORT_PRICE, status: 'pending', provider: 'payapp' })
    .select('id')
    .single();
  if (created.error || !created.data) return { ok: false, reason: 'failed' };
  const orderId = created.data.id as string;

  const result = await requestPayment(config, {
    orderId, price: REPORT_PRICE, phone: input.phone, goodname: `${APP_NAME} 사주 풀이`, origin: input.origin,
  });
  if (!result.ok) {
    console.error(`[payment] PayApp 결제요청 실패: ${result.code} ${result.message}`);
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', orderId);
    // 40018: 휴대전화번호 오류. 99999와 http_5xx: PayApp이 제때 답하지 않았거나 연결하지 못했다
    if (result.code === '40018') return { ok: false, reason: 'phone' };
    if (result.code === '99999' || result.code.startsWith('http_5')) return { ok: false, reason: 'no-answer' };
    return { ok: false, reason: 'failed' };
  }

  const saved = await admin
    .from('payments')
    .update({ provider_tx_id: result.mulNo, updated_at: new Date().toISOString() })
    .eq('id', orderId);
  if (saved.error) console.error(`[payment] 결제요청번호를 저장하지 못함: ${saved.error.message}`);
  return { ok: true, payUrl: result.payUrl };
}

/**
 * 통보가 왔다는 것과 어떻게 처리했는지를 남긴다. 결제가 반영되지 않을 때 원인을 찾는 데 쓴다.
 * 가맹점 정보와 휴대폰 번호는 남기지 않는다. 기록에 실패해도 통보 처리는 계속한다.
 */
async function logFeedback(form: FeedbackForm, verified: boolean, outcome: string): Promise<void> {
  const clip = (value: string | undefined, max: number) => (value ? value.slice(0, max) : null);
  try {
    await getAdminSupabase().from('payment_events').insert({
      provider: 'payapp', order_id: clip(form.var1, 64), provider_tx_id: clip(form.mul_no, 32),
      pay_state: clip(form.pay_state, 8), price: clip(form.price, 16), verified, outcome: outcome.slice(0, 200),
    });
  } catch (error) {
    console.error('[payment] 통보 기록을 남기지 못함', error);
  }
}

/**
 * PayApp이 보낸 결제 통보(웹훅)를 반영한다. 돌려주는 본문을 그대로 답으로 보낸다.
 * "SUCCESS"가 아니면 PayApp이 5분 간격으로 다시 보낸다 (총 10회).
 */
export async function applyFeedback(form: FeedbackForm): Promise<{ status: number; body: 'SUCCESS' | 'FAIL' }> {
  const config = payappConfig();
  if (!config) return { status: 503, body: 'FAIL' };

  const verified = verifyFeedback(config, form);
  if (!verified.ok) {
    console.error(`[payment] 결제 통보 검증 실패: ${verified.reason}`);
    await logFeedback(form, false, `검증 실패: ${verified.reason}`);
    return { status: 403, body: 'FAIL' };
  }

  const orderId = form.var1 ?? '';
  const admin = getAdminSupabase();
  let payment: (PaymentRecord & { userId: string }) | null = null;
  if (UUID.test(orderId)) {
    const found = await admin
      .from('payments')
      .select('id, user_id, amount, status, provider, provider_tx_id')
      .eq('id', orderId)
      .maybeSingle();
    if (found.error) {
      await logFeedback(form, true, `결제 기록을 읽지 못함: ${found.error.message}`);
      return { status: 500, body: 'FAIL' };
    }
    if (found.data) {
      payment = {
        id: found.data.id as string, userId: found.data.user_id as string, amount: found.data.amount as number,
        status: found.data.status as PaymentStatus, provider: found.data.provider as string,
        providerTxId: (found.data.provider_tx_id as string | null) ?? null,
      };
    }
  }

  const plan = planFeedback(payment, form);
  if (plan.respond === 'FAIL') {
    console.error(`[payment] 결제 통보를 받아들이지 않음: ${plan.note} (pay_state=${form.pay_state})`);
    await logFeedback(form, true, `받아들이지 않음: ${plan.note}`);
    return { status: 400, body: 'FAIL' };
  }
  if (!plan.change || !payment) {
    console.log(`[payment] 결제 통보: ${plan.note}`);
    await logFeedback(form, true, plan.note);
    return { status: 200, body: 'SUCCESS' };
  }

  // 그사이 다른 통보가 먼저 바꿨으면(상태가 달라졌으면) 아무것도 바꾸지 않는다
  const updated = await admin
    .from('payments')
    .update({ status: plan.change.status, provider_tx_id: plan.change.mulNo, updated_at: new Date().toISOString() })
    .eq('id', payment.id)
    .eq('status', payment.status);
  if (updated.error) {
    console.error(`[payment] 결제 기록을 바꾸지 못함: ${updated.error.message}`);
    await logFeedback(form, true, `결제 기록을 바꾸지 못함: ${updated.error.message}`);
    return { status: 500, body: 'FAIL' };
  }
  if (plan.change.status === 'paid') {
    await admin.from('reports').update({ status: 'generating', updated_at: new Date().toISOString() }).eq('user_id', payment.userId);
  }
  console.log(`[payment] 결제 통보 반영: ${plan.note} (${payment.amount}원)`);
  await logFeedback(form, true, `반영: ${plan.note}`);
  return { status: 200, body: 'SUCCESS' };
}
