'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { PaymentRequestResponse } from '@/app/api/payment/request/route';
import type { PaymentStatusResponse } from '@/app/api/payment/status/route';
import { WritingLines } from '@/components/report-parts';
import { PrimaryButton } from '@/components/ui';

export interface PaymentInfo {
  /** 풀이 가격(원). 0이면 결제 없이 연다 */
  price: number;
  /** 정가(원). 가격보다 크면 줄을 그어 함께 보여 준다 */
  listPrice?: number;
  /** 결제를 받을 준비가 됐는지 (가맹점 정보가 서버에 들어 있는지) */
  ready: boolean;
}

const won = (price: number) => `${price.toLocaleString('ko-KR')}원`;

/** 결제를 마치고 돌아온 뒤, 결제 대행사의 통보가 반영되기를 기다리는 간격과 횟수 */
const CHECK_MS = 2000;
const CHECK_LIMIT = 25;

/**
 * 결제하고 풀이 열 장 펼치기.
 * 휴대폰 번호는 결제 대행사(PayApp)의 결제요청에 꼭 필요한 값이라 여기서 받고, 저장하지 않는다.
 * 결제 화면은 PayApp의 것이고, 결제가 끝나면 이 화면으로 돌아온다.
 */
export function PayBox({ payment, returned }: {
  payment: PaymentInfo;
  /** 결제 화면에서 막 돌아온 경우: 결제가 반영됐는지 확인한다 */
  returned: boolean;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(returned);
  const [late, setLate] = useState(false);

  // 결제를 마치고 돌아왔으면 결제 기록이 바뀔 때까지 잠깐 기다린다
  useEffect(() => {
    if (!returned) return;
    let stopped = false;
    void (async () => {
      for (let i = 0; i < CHECK_LIMIT && !stopped; i++) {
        try {
          const response = await fetch('/api/payment/status', { cache: 'no-store' });
          const status = (await response.json()) as PaymentStatusResponse;
          if (status.paid) {
            router.replace('/report');
            return;
          }
        } catch {
          // 잠깐 끊긴 것일 수 있으니 계속 물어본다
        }
        await new Promise((resolve) => setTimeout(resolve, CHECK_MS));
      }
      if (!stopped) {
        setChecking(false);
        setLate(true);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [returned, router]);

  async function pay() {
    if (!phone.trim()) return setError('휴대폰 번호를 입력해 주세요.');
    if (!agreed) return setError('환불 안내를 읽고 동의해 주세요.');
    setBusy(true);
    setError(null);
    let result: PaymentRequestResponse;
    try {
      const response = await fetch('/api/payment/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      result = (await response.json()) as PaymentRequestResponse;
    } catch {
      result = { ok: false, message: '연결이 끊겼습니다. 한 번 더 눌러 주세요.' };
    }
    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      return;
    }
    // 결제 화면(PayApp)으로 넘어간다. 넘어가는 동안 버튼은 잠가 둔다
    window.location.assign(result.payUrl);
  }

  const discounted = payment.listPrice !== undefined && payment.listPrice > payment.price;

  if (checking) {
    return <WritingLines label="결제를 확인하고 있습니다. 잠시만 기다려 주세요" />;
  }

  if (!payment.ready) {
    return <p className="m-0 text-center text-[15px] text-mist">결제는 아직 준비 중입니다. 조금만 기다려 주세요.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {late && (
        <p role="alert" className="m-0 text-center text-[14px] leading-[1.7] text-thread-soft">
          결제 확인이 늦어지고 있습니다. 결제를 마치셨다면 잠시 뒤에 새로 고쳐 주세요. 결제하지 않으셨다면 다시 진행하셔도 됩니다.
        </p>
      )}

      <div className="flex items-baseline justify-between border-y border-moon/15 py-3.5">
        <span className="text-sm text-mist">풀이 열 장 · 인연의 초상 두 장</span>
        <span className="flex items-baseline gap-2.5">
          {discounted && (
            <>
              <span className="sr-only">정가</span>
              <s className="text-sm text-mist">{won(payment.listPrice!)}</s>
              <span className="sr-only">할인가</span>
            </>
          )}
          <span className="font-display text-[24px] text-moon">{won(payment.price)}</span>
        </span>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-sm text-brass">결제에 쓸 휴대폰 번호</span>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="01012345678"
          maxLength={13}
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value.replace(/[^\d-]/g, ''));
            if (error) setError(null);
          }}
          className="w-full border-0 border-b border-brass/60 bg-transparent px-0 py-2 text-lg text-moon placeholder:text-mist/50 focus:border-moon focus:outline-none"
        />
        <span className="text-[12px] leading-[1.6] text-mist">
          결제 대행사(페이앱)에 결제를 요청할 때만 사용하며, 저장하지 않습니다.
        </span>
      </label>

      <label className="flex items-start gap-2.5 text-[13px] leading-[1.65] text-moon">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => {
            setAgreed(e.target.checked);
            if (error) setError(null);
          }}
          className="mt-[3px] size-4 shrink-0 accent-[#efeae0]"
        />
        <span>
          결제하면 바로 풀이를 쓰기 시작하며, 쓰기 시작한 뒤에는 환불되지 않는 것에 동의합니다. 풀이가 어떤 글인지는{' '}
          <Link href="/sample" target="_blank" rel="noopener" className="text-brass underline underline-offset-4">
            견본
          </Link>
          에서 미리 볼 수 있습니다.{' '}
          <Link href="/refund" target="_blank" rel="noopener" className="text-brass underline underline-offset-4">
            환불 규정 보기
          </Link>
        </span>
      </label>

      <PrimaryButton type="button" onClick={() => void pay()} busy={busy}>
        {busy ? (
          '결제 창을 여는 중입니다'
        ) : (
          <span className="flex items-baseline gap-2">
            {discounted && (
              <>
                <span className="sr-only">정가</span>
                <s className="text-[15px] tracking-normal opacity-60">{won(payment.listPrice!)}</s>
                <span className="sr-only">할인가</span>
              </>
            )}
            {won(payment.price)}에 사주 펼치기
          </span>
        )}
      </PrimaryButton>
      <p className="m-0 text-center text-[13px] text-mist">결제가 끝나면 열 장을 쓰는 데 3분쯤 걸립니다.</p>

      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}
    </div>
  );
}
