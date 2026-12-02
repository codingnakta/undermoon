'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { UnlockResponse } from '@/app/api/report/unlock/route';
import { SiteFooter } from '@/components/legal';
import { PillarScrolls } from '@/components/PillarScrolls';
import { PendingInvites } from '@/components/thread';
import { ChapterHeading, PrimaryButton, SecondaryLink, WolhaLine } from '@/components/ui';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import type { PersonCard } from '@/lib/data/friends';
import type { MyReport } from '@/lib/data/report';
import { CHAPTERS } from '@/lib/report/chapters';
import { buildTeasers } from '@/lib/report/teasers';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { PayBox, type PaymentInfo } from './PayBox';

const ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' } as const;

const linkClass =
  'cursor-pointer border-0 bg-transparent p-0 text-center font-[inherit] text-[15px] text-brass underline underline-offset-4';

/**
 * 결제 전 화면. 코드가 계산한 것(여덟 글자, 일간, 희귀도)만 보여 준다.
 *
 * 여기서는 풀이 글을 쓰지 않는다. 풀이 열 장은 모두 결제한 뒤에 쓴다 (사용자 결정, 2026-12-02).
 * 그래서 결제하지 않는 방문자에게는 모델 비용이 들지 않는다. 풀이가 어떤 글인지는 견본(/sample)으로 보여 준다.
 */
