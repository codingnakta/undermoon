'use client';

import { useState, useSyncExternalStore, useTransition } from 'react';
import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { INVITE_TTL_DAYS } from '@/config/app';
import { createInviteAction } from './actions';

export interface InviteLink {
  token: string;
  expiresAt: string;
}

/** 브라우저에서만 알 수 있는 값. 서버에서 그릴 때는 비워 두고, 화면이 뜬 뒤에 채운다 */
const noSubscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(noSubscribe, () => window.location.origin, () => '');
const useCanShare = () => useSyncExternalStore(noSubscribe, () => typeof navigator.share === 'function', () => false);

const expiryText = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric' }).format(new Date(iso));

/** 초대 링크 만들기와 보내기. 아직 살아 있는 링크가 있으면 처음부터 보여 준다 */
export function InviteBox({ initial, dayMasterLabel }: { initial: InviteLink | null; dayMasterLabel: string }) {
  const [invite, setInvite] = useState<InviteLink | null>(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin = useOrigin();
  const canShare = useCanShare();
  const url = invite ? `${origin}/invite/${invite.token}` : '';

  function create() {
    setError(null);
    startTransition(async () => {
      const result = await createInviteAction();
      if (!result.ok) return setError(result.message);
      setInvite({ token: result.token, expiresAt: result.expiresAt });
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('복사하지 못했어. 주소를 길게 눌러 복사해 줘.');
    }
  }

  async function share() {
    try {
      await navigator.share({ title: '월하가 붉은 실을 보냈어', text: '우리 사이의 실이 몇 가닥인지 봐 줄래?', url });
    } catch {
      // 공유 창을 그냥 닫은 경우
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-[18px] border border-brass/60 px-5 py-5" aria-label="붉은 실 보내기">
      <div className="flex flex-col gap-1.5">
        <h2 className="m-0 font-display text-[20px] font-normal text-moon">붉은 실 보내기</h2>
        <p className="m-0 text-[13px] leading-[1.65] text-mist">
          링크를 받은 사람은 가입 없이 둘의 점수를 볼 수 있어. 받은 사람에게는 네 별명과 일간({dayMasterLabel})이 보여.
        </p>
      </div>

      {invite ? (
        <>
          <p className="m-0 break-all rounded-[10px] bg-ground-deep px-3.5 py-3 text-[13px] leading-[1.5] text-moon select-all">
            {url}
          </p>
          <div className="flex gap-2">
            <SecondaryButton type="button" onClick={() => void copy()}>
              {copied ? '복사했어' : '주소 복사'}
            </SecondaryButton>
            {canShare && (
              <SecondaryButton type="button" onClick={() => void share()}>
                보내기
              </SecondaryButton>
            )}
          </div>
          <p className="m-0 text-center text-[13px] text-mist">
            이 실은 {expiryText(invite.expiresAt)}까지 이을 수 있어.
          </p>
        </>
      ) : (
        <>
          <PrimaryButton type="button" onClick={create} disabled={pending}>
            {pending ? '실을 꺼내는 중' : '보낼 실 꺼내기'}
          </PrimaryButton>
          <p className="m-0 text-center text-[13px] text-mist">링크는 {INVITE_TTL_DAYS}일 동안 살아 있어.</p>
        </>
      )}

      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}
    </section>
  );
}
