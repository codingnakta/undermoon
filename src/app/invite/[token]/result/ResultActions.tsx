'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { connectFriendAction } from '@/app/friends/actions';
import { PrimaryButton, PrimaryLink, SecondaryLink } from '@/components/ui';
import { startGoogle } from '@/lib/auth-client';

/**
 * 궁합 맛보기 아래의 갈림길.
 *  - needs-login: 아직 익명 계정이다 → 구글 로그인을 하면 바로 이어진다
 *  - can-connect: 로그인했다 → 붉은 실 잇기
 *  - connected: 이미 이어진 사이
 * 자기 사주는 펼치지 않았어도 이을 수 있다. 펼치는 길은 따로 보여 준다.
 */
export type ResultState = 'needs-login' | 'can-connect' | 'connected';

/** "로그인하고 실 잇기"를 누른 사람은 로그인에서 돌아오면 다시 누르지 않아도 이어 준다 */
const CONNECT_AFTER_LOGIN = 'wolha_connect_after_login';

function wantsConnect(token: string): boolean {
  try {
    return sessionStorage.getItem(CONNECT_AFTER_LOGIN) === token;
  } catch {
    return false;
  }
}

function rememberConnect(token: string | null) {
  try {
    if (token) sessionStorage.setItem(CONNECT_AFTER_LOGIN, token);
    else sessionStorage.removeItem(CONNECT_AFTER_LOGIN);
  } catch {
    // 저장소를 쓸 수 없는 브라우저에서는 돌아온 뒤 버튼을 한 번 더 누르면 된다
  }
}

export function ResultActions({ token, state, hasReport, senderName, loginResult }: {
  token: string;
  state: ResultState;
  /** 자기 사주를 이미 펼친 사람인지 */
  hasReport: boolean;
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
    rememberConnect(token);
    const result = await startGoogle(mode, here);
    if (!result.ok) {
      setBusy(false);
      rememberConnect(null);
      setError('구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.');
    }
  }

  function connect() {
    setError(null);
    rememberConnect(null);
    startTransition(async () => {
      const result = await connectFriendAction(token);
      if (!result.ok) return setError(result.message);
      setLeaving(true);
      router.push('/friends');
    });
  }

  // 로그인에서 막 돌아온 경우: 누르려던 것을 이어서 해 준다
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || state !== 'can-connect' || !wantsConnect(token)) return;
    resumed.current = true;
    connect();
    // 처음 한 번만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connecting = pending || leaving;

  return (
    <div className="flex flex-col gap-3">
      {state === 'needs-login' && loginResult !== 'exists' && (
        <>
          <PrimaryButton type="button" onClick={() => void google('link')} busy={busy}>
            {busy ? '구글로 가는 중' : '로그인하고 실 잇기'}
          </PrimaryButton>
          <p className="m-0 text-center text-[13px] leading-[1.6] text-mist">
            구글로 로그인하면 바로 {senderName}의 실에 이어져. 서로의 목록에 별명과 일간, 둘의 점수가 보이고 생년월일은 보이지 않아.
          </p>
        </>
      )}

      {state === 'needs-login' && loginResult === 'exists' && (
        <div className="flex flex-col gap-3" role="alert">
          <p className="m-0 text-center text-[15px] text-thread-soft">
            그 구글 계정은 이미 가입돼 있어. 그 계정으로 들어가서 이어 줄게.
          </p>
          <PrimaryButton type="button" onClick={() => void google('signin')} busy={busy}>
            {busy ? '구글로 가는 중' : '그 계정으로 들어가기'}
          </PrimaryButton>
        </div>
      )}

      {state === 'can-connect' && (
        <>
          <PrimaryButton type="button" onClick={connect} busy={connecting}>
            {connecting ? '실을 잇는 중' : '붉은 실 잇기'}
          </PrimaryButton>
          <p className="m-0 text-center text-[13px] leading-[1.6] text-mist">
            이으면 서로의 목록에 별명과 일간, 둘의 점수가 보여. 생년월일은 보이지 않아.
          </p>
        </>
      )}

      {state === 'connected' && (
        <>
          <p className="m-0 text-center text-[15px] text-moon">{senderName}의 실에 이어졌어.</p>
          <PrimaryLink href="/friends">내 사람들 보기</PrimaryLink>
        </>
      )}

      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}

      {!hasReport && (
        <div className="mt-3 flex flex-col gap-3 border-t border-moon/15 pt-5">
          <p className="m-0 text-center text-[15px] leading-[1.7] text-moon">
            네 사주를 열면 전체 궁합이 열려.
            <br />
            <span className="text-[13px] text-mist">방금 적은 별명과 생년월일은 다시 묻지 않을게.</span>
          </p>
          <SecondaryLink href="/start">내 사주 펼쳐 보기</SecondaryLink>
        </div>
      )}
    </div>
  );
}