export function PreviewView({ report, loginResult, pendingInvites = [], payment = { price: 0, ready: false }, paidReturn = false }: {
  report: MyReport;
  loginResult: 'exists' | 'failed' | null;
  /** 맛보기는 봤지만 아직 잇지 않은 초대 */
  pendingInvites?: Array<{ token: string; sender: PersonCard }>;
  /** 가격과 결제 준비 여부. 가격이 0원이면 결제 없이 연다 */
  payment?: PaymentInfo;
  /** 결제 화면에서 막 돌아온 경우 */
  paidReturn?: boolean;
}) {
  const router = useRouter();
  /** 누른 버튼. 다음 화면이 뜰 때까지 그 버튼에 도는 표시를 두고 나머지도 잠근다 */
  const [busy, setBusyKind] = useState<'google' | 'unlock' | 'leave' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 돌아오는 주소는 Supabase의 Redirect URLs에 등록한 것과 글자까지 같아야 한다.
  // 그래서 뒤에 아무것도 붙이지 않는다 (콜백은 기본으로 /report/preview로 보낸다).
  const callbackUrl = () => `${window.location.origin}/auth/callback`;

  /** 익명 계정에 구글 계정을 이어 붙인다. 지금까지의 사주가 그대로 남는다 */
  async function linkGoogle() {
    setBusyKind('google');
    const { error: linkError } = await getBrowserSupabase().auth.linkIdentity({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (linkError) {
      setBusyKind(null);
      setError('구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.');
    }
  }

  /** 이미 가입한 구글 계정으로 들어간다 */
  async function signInGoogle() {
    setBusyKind('google');
    const { error: signInError } = await getBrowserSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (signInError) {
      setBusyKind(null);
      setError('구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.');
    }
  }

  /** 가격이 0원일 때: 결제 없이 풀이를 열고 풀이 화면으로 간다 */
  async function unlock() {
    setBusyKind('unlock');
    setError(null);
    let result: UnlockResponse;
    try {
      const response = await fetch('/api/report/unlock', { method: 'POST' });
      result = (await response.json()) as UnlockResponse;
    } catch {
      result = { ok: false, message: '연결이 끊겼어. 한 번 더 눌러 줘.' };
    }
    if (!result.ok) {
      setBusyKind(null);
      setError(result.message);
      return;
    }
    router.push('/report');
  }

  /** 지금 계정에서 나간다. 익명 계정이면 새 사주를 볼 수 있게 된다 */
  async function leave() {
    setBusyKind('leave');
    await getBrowserSupabase().auth.signOut();
    router.push('/start');
    router.refresh();
  }

  const { nickname, chart } = report;
  const dm = chart.dayMaster;
  const emblem = ILGAN_EMBLEM[dm.key] ?? '';
  // 각 장이 무엇을 말해 줄지 귀띔하는 한 줄. 계산된 값으로 만든 정해진 문장이다 (모델을 부르지 않는다)
  const teasers = buildTeasers({ chart, detail: report.detail, questions: report.questions });

  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-7">
      <PendingInvites items={pendingInvites} />

      <ChapterHeading mark="여덟 글자" title="네 사주" />

      <WolhaLine face="smirk">
        {nickname}, 네 여덟 글자를 뽑았어. 여기까지는 그냥 보여 줄게. 이 글자들이 무슨 말을 하는지는 펼쳐야 들을 수 있어.
      </WolhaLine>

      <PillarScrolls chart={chart} />

      {chart.notes.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-brass">
          {chart.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col items-center gap-[18px]">
        <div className="moon flex size-[188px] items-center justify-center rounded-full">
          <Image
            src={ASSETS.ilgan(dm.key)}
            alt={`${dm.label}의 문양, ${emblem}`}
            width={300}
            height={300}
            className={dm.key === 'im-su' ? 'size-[168px]' : 'size-[150px]'}
          />
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="text-xs tracking-[2px] text-mist">너의 일간</span>
          <p className="m-0 font-display text-[38px] leading-[1.1] text-moon">
            {dm.label}{' '}
            <span className="font-hanja text-[22px] font-semibold text-thread-soft">
              {dm.hanja}
              {ELEMENT_HANJA[dm.element]}
            </span>
          </p>
          {emblem && <p className="m-0 text-[15px] text-mist">문양은 {emblem}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between border-y border-moon/15 py-3.5 text-sm">
        <span className="text-mist">오행 구성의 희귀도</span>
        <span className="text-moon">{chart.rarity.label}</span>
      </div>

      <div className="flex flex-col gap-0">
        <div className="changsal" aria-hidden="true" />
        <div className="flex items-baseline justify-between pb-1.5 pt-3">
          <h2 className="m-0 font-display text-lg font-normal tracking-[2px] text-brass">펼치면 듣게 될 이야기</h2>
          <span className="text-[13px] text-mist">열 장 · 인연의 초상 두 장</span>
        </div>
        <ul className="m-0 list-none p-0">
          {CHAPTERS.map((c) => (
            <li key={c.no} className="flex flex-col gap-1.5 border-b border-moon/15 px-0.5 py-[11px]">
              <div className="flex justify-between text-[15px] text-mist">
                <span>
                  <span className="inline-block w-[30px] font-hanja text-brass">{c.mark}</span>
                  {c.title}
                </span>
                <span className="text-xs">잠김</span>
              </div>
              {teasers[c.no] && <p className="m-0 pl-[30px] text-[14.5px] leading-[1.7] text-moon">{teasers[c.no]}</p>}
            </li>
          ))}
        </ul>
        <div className="pt-4">
          <SecondaryLink href="/sample">풀이 견본 보기</SecondaryLink>
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-2">
        {report.isAnonymous && loginResult !== 'exists' && (
          <>
            <PrimaryButton type="button" onClick={() => void linkGoogle()} busy={busy === 'google'} disabled={busy !== null}>
              {busy === 'google' ? '구글로 가는 중' : '구글로 로그인하고 펼치기'}
            </PrimaryButton>
            <p className="m-0 text-center text-[13px] text-mist">
              로그인하면 이 사주가 네 계정에 남고, 풀이를 펼칠 수 있어.
            </p>
          </>
        )}

        {report.isAnonymous && loginResult === 'exists' && (
          <div className="flex flex-col gap-3" role="alert">
            <p className="m-0 text-center text-[15px] text-thread-soft">
              그 구글 계정에는 이미 다른 사주가 있어. 그 계정으로 들어가면 지금 보는 사주 대신 예전 사주가 열려.
            </p>
            <PrimaryButton type="button" onClick={() => void signInGoogle()} busy={busy === 'google'} disabled={busy !== null}>
              {busy === 'google' ? '구글로 가는 중' : '그 계정으로 들어가기'}
            </PrimaryButton>
          </div>
        )}

        {loginResult === 'failed' && (
          <p role="alert" className="m-0 text-center text-[15px] text-thread-soft">
            로그인을 마치지 못했어. 한 번 더 해 줘.
          </p>
        )}

        {!report.isAnonymous && payment.price === 0 && (
          <>
            <PrimaryButton type="button" onClick={() => void unlock()} busy={busy === 'unlock'} disabled={busy !== null}>
              {busy === 'unlock' ? '여는 중' : '사주 펼치기'}
            </PrimaryButton>
            <p className="m-0 text-center text-[13px] text-mist">열 장을 다 쓰는 데 3분쯤 걸려.</p>
          </>
        )}

        {!report.isAnonymous && (
          <p className="m-0 pb-1 text-center font-display text-[19px] leading-[1.5] text-moon">
            여기까지가 글자고, 이야기는 지금부터야.
          </p>
        )}

        {/* 가격이 정해져 있으면 결제를 거쳐 연다 */}
        {!report.isAnonymous && payment.price > 0 && <PayBox payment={payment} returned={paidReturn} />}

        {error && (
          <p role="alert" className="m-0 text-center text-[15px] text-thread-soft">
            {error}
          </p>
        )}

        <button type="button" onClick={() => void leave()} disabled={busy !== null} aria-busy={busy === 'leave' || undefined} className={linkClass}>
          {busy === 'leave' ? '나가는 중…' : report.isAnonymous ? '다른 생년월일로 다시 보기' : '로그아웃'}
        </button>
        <SiteFooter />
      </div>
    </main>
  );
}
