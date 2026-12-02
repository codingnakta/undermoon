import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { siteOrigin } from '@/lib/payment/origin';
import {
  PAYAPP_API_URL, buildPayRequest, isPayappUrl, normalizePhone, parsePayRequestResponse, payappConfig, payappHash,
  payappTimestamp, planFeedback, requestPayment, statusFromPayState, verifyFeedback,
  type FeedbackForm, type PaymentRecord, type PayappConfig,
} from '@/lib/payment/payapp';

const config: PayappConfig = { userid: 'wolha', linkkey: 'LINK-KEY', linkval: 'LINK-VAL', requestkey: 'REQUEST-KEY' };
const ORDER = '4f0c2f0e-9a51-4c0b-8f3a-2f6a1b7c9d10';
const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

describe('PayApp 설정과 기본 값', () => {
  it('가맹점 정보가 하나라도 없으면 결제가 준비되지 않은 것으로 본다', () => {
    const env = { PAYAPP_USERID: 'wolha', PAYAPP_LINKKEY: 'k', PAYAPP_LINKVAL: 'v', PAYAPP_REQUESTKEY: 'r' };
    expect(payappConfig(env)).toEqual({ userid: 'wolha', linkkey: 'k', linkval: 'v', requestkey: 'r' });
    for (const missing of Object.keys(env)) {
      expect(payappConfig({ ...env, [missing]: '' }), missing).toBeNull();
    }
    expect(payappConfig({})).toBeNull();
  });

  it('요청 일시는 한국 시간의 14자리다', () => {
    // 2026-12-31 15:30:05 UTC = 2027-01-01 00:30:05 KST
    expect(payappTimestamp(new Date('2026-12-31T15:30:05Z'))).toBe('20270101003005');
    expect(payappTimestamp(new Date('2026-10-07T04:30:00Z'))).toBe('20261007133000');
  });

  it('해시는 sha256(userid + 일시 + 결제 KEY)다', () => {
    expect(payappHash('wolha', '20261007133000', 'REQUEST-KEY')).toBe(sha256('wolha20261007133000REQUEST-KEY'));
  });

  it('휴대폰 번호는 숫자만 남기고 모양을 확인한다', () => {
    expect(normalizePhone('010-1234-5678')).toBe('01012345678');
    expect(normalizePhone(' 010 1234 5678 ')).toBe('01012345678');
    expect(normalizePhone('+82 10-1234-5678')).toBe('01012345678');
    expect(normalizePhone('0111234567')).toBe('0111234567');
    for (const bad of ['', '1234', '02-123-4567', '010-1234-567', '010123456789', 'abc', null, undefined]) {
      expect(normalizePhone(bad), String(bad)).toBeNull();
    }
  });
});

