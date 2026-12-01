'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PreviewChapterResponse } from '@/app/api/preview/chapter/route';
import { PillarScrolls } from '@/components/PillarScrolls';
import { ChapterHeading, PrimaryButton, WolhaLine } from '@/components/ui';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import { CHAPTERS, FREE_CHAPTER_NOS } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';
import { loadStartSession, saveStartSession, type StartSession } from '@/lib/start-session';

const ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' } as const;

type Chapters = Record<number, ChapterContent>;

/** 글이 오기 전에 자리를 잡아 두는 줄 */
function WritingLines({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-live="polite">
      <p className="m-0 text-sm text-brass">{label}</p>
      <div className="flex flex-col gap-2.5" aria-hidden="true">
        <span className="writing-line h-3 w-full rounded-full bg-moon/10" />
        <span className="writing-line h-3 w-[92%] rounded-full bg-moon/10" />
        <span className="writing-line h-3 w-[68%] rounded-full bg-moon/10" />
      </div>
    </div>
  );
}

function Paragraphs({ items }: { items: string[] }) {
  return (
    <div className="rise flex flex-col gap-4">
      {items.map((p) => (
        <p key={p} className="m-0 text-base leading-[1.85] text-moon/90">
          {p}
        </p>
      ))}
    </div>
  );
}

export function PreviewView() {
  const router = useRouter();
  const [session, setSession] = useState<StartSession | null>(null);
  const [chapters, setChapters] = useState<Chapters>({});
  const [writing, setWriting] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const started = useRef(false);

  const write = useCallback(async (current: StartSession, done: Chapters) => {
    setError(null);
    let acc = done;
    for (const chapterNo of FREE_CHAPTER_NOS) {
      if (acc[chapterNo]) continue;
      setWriting(chapterNo);
      let result: PreviewChapterResponse;
      try {
        const response = await fetch('/api/preview/chapter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ form: current.form, chapterNo }),
        });
        result = (await response.json()) as PreviewChapterResponse;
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
      // 다시 열어도 새로 쓰지 않도록 탭에 남겨 둔다
      saveStartSession({ ...current, chapters: acc });
    }
    setWriting(null);
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const loaded = loadStartSession();
    if (!loaded) {
      router.replace('/start');
      return;
    }
    setSession(loaded);
    setChapters(loaded.chapters ?? {});
    void write(loaded, loaded.chapters ?? {});
  }, [router, write]);

  if (!session) return <main className="min-h-dvh" aria-busy="true" />;

  const { nickname, chart } = session.result;
  const dm = chart.dayMaster;
  const prologue = chapters[0];
  const self = chapters[1];
  const allDone = FREE_CHAPTER_NOS.every((no) => chapters[no]);
  const locked = CHAPTERS.filter((c) => !c.free);

  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-7">
      <ChapterHeading mark="서 序" title="프롤로그" />

      {prologue ? (
        <div className="rise flex flex-col gap-6">
          <WolhaLine face={prologue.face}>{prologue.opening}</WolhaLine>
          <p className="m-0 text-center font-display text-[24px] leading-[1.4] text-moon">{prologue.headline}</p>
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
            <PrimaryButton type="button" onClick={() => void write(session, chapters)}>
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
        {allDone && (
          <>
            <PrimaryButton type="button" disabled>
              남은 여덟 장 펼치기
            </PrimaryButton>
            <p className="m-0 text-center text-[13px] text-mist">나머지 이야기는 곧 열려</p>
          </>
        )}
        <Link href="/start" className="text-center text-[15px] text-brass underline underline-offset-4">
          다시 입력하기
        </Link>
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
