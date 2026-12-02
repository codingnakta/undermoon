'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterResponse } from '@/app/api/report/chapter/route';
import type { UnlockResponse } from '@/app/api/report/unlock/route';
import { PillarScrolls } from '@/components/PillarScrolls';
import { Headline, Paragraphs, WritingLines } from '@/components/report-parts';
import { PendingInvites } from '@/components/thread';
import { ChapterHeading, PrimaryButton, WolhaLine } from '@/components/ui';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import type { PersonCard } from '@/lib/data/friends';
import type { MyReport } from '@/lib/data/report';
import { CHAPTERS, FREE_CHAPTER_NOS } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { PayBox, type PaymentInfo } from './PayBox';

const ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' } as const;

type Chapters = Record<number, ChapterContent>;

const linkClass =
  'cursor-pointer border-0 bg-transparent p-0 text-center font-[inherit] text-[15px] text-brass underline underline-offset-4';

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
  const [chapters, setChapters] = useState<Chapters>(report.chapters);
  const [writing, setWriting] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  /** 누른 버튼. 다음 화면이 뜰 때까지 그 버튼에 도는 표시를 두고 나머지도 잠근다 */
  const [busy, setBusyKind] = useState<'google' | 'unlock' | 'leave' | 'write' | null>(null);
  const started = useRef(false);

  const write = useCallback(async (done: Chapters) => {
    setError(null);
    let acc = done;
    for (const chapterNo of FREE_CHAPTER_NOS) {
      if (acc[chapterNo]) continue;
      setWriting(chapterNo);
      let result: ChapterResponse;
      try {
        const response = await fetch('/api/report/chapter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chapterNo }),
        });
        result = (await response.json()) as ChapterResponse;
      } catch {
        result = { ok: false, message: '연결이 끊겼어. 한 번 더 해 볼까.', retryable: true };
      }
      if (!result.ok) {
        setWriting(null);
        setError(result);
        return;
      }
      acc = { ...acc, [chapterNo]: result.content };
      setChapters(acc);
    }
    setWriting(null);
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void write(report.chapters);
  }, [report.chapters, write]);

  // 돌아오는 주소는 Supabase의 Redirect URLs에 등록한 것과 글자까지 같아야 한다.
  // 그래서 뒤에 아무것도 붙이지 않는다 (콜백은 기본으로 /report/preview로 보낸다).
  const callbackUrl = () => `${window.location.origin}/auth/callback`;

  /** 익명 계정에 구글 계정을 이어 붙인다. 지금까지의 사주와 글이 그대로 남는다 */
  async function linkGoogle() {
    setBusyKind('google');
    const { error: linkError } = await getBrowserSupabase().auth.linkIdentity({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (linkError) {
      setBusyKind(null);
      setError({ message: '구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.', retryable: false });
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
      setError({ message: '구글 로그인을 열지 못했어. 잠시 뒤에 다시 해 줘.', retryable: false });
    }
  }

  /** 남은 여덟 장을 열고 전체 리포트로 간다 */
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
      setError({ message: result.message, retryable: false });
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
  const prologue = chapters[0];
  const self = chapters[1];
  const allDone = FREE_CHAPTER_NOS.every((no) => chapters[no]);
  const locked = CHAPTERS.filter((c) => !c.free);

  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-7">
      <PendingInvites items={pendingInvites} />

      <ChapterHeading mark="서 序" title="프롤로그" />

      {prologue ? (
        <div className="rise flex flex-col gap-6">
          <WolhaLine face={prologue.face}>{prologue.opening}</WolhaLine>
          <Headline>{prologue.headline}</Headline>
        </div>
      ) : (
        <WolhaLine face="serious">잠깐만, {nickname}. 네 글자를 읽는 중이야.</WolhaLine>
      )}

      <PillarScrolls chart={chart} />

      {chart.notes.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-brass">
          {chart.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {prologue ? <Paragraphs items={prologue.paragraphs} /> : writing === 0 && <WritingLines label="월하가 프롤로그를 쓰는 중" />}

      <ChapterHeading mark="일 一" title="나라는 사람" />

      {self && <WolhaLine face={self.face}>{self.opening}</WolhaLine>}

      <div className="flex flex-col items-center gap-[18px]">
        <div className="moon flex size-[188px] items-center justify-center rounded-full">
          <Image
            src={ASSETS.ilgan(dm.key)}
            alt={`${dm.label}의 문양, ${ILGAN_EMBLEM[dm.key] ?? ''}`}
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
          {self && <p className="rise m-0 text-base leading-[1.6] text-moon">{self.headline}</p>}
        </div>
      </div>

      {self ? (
        <>
          <Paragraphs items={self.paragraphs} />
          <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
            {self.keywords.map((k, i) => (
              <li
                key={k}
                className={`rounded-full border px-3.5 py-1.5 text-sm ${
                  i === self.keywords.length - 1 ? 'border-thread-soft text-thread-soft' : 'border-brass text-moon'
                }`}
              >
                {k}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-y border-moon/15 py-3.5 text-sm">
            <span className="text-mist">오행 구성의 희귀도</span>
            <span className="text-moon">{chart.rarity.label}</span>
          </div>
        </>
      ) : (
        writing !== null && (
          <WritingLines label={writing === 1 ? '월하가 「나라는 사람」을 쓰는 중' : '프롤로그 다음에 이어서 쓸게'} />
        )
      )}

      {error && (
        <div className="flex flex-col gap-3" role="alert">
          <p className="m-0 text-center text-[15px] text-thread-soft">{error.message}</p>
          {error.retryable && (
            <PrimaryButton type="button" onClick={() => void write(chapters)}>
              다시 쓰기
            </PrimaryButton>
          )}
        </div>
      )}

      {allDone && (
        <div className="rise flex flex-col gap-0">
          <div className="changsal" aria-hidden="true" />
          <div className="flex items-baseline justify-between pb-1.5 pt-3">
            <h2 className="m-0 font-display text-lg font-normal tracking-[2px] text-brass">남은 이야기</h2>
            <span className="text-[13px] text-mist">여덟 장</span>
          </div>
          <ul className="m-0 list-none p-0">
            {locked.map((c) => (
              <li key={c.no} className="flex justify-between border-b border-moon/15 px-0.5 py-[11px] text-[15px] text-mist">
                <span>
                  <span className="inline-block w-[30px] font-hanja text-brass">{c.mark}</span>
                  {c.title}
                </span>
                <span className="text-xs">잠김</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 pt-2">
        {allDone && report.isAnonymous && loginResult !== 'exists' && (
          <>
            <PrimaryButton type="button" onClick={() => void linkGoogle()} busy={busy === 'google'} disabled={busy !== null}>
              {busy === 'google' ? '구글로 가는 중' : '구글로 이어서 보기'}
            </PrimaryButton>
            <p className="m-0 text-center text-[13px] text-mist">
              로그인하면 이 사주가 네 계정에 남고, 남은 여덟 장을 열 수 있어.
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

        {allDone && !report.isAnonymous && payment.price === 0 && (
          <>
            <PrimaryButton type="button" onClick={() => void unlock()} busy={busy === 'unlock'} disabled={busy !== null}>
              {busy === 'unlock' ? '여는 중' : '남은 여덟 장 펼치기'}
            </PrimaryButton>
            <p className="m-0 text-center text-[13px] text-mist">여덟 장을 다 쓰는 데 2~3분쯤 걸려.</p>
          </>
        )}

        {/* 가격이 정해져 있으면 결제를 거쳐 연다 */}
        {allDone && !report.isAnonymous && payment.price > 0 && <PayBox payment={payment} returned={paidReturn} />}

        <button type="button" onClick={() => void leave()} disabled={busy !== null} aria-busy={busy === 'leave' || undefined} className={linkClass}>
          {busy === 'leave' ? '나가는 중…' : report.isAnonymous ? '다른 생년월일로 다시 보기' : '로그아웃'}
        </button>
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