describe('PayApp 결제요청', () => {
  const input = { orderId: ORDER, price: 5900, phone: '01012345678', goodname: '월하사주 사주 풀이', origin: 'https://example.com', now: new Date('2026-10-07T04:30:00Z') };

  it('문서의 필수값과 통보·돌아올 주소, 해시를 담는다', () => {
    const params = buildPayRequest(config, input);
    expect(params).toMatchObject({
      cmd: 'payrequest', userid: 'wolha', goodname: '월하사주 사주 풀이', price: '5900', recvphone: '01012345678',
      feedbackurl: 'https://example.com/api/payment/payapp/feedback',
      returnurl: 'https://example.com/api/payment/payapp/return',
      var1: ORDER, smsuse: 'n', checkretry: 'y', skip_cstpage: 'y', requestdate: '20261007133000',
    });
    expect(params.hash).toBe(sha256('wolha20261007133000REQUEST-KEY'));
    // 연동 KEY/VALUE와 결제 KEY는 결제요청에 싣지 않는다
    const sent = JSON.stringify(params);
    for (const secret of [config.linkkey, config.linkval, config.requestkey]) expect(sent).not.toContain(secret);
  });

  it('성공 응답에서 결제요청번호와 결제 화면 주소를 읽는다', () => {
    expect(parsePayRequestResponse('state=1&errorMessage=&mul_no=123456&payurl=https%3A%2F%2Fpayapp.kr%2Fpay%2Fabc')).toEqual({
      ok: true, mulNo: '123456', payUrl: 'https://payapp.kr/pay/abc',
    });
  });

  it('실패 응답은 오류 코드와 메시지를 돌려준다', () => {
    expect(parsePayRequestResponse('state=0&errorMessage=%ED%9C%B4%EB%8C%80%EC%A0%84%ED%99%94%EB%B2%88%ED%98%B8+%EC%98%A4%EB%A5%98&errorCode=40018')).toEqual({
      ok: false, code: '40018', message: '휴대전화번호 오류',
    });
    expect(parsePayRequestResponse('')).toMatchObject({ ok: false, code: 'unknown' });
  });

  it('결제 화면 주소가 PayApp의 것이 아니면 성공으로 보지 않는다', () => {
    expect(isPayappUrl('https://payapp.kr/pay/abc')).toBe(true);
    expect(isPayappUrl('https://www.payapp.kr/x')).toBe(true);
    for (const bad of ['http://payapp.kr/pay', 'https://payapp.kr.evil.com/pay', 'https://evil.com/?payapp.kr', 'javascript:alert(1)', '']) {
      expect(isPayappUrl(bad), bad).toBe(false);
    }
    expect(parsePayRequestResponse('state=1&mul_no=1&payurl=https%3A%2F%2Fevil.com%2Fpay')).toMatchObject({ ok: false });
  });

  it('PayApp 주소로 form 형식의 POST를 보내고 응답을 읽는다', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return new Response('state=1&errorMessage=&mul_no=777&payurl=https%3A%2F%2Fpayapp.kr%2Fpay%2Fzzz', { status: 200 });
    }) as typeof fetch;
    const result = await requestPayment(config, input, fakeFetch);
    expect(result).toEqual({ ok: true, mulNo: '777', payUrl: 'https://payapp.kr/pay/zzz' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(PAYAPP_API_URL);
    expect(calls[0]!.init.method).toBe('POST');
    expect(String((calls[0]!.init.headers as Record<string, string>)['Content-Type'])).toContain('application/x-www-form-urlencoded');
    const body = new URLSearchParams(String(calls[0]!.init.body));
    expect(body.get('cmd')).toBe('payrequest');
    expect(body.get('goodname')).toBe('월하사주 사주 풀이');
    expect(body.get('price')).toBe('5900');
  });

  it('연결이 안 되거나 오류 응답이면 실패로 돌려준다 (예외를 던지지 않는다)', async () => {
    const down = (async () => { throw new Error('connect ECONNREFUSED'); }) as unknown as typeof fetch;
    expect(await requestPayment(config, input, down)).toMatchObject({ ok: false, code: '99999' });
    const bad = (async () => new Response('oops', { status: 502 })) as unknown as typeof fetch;
    expect(await requestPayment(config, input, bad)).toMatchObject({ ok: false, code: 'http_502' });
  });
});

describe('PayApp 결제 통보(웹훅) 검증', () => {
  const base: FeedbackForm = {
    userid: 'wolha', linkkey: 'LINK-KEY', linkval: 'LINK-VAL', responsedate: '20261007133500',
    hash: sha256('wolha20261007133500REQUEST-KEY'),
    mul_no: '123456', price: '5900', pay_state: '4', var1: ORDER,
  };

  it('가맹점 정보와 해시가 맞으면 통과한다', () => {
    expect(verifyFeedback(config, base)).toEqual({ ok: true });
    expect(verifyFeedback(config, { ...base, hash: base.hash!.toUpperCase() })).toEqual({ ok: true });
  });

  it('userid, linkkey, linkval, hash 중 하나라도 다르면 받아들이지 않는다', () => {
    expect(verifyFeedback(config, { ...base, userid: 'someone' }).ok).toBe(false);
    expect(verifyFeedback(config, { ...base, linkkey: 'WRONG' }).ok).toBe(false);
    expect(verifyFeedback(config, { ...base, linkval: 'WRONG' }).ok).toBe(false);
    expect(verifyFeedback(config, { ...base, hash: sha256('wolha20261007133500OTHER-KEY') }).ok).toBe(false);
    // 일시를 바꾸면 해시가 맞지 않는다
    expect(verifyFeedback(config, { ...base, responsedate: '20261007133501' }).ok).toBe(false);
    // 값이 아예 없는 요청
    expect(verifyFeedback(config, {}).ok).toBe(false);
    expect(verifyFeedback(config, { userid: 'wolha' }).ok).toBe(false);
  });

  it('pay_state를 결제 기록의 상태로 옮긴다', () => {
    expect(statusFromPayState('4')).toBe('paid');
    for (const s of ['9', '64', '70', '71']) expect(statusFromPayState(s)).toBe('refunded');
    for (const s of ['8', '32']) expect(statusFromPayState(s)).toBe('failed');
    for (const s of ['1', '10', '', '999']) expect(statusFromPayState(s)).toBeNull();
  });
});

