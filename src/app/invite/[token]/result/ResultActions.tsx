'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { connectFriendAction } from '@/app/friends/actions';
import { PrimaryButton, PrimaryLink } from '@/components/ui';
import { startGoogle } from '@/lib/auth-client';

/**
 * 궁합 맛보기 아래의 갈림길.
 *  - guest: 자기 사주가 아직 없다 → 사주를 펼치러 간다
 *  - needs-login: 사주는 있는데 익명 계정이다 → 구글 로그인
 *  - can-connect: 로그인했고 사주도 있다 → 붉은 실 잇기
 *  - connected: 이미 이어진 사이
 */
export type ResultState = 'guest' | 'needs-login' | 'can-connect' | 'connected';

const linkClass =
  'cursor-pointer border-0 bg-transparent p-0 text-center font-[inherit] text-[15px] text-brass underline underline-offset-4';

export function ResultActions({ token, state, senderName, loginResult }: {
  token: string;
  state: ResultState;
  senderName: string;
  loginResult: 'exists' | 'failed' | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(
    loginResult === 'failed' ? '로그인을 마치지 못했어. 한 번 더 해 줘.' : null,
  );
  const here = `/invite/${token}/result`;

  async function google(mode: 'link' | 'signin') {
    setBusy(true);
    setError(null);
    const result = await startGoogle(mode, here);
    if (!result.ok) {
      setBusy(false);
      setError('구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.');
    }
  }

  function connect() {
    setError(null);
    startTransition(async () => {
      const result = await connectFriendAction(token);
      if (!result.ok) return setError(result.message);
      setLeaving(true);
      router.push('/friends');
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {state === 'guest' && (
        <>
          <p className="m-0 text-center text-[15px] leading-[1.7] text-moon">
            네 사주를 열면 전체 궁합이 열려.
            <br />
            <span className="text-[13px] text-mist">사주를 펼치고 로그인하면 {senderName}의 실에 이을 수 있어.</span>
          </p>
          <PrimaryLink href="/start">내 사주 펼쳐 보기</PrimaryLink>
          <button type="button" onClick={() => void google('signin')} disabled={busy} aria-busy={busy || undefined} className={linkClass}>
            {busy ? '구글로 가는 중…' : '이미 가입했어? 구글로 들어가기'}
          </button>
        </>
      )}

      {state === 'needs-login' && loginResult !== 'exists' && (
        <>
          <PrimaryButton type="button" onClick={() => void google('link')} busy={busy}>
            {busy ? '구글로 가는 중' : '로그인하고 실 잇기'}
          </PrimaryButton>
          <p className="m-0 text-center text-[13px] text-mist">구글로 로그인하면 네 사주가 계정에 남고, 이 실을 이을 수 있어.</p>
        </>
      )}

      {state === 'needs-login' && loginResult === 'exists' && (
        <div className="flex flex-col gap-3" role="alert">
          <p className="m-0 text-center text-[15px] text-thread-soft">
            그 구글 계정에는 이미 다른 사주가 있어. 그 계정으로 들어가면 예전 사주로 실을 다시 재게 돼.
          </p>
          <PrimaryButton type="button" onClick={() => void google('signin')} busy={busy}>
            {busy ? '구글로 가는 중' : '그 계정으로 들어가기'}
          </PrimaryButton>
        </div>
      )}

      {state === 'can-connect' && (
        <>
          <PrimaryButton type="button" onClick={connect} busy={pending || leaving}>
            {pending || leaving ? '실을 잇는 중' : '붉은 실 잇기'}
          </PrimaryButton>
          <p className="m-0 text-center text-[13px] leading-[1.6] text-mist">
            이으면 {senderName}의 목록에 네 별명과 일간, 둘의 점수가 보여. 생년월일은 보이지 않아.
          </p>
        </>
      )}

      {state === 'connected' && (
        <>
          <p className="m-0 text-center text-[15px] text-moon">이미 이어진 실이야.</p>
          <PrimaryLink href="/friends">내 사람들 보기</PrimaryLink>
        </>
      )}

      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}
    </div>
  );
}
