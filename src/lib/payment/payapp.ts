/**
 * PayApp 결제요청(REST) 연동. 이 파일 밖에서는 PayApp API를 직접 부르지 않는다.
 *
 * 기준 문서: https://docs.payapp.kr (시작하기, 결제 요청 API, 웹훅 알림)
 *   - 요청: POST https://api.payapp.kr/oapi/v2, application/x-www-form-urlencoded, UTF-8
 *   - 응답: URL-encoded KEY=VALUE (state=1이면 성공, mul_no와 payurl을 준다)
 *   - 결제 완료 처리는 반드시 feedbackurl(웹훅)에서 한다. returnurl은 사용자를 돌려보내는 용도일 뿐이다.
 *   - 웹훅은 여러 번 올 수 있고, 처리했으면 본문 "SUCCESS"로 답한다.
 *
 * 여기에는 DB를 건드리지 않는 것만 둔다 (요청 만들기, 응답 읽기, 웹훅 검증과 판정).
 * 그래서 실제 결제 없이 테스트할 수 있다.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export const PAYAPP_API_URL = 'https://api.payapp.kr/oapi/v2';
/** PayApp의 최소 결제 금액(원) */
export const PAYAPP_MIN_PRICE = 1000;

export interface PayappConfig {
  /** 가맹점 ID (PayApp 로그인 아이디) */
  userid: string;
  /** 연동 KEY */
  linkkey: string;
  /** 연동 VALUE (웹훅 검증용) */
  linkval: string;
  /** 결제 KEY. 요청과 웹훅의 위변조 방지 해시에 쓴다 */
  requestkey: string;
}

/**
 * 가맹점 정보는 환경 변수에서만 읽는다 (PayApp 관리자 사이트의 "설정 > 연동 정보").
 * 하나라도 없으면 null: 결제가 아직 준비되지 않은 것으로 본다.
 */
export function payappConfig(env: Record<string, string | undefined> = process.env): PayappConfig | null {
  const userid = env.PAYAPP_USERID?.trim();
  const linkkey = env.PAYAPP_LINKKEY?.trim();
  const linkval = env.PAYAPP_LINKVAL?.trim();
  const requestkey = env.PAYAPP_REQUESTKEY?.trim();
  if (!userid || !linkkey || !linkval || !requestkey) return null;
  return { userid, linkkey, linkval, requestkey };
}

/** 요청 일시: 한국 시간의 14자리 yyyymmddhhiiss */
export function payappTimestamp(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return (
    pad(kst.getUTCFullYear(), 4) + pad(kst.getUTCMonth() + 1) + pad(kst.getUTCDate()) +
    pad(kst.getUTCHours()) + pad(kst.getUTCMinutes()) + pad(kst.getUTCSeconds())
  );
}

/** 위변조 방지 해시: sha256(userid + 일시 + 결제 KEY) */
export function payappHash(userid: string, date: string, requestkey: string): string {
  return createHash('sha256').update(userid + date + requestkey, 'utf8').digest('hex');
}

/** 길이가 달라도 걸리는 시간으로 값을 짐작할 수 없게 비교한다 */
function safeEqual(a: string, b: string): boolean {
  const x = createHash('sha256').update(a, 'utf8').digest();
  const y = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(x, y);
}

/**
 * 구매자 휴대폰 번호. PayApp 결제요청의 필수값이다.
 * 숫자만 남기고, 한국 휴대폰 번호 모양인지 본다 (010은 11자리, 011·016·017·018·019는 10~11자리).
 */
export function normalizePhone(input: unknown): string | null {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.startsWith('82')) digits = `0${digits.slice(2)}`;
  return /^(010\d{8}|01[16789]\d{7,8})$/.test(digits) ? digits : null;
}