describe('결제 통보를 결제 기록에 반영하기', () => {
  const pending: PaymentRecord = { id: ORDER, amount: 5900, status: 'pending', provider: 'payapp', providerTxId: '123456' };
  const form = (over: Partial<FeedbackForm> = {}): FeedbackForm => ({ mul_no: '123456', price: '5900', pay_state: '4', var1: ORDER, ...over });

  it('결제완료 통보가 오면 결제됨으로 바꾼다', () => {
    expect(planFeedback(pending, form())).toMatchObject({ respond: 'SUCCESS', change: { status: 'paid', mulNo: '123456' } });
  });

  it('같은 통보가 다시 오면 아무것도 바꾸지 않고 SUCCESS로 답한다', () => {
    expect(planFeedback({ ...pending, status: 'paid' }, form())).toMatchObject({ respond: 'SUCCESS', change: null });
  });

  it('금액이 주문과 다르면 받아들이지 않는다 (적게 내고 여는 것을 막는다)', () => {
    expect(planFeedback(pending, form({ price: '1000' }))).toMatchObject({ respond: 'FAIL', change: null });
    expect(planFeedback(pending, form({ price: '' }))).toMatchObject({ respond: 'FAIL', change: null });
  });

  it('결제요청번호가 주문과 다르면 받아들이지 않는다 (다른 결제로 이 주문을 여는 것을 막는다)', () => {
    expect(planFeedback(pending, form({ mul_no: '999999' }))).toMatchObject({ respond: 'FAIL', change: null });
    expect(planFeedback(pending, form({ mul_no: '' }))).toMatchObject({ respond: 'FAIL', change: null });
  });

  it('결제요청번호를 아직 저장하지 못한 주문이면 통보에 실린 번호를 받아 적는다', () => {
    expect(planFeedback({ ...pending, providerTxId: null }, form({ mul_no: '555' }))).toMatchObject({
      respond: 'SUCCESS', change: { status: 'paid', mulNo: '555' },
    });
  });

  it('결제요청(1)과 입금 대기(10) 통보는 기록을 바꾸지 않는다', () => {
    for (const state of ['1', '10']) {
      expect(planFeedback(pending, form({ pay_state: state }))).toMatchObject({ respond: 'SUCCESS', change: null });
    }
  });

  it('결제된 뒤 승인취소가 오면 환불로 바꾼다', () => {
    for (const state of ['9', '64', '70', '71']) {
      expect(planFeedback({ ...pending, status: 'paid' }, form({ pay_state: state }))).toMatchObject({ change: { status: 'refunded' } });
    }
  });

  it('환불된 결제는 뒤늦은 결제완료 통보로 다시 열리지 않는다', () => {
    expect(planFeedback({ ...pending, status: 'refunded' }, form())).toMatchObject({ respond: 'SUCCESS', change: null });
  });

  it('결제된 것이 요청취소 통보로 닫히지 않는다', () => {
    expect(planFeedback({ ...pending, status: 'paid' }, form({ pay_state: '8' }))).toMatchObject({ respond: 'SUCCESS', change: null });
  });

  it('결제하지 않고 취소하면 실패로 남기고, 그 뒤 다시 결제하면 결제됨이 된다', () => {
    expect(planFeedback(pending, form({ pay_state: '32' }))).toMatchObject({ change: { status: 'failed' } });
    expect(planFeedback({ ...pending, status: 'failed' }, form())).toMatchObject({ change: { status: 'paid' } });
  });

  it('모르는 주문이나 다른 결제 수단의 기록이면 바꾸지 않고 재시도를 멈춘다', () => {
    expect(planFeedback(null, form())).toMatchObject({ respond: 'SUCCESS', change: null });
    expect(planFeedback({ ...pending, provider: 'free' }, form())).toMatchObject({ respond: 'SUCCESS', change: null });
  });
});

describe('PayApp에 알려 줄 우리 사이트 주소', () => {
  const request = (url: string) => new Request(url);

  it('요청이 들어온 https 주소를 쓴다', () => {
    expect(siteOrigin(request('https://example.com/api/payment/request'), {})).toBe('https://example.com');
  });

  it('APP_ORIGIN이 있으면 그것을 쓴다', () => {
    expect(siteOrigin(request('https://preview.example.dev/x'), { APP_ORIGIN: 'https://wolha.kr/' })).toBe('https://wolha.kr');
  });

  it('배포마다 생기는 주소로 접속해도, 통보는 프로젝트의 대표 주소로 받는다', () => {
    const env = { VERCEL_PROJECT_PRODUCTION_URL: 'undermoon-azfk.vercel.app' };
    expect(siteOrigin(request('https://undermoon-azfk-abc123-team.vercel.app/api/payment/request'), env)).toBe('https://undermoon-azfk.vercel.app');
    // 직접 정한 주소가 있으면 그것이 먼저다
    expect(siteOrigin(request('https://x.vercel.app/y'), { ...env, APP_ORIGIN: 'https://wolha.kr' })).toBe('https://wolha.kr');
  });

  it('밖에서 접속할 수 없는 주소면 결제를 열지 않는다', () => {
    expect(siteOrigin(request('http://example.com/x'), {})).toBeNull();
    expect(siteOrigin(request('https://localhost:3000/x'), {})).toBeNull();
    expect(siteOrigin(request('https://192.168.0.5/x'), {})).toBeNull();
    expect(siteOrigin(request('https://example.com/x'), { APP_ORIGIN: 'not a url' })).toBeNull();
  });
});