export interface PayRequestInput {
  /** 우리 쪽 주문 번호 (payments.id). var1에 실려 웹훅으로 돌아온다 */
  orderId: string;
  price: number;
  /** normalizePhone을 거친 번호 */
  phone: string;
  goodname: string;
  /** 사이트 주소 (예: https://example.com). 웹훅과 돌아올 주소를 만든다 */
  origin: string;
  now?: Date;
}

/** 결제요청에 보낼 값 */
export function buildPayRequest(config: PayappConfig, input: PayRequestInput): Record<string, string> {
  const requestdate = payappTimestamp(input.now);
  return {
    cmd: 'payrequest',
    userid: config.userid,
    goodname: input.goodname,
    price: String(input.price),
    recvphone: input.phone,
    // 결제 결과는 여기로 온다 (PayApp 서버 → 우리 서버)
    feedbackurl: `${input.origin}/api/payment/payapp/feedback`,
    // 결제를 마친 사용자가 돌아오는 곳
    returnurl: `${input.origin}/api/payment/payapp/return`,
    var1: input.orderId,
    // 결제 화면으로 바로 보내므로 문자 안내는 보내지 않는다
    smsuse: 'n',
    // 우리 서버가 SUCCESS로 답하지 못하면 다시 보내 달라고 한다 (5분 간격, 총 10회)
    checkretry: 'y',
    // 매출전표 화면을 건너뛰고 바로 돌아온다
    skip_cstpage: 'y',
    requestdate,
    hash: payappHash(config.userid, requestdate, config.requestkey),
  };
}

export type PayRequestResult =
  | { ok: true; mulNo: string; payUrl: string }
  | { ok: false; code: string; message: string };

/** PayApp의 응답(URL-encoded KEY=VALUE)을 읽는다 */
export function parsePayRequestResponse(body: string): PayRequestResult {
  const fields = new URLSearchParams(body.trim());
  const mulNo = fields.get('mul_no') ?? '';
  const payUrl = fields.get('payurl') ?? '';
  if (fields.get('state') === '1' && mulNo && isPayappUrl(payUrl)) return { ok: true, mulNo, payUrl };
  return {
    ok: false,
    code: fields.get('errorCode') ?? fields.get('errno') ?? 'unknown',
    message: fields.get('errorMessage') || '결제요청에 실패했습니다.',
  };
}

/** 사용자를 보낼 결제 화면 주소가 PayApp의 것인지. 응답에 담긴 주소를 그대로 믿지 않는다 */
export function isPayappUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'payapp.kr' || url.hostname.endsWith('.payapp.kr'));
  } catch {
    return false;
  }
}

/** PayApp에 결제요청을 보낸다 */
export async function requestPayment(
  config: PayappConfig, input: PayRequestInput, fetchImpl: typeof fetch = fetch,
): Promise<PayRequestResult> {
  try {
    const response = await fetchImpl(PAYAPP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: new URLSearchParams(buildPayRequest(config, input)).toString(),
      signal: AbortSignal.timeout(30_000),
      cache: 'no-store',
    });
    if (!response.ok) return { ok: false, code: `http_${response.status}`, message: 'PayApp에 연결하지 못했습니다.' };
    return parsePayRequestResponse(await response.text());
  } catch (error) {
    return { ok: false, code: '99999', message: error instanceof Error ? error.message : '연결 오류' };
  }
}

// --- 웹훅 (feedbackurl) ------------------------------------------------------

export type FeedbackForm = Record<string, string>;

/**
 * 웹훅이 정말 PayApp에서 온 것인지 확인한다.
 *  - userid, linkkey, linkval이 우리 가맹점 정보와 같아야 한다 (셋 다 필수).
 *  - hash가 실려 오면 sha256(userid + responsedate + 결제 KEY)와 같아야 한다.
 */
export function verifyFeedback(config: PayappConfig, form: FeedbackForm): { ok: true } | { ok: false; reason: string } {
  if (!safeEqual(form.userid ?? '', config.userid)) return { ok: false, reason: 'userid 불일치' };
  if (!safeEqual(form.linkkey ?? '', config.linkkey)) return { ok: false, reason: 'linkkey 불일치' };
  if (!safeEqual(form.linkval ?? '', config.linkval)) return { ok: false, reason: 'linkval 불일치' };
  if (form.hash) {
    const expected = payappHash(config.userid, form.responsedate ?? '', config.requestkey);
    if (!safeEqual(form.hash.toLowerCase(), expected)) return { ok: false, reason: 'hash 불일치' };
  }
  return { ok: true };
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

/** pay_state가 우리 결제 기록에서 뜻하는 것. null이면 기록을 바꾸지 않는다 */
export function statusFromPayState(payState: string): PaymentStatus | null {
  switch (payState) {
    case '4': // 결제완료
      return 'paid';
    case '9': // 승인취소 (결제완료 상태에서 취소)
    case '64':
    case '70': // 부분취소. 상품이 하나뿐이라 환불로 본다
    case '71':
      return 'refunded';
    case '8': // 요청취소 (결제하지 않은 상태에서 취소)
    case '32':
      return 'failed';
    default: // 1 결제요청, 10 가상계좌 입금 대기
      return null;
  }
}

export interface PaymentRecord {
  id: string;
  amount: number;
  status: PaymentStatus;
  provider: string;
  /** PayApp의 결제요청번호(mul_no). 요청 직후에 저장한다 */
  providerTxId: string | null;
}

export type FeedbackPlan =
  /** 처리할 것이 없거나 이미 처리했다. SUCCESS로 답한다 */
  | { respond: 'SUCCESS'; change: null; note: string }
  /** 결제 기록을 이 상태로 바꾼다. 바꾼 뒤 SUCCESS로 답한다 */
  | { respond: 'SUCCESS'; change: { status: PaymentStatus; mulNo: string }; note: string }
  /** 받아들이지 않는다. SUCCESS가 아닌 답을 보낸다 */
  | { respond: 'FAIL'; change: null; note: string };

/**
 * 검증을 통과한 웹훅을 우리 결제 기록에 어떻게 반영할지 정한다.
 * 같은 웹훅이 여러 번 와도 결과가 같아야 한다.
 */
export function planFeedback(payment: PaymentRecord | null, form: FeedbackForm): FeedbackPlan {
  if (!payment || payment.provider !== 'payapp') {
    // 다시 보내도 달라지지 않으므로 SUCCESS로 답해 재시도를 멈춘다
    return { respond: 'SUCCESS', change: null, note: '모르는 주문 번호' };
  }
  const mulNo = form.mul_no ?? '';
  if (!/^\d{1,20}$/.test(mulNo)) return { respond: 'FAIL', change: null, note: 'mul_no가 없음' };
  if (payment.providerTxId && payment.providerTxId !== mulNo) {
    return { respond: 'FAIL', change: null, note: '결제요청번호가 주문과 다름' };
  }
  if (Number(form.price) !== payment.amount) return { respond: 'FAIL', change: null, note: '금액이 주문과 다름' };

  const next = statusFromPayState(form.pay_state ?? '');
  if (!next) return { respond: 'SUCCESS', change: null, note: `처리할 상태가 아님 (pay_state=${form.pay_state})` };
  if (next === payment.status) return { respond: 'SUCCESS', change: null, note: '이미 반영됨' };

  // 환불된 결제는 다시 결제완료로 돌아가지 않고, 결제된 것이 "요청 취소"로 바뀌지도 않는다
  const allowed: Record<PaymentStatus, PaymentStatus[]> = {
    pending: ['paid', 'failed', 'refunded'],
    failed: ['paid'],
    paid: ['refunded'],
    refunded: [],
  };
  if (!allowed[payment.status].includes(next)) {
    return { respond: 'SUCCESS', change: null, note: `순서가 맞지 않는 통보 (${payment.status} → ${next})` };
  }
  return { respond: 'SUCCESS', change: { status: next, mulNo }, note: `${payment.status} → ${next}` };
}
