'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterResponse } from '@/app/api/report/chapter/route';
import type { PortraitResponse } from '@/app/api/report/portrait/route';
import { DaeunTimeline, ElementDonut, LuckyBlock, MonthFlow } from '@/components/charts';
import { PillarScrolls } from '@/components/PillarScrolls';
import { ShareCard } from '@/components/ShareCard';
import { Headline, LetterPaper, Paragraphs, PortraitFrame, WritingLines } from '@/components/report-parts';
import { ChapterHeading, PrimaryButton, SecondaryLink, WolhaLine } from '@/components/ui';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import { Summary } from './Summary';
import type { MyReport } from '@/lib/data/report';
import { PORTRAIT_KINDS, type PortraitKind } from '@/lib/portrait/spec';
import { CHAPTERS, type ChapterDef } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';
import { getBrowserSupabase } from '@/lib/supabase/browser';

const ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' } as const;
const KOREAN_NUMBER = ['서', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
/** 첫 장으로 캐시를 만든 뒤 나머지를 동시에 몇 장씩 쓸지. 많이 올리면 API의 분당 한도에 걸린다 */
const PARALLEL = 2;
/** 실패한 장을 자동으로 다시 쓰기 전에 기다리는 시간 */
const RETRY_DELAY_MS = 8000;

/** 다른 요청이 그리는 중일 때 다시 물어보는 간격과 횟수 */
const PORTRAIT_POLL_MS = 10000;
const PORTRAIT_POLL_LIMIT = 9;

type Chapters = Record<number, ChapterContent>;
type ChapterError = { message: string; retryable: boolean };
type PortraitState = { url: string | null; status: 'drawing' | 'failed' | 'unavailable' | 'idle' };

async function requestPortrait(kind: PortraitKind): Promise<PortraitResponse & { status: number }> {
  try {
    const response = await fetch('/api/report/portrait', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    });
    return { ...((await response.json()) as PortraitResponse), status: response.status };
  } catch {
    return { ok: false, message: '연결이 끊겼어.', retryable: true, status: 0 };
  }
}

async function requestChapter(chapterNo: number): Promise<ChapterResponse> {
  try {
    const response = await fetch('/api/report/chapter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chapterNo }),
    });
    return (await response.json()) as ChapterResponse;
  } catch {
    return { ok: false, message: '연결이 끊겼어. 한 번 더 해 볼까.', retryable: true };
  }
}

/** 8장의 문단을 질문별로 묶는다. 문단 수가 질문 수의 배수가 아니면 하나씩 짝짓는다 */
function answerGroups(paragraphs: string[], questionCount: number): string[][] {
  const per = questionCount > 0 && paragraphs.length % questionCount === 0 ? paragraphs.length / questionCount : 1;
  const groups: string[][] = [];
  for (let i = 0; i < paragraphs.length; i += per) groups.push(paragraphs.slice(i, i + per));
  return groups;
}

function Keywords({ items, lastIsWeak }: { items: string[]; lastIsWeak?: boolean }) {
  if (items.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
      {items.map((k, i) => (
        <li
          key={k}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${
            lastIsWeak && i === items.length - 1 ? 'border-thread-soft text-thread-soft' : 'border-brass text-moon'
          }`}
        >
          {k}
        </li>
      ))}
    </ul>
  );
}

export function ReportView({ report, generate = true, shareSrc = '/api/share/solo' }: {
  report: MyReport;
  generate?: boolean;
  /** 공유 카드를 만들어 주는 주소 (견본 화면은 견본 카드 주소를 넘긴다) */
  shareSrc?: string;
}) {
  const router = useRouter();
  const [chapters, setChapters] = useState<Chapters>(report.chapters);
  const [leaving, setLeaving] = useState(false);
  const [writing, setWriting] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<number, ChapterError>>({});
  const [portraits, setPortraits] = useState<Record<PortraitKind, PortraitState>>(() => ({
    lover: { url: report.portraits?.lover.url ?? null, status: 'idle' },
    friend: { url: report.portraits?.friend.url ?? null, status: 'idle' },
  }));
  const started = useRef(false);

  /** 초상 한 장을 건다. 다른 요청이 이미 그리는 중이면 끝날 때까지 기다렸다가 받아 온다 */
  const draw = useCallback(async (kind: PortraitKind) => {
    setPortraits((prev) => ({ ...prev, [kind]: { url: null, status: 'drawing' } }));
    for (let attempt = 0; attempt <= PORTRAIT_POLL_LIMIT; attempt++) {
      const result = await requestPortrait(kind);
      if (result.ok) {
        setPortraits((prev) => ({ ...prev, [kind]: { url: result.url, status: 'idle' } }));
        return;
      }
      if (result.status !== 409) {
        // 원인 파악용. 화면에는 보이지 않는다
        console.warn(`[초상:${kind}] ${result.message}${result.reason ? ` (${result.reason})` : ''}`);
        setPortraits((prev) => ({ ...prev, [kind]: { url: null, status: result.retryable ? 'failed' : 'unavailable' } }));
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, PORTRAIT_POLL_MS));
    }
    setPortraits((prev) => ({ ...prev, [kind]: { url: null, status: 'failed' } }));
  }, []);

  const write = useCallback(async (missing: number[]) => {
    const queue = [...missing];
    const runOne = async (chapterNo: number) => {
      setWriting((prev) => new Set(prev).add(chapterNo));
      setErrors((prev) => {
        const { [chapterNo]: _removed, ...rest } = prev;
        return rest;
      });
      let result = await requestChapter(chapterNo);
      // 잠깐의 혼잡이나 규칙에 어긋난 글 때문에 실패했으면, 조금 쉬었다가 한 번 더 써 본다
      if (!result.ok && result.retryable) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        result = await requestChapter(chapterNo);
      }
      if (result.ok) setChapters((prev) => ({ ...prev, [chapterNo]: result.content }));
      else setErrors((prev) => ({ ...prev, [chapterNo]: result }));
      setWriting((prev) => {
        const next = new Set(prev);
        next.delete(chapterNo);
        return next;
      });
    };
    // 첫 장이 공통 자료를 캐시에 올린 뒤, 나머지는 몇 장씩 함께 쓴다
    const first = queue.shift();
    if (first !== undefined) await runOne(first);
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let next = queue.shift(); next !== undefined; next = queue.shift()) await runOne(next);
      }),
    );
  }, []);

  useEffect(() => {
    if (!generate || started.current) return;
    started.current = true;
    const missing = CHAPTERS.map((c) => c.no).filter((no) => !report.chapters[no]);
    if (missing.length > 0) void write(missing);
    // 초상은 글과 따로, 동시에 그린다
    for (const kind of PORTRAIT_KINDS) {
      if (report.portraits && !report.portraits[kind].url) void draw(kind);
    }
  }, [generate, report.chapters, report.portraits, write, draw]);

  async function leave() {
    setLeaving(true);
    await getBrowserSupabase().auth.signOut();
    router.push('/');
    router.refresh();
  }

  const { chart, detail, questions } = report;
  const dm = chart.dayMaster;
  const doneCount = CHAPTERS.filter((c) => chapters[c.no]).length;
  const inProgress = generate && doneCount < CHAPTERS.length && Object.keys(errors).length === 0;

  /** 글이 아직 없을 때 그 자리에 보여 줄 것 */
  const pending = (def: ChapterDef) => {
    const error = errors[def.no];
    if (error) {
      return (
        <div className="flex flex-col gap-3" role="alert">
          <p className="m-0 text-center text-[15px] text-thread-soft">{error.message}</p>
          {error.retryable && (
            <PrimaryButton type="button" onClick={() => void write([def.no])}>
              이 장 다시 쓰기
            </PrimaryButton>
          )}
        </div>
      );
    }
    return <WritingLines label={writing.has(def.no) ? `월하가 「${def.title}」을 쓰는 중` : '차례를 기다리는 중'} />;
  };

  const heading = (def: ChapterDef) => (
    <ChapterHeading mark={`${KOREAN_NUMBER[def.no]} ${def.mark}`} title={def.title} />
  );

  /** 대부분의 장: 대사 → 한 줄 → 그림 → 본문 */
  const standard = (no: number, visual?: React.ReactNode, after?: (c: ChapterContent) => React.ReactNode) => {
    const def = CHAPTERS[no]!;
    const c = chapters[no];
    return (
      <section key={no} className="flex flex-col gap-7" aria-label={def.title}>
        {heading(def)}
        {c && (
          <div className="rise flex flex-col gap-6">
            <WolhaLine face={c.face}>{c.opening}</WolhaLine>
            <Headline>{c.headline}</Headline>
          </div>
        )}
        {visual}
        {c ? <Paragraphs items={c.paragraphs} /> : pending(def)}
        {c && after?.(c)}
      </section>
    );
  };

  /** 초상이 걸리는 장: 대사 → 한 줄 → 앞 문단 → 초상 → 뒤 문단 */
  const withPortrait = (no: number, kind: PortraitKind, splitAt: number, after?: React.ReactNode) => {
    const def = CHAPTERS[no]!;
    const c = chapters[no];
    const view = report.portraits?.[kind];
    const frame = view && (
      <PortraitFrame
        title={view.title}
        nature={view.nature}
        url={portraits[kind].url}
        status={portraits[kind].status}
        onRetry={generate ? () => void draw(kind) : undefined}
      />
    );
    return (
      <section key={no} className="flex flex-col gap-7" aria-label={def.title}>
        {heading(def)}
        {c ? (
          <>
            <div className="rise flex flex-col gap-6">
              <WolhaLine face={c.face}>{c.opening}</WolhaLine>
              <Headline>{c.headline}</Headline>
            </div>
            <Paragraphs items={c.paragraphs.slice(0, splitAt)} />
            {frame}
            <Paragraphs items={c.paragraphs.slice(splitAt)} />
            {after}
          </>
        ) : (
          <>
            {frame}
            {pending(def)}
          </>
        )}
      </section>
    );
  };

  const self = chapters[1];
  const qna = chapters[8];
  const letter = chapters[9];

  return (
    <main className="flex flex-col gap-12 px-6 pb-12 pt-7">
      {inProgress && (
        <div
          className="sticky top-0 z-10 -mx-6 flex items-center justify-between border-b border-brass/40 bg-ground/95 px-6 py-3 text-sm backdrop-blur"
          role="status"
          aria-live="polite"
        >
          <span className="text-moon">월하가 남은 이야기를 쓰는 중</span>
          <span className="tabular-nums text-brass">
            {doneCount} / {CHAPTERS.length}장
          </span>
        </div>
      )}

      {standard(
        0,
        <>
          <PillarScrolls chart={chart} />
          {chart.notes.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-brass">
              {chart.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </>,
      )}

      <section className="flex flex-col gap-7" aria-label="나라는 사람">
        {heading(CHAPTERS[1]!)}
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
            {self && <p className="m-0 text-base leading-[1.6] text-moon">{self.headline}</p>}
          </div>
        </div>
        {self ? (
          <>
            <Paragraphs items={self.paragraphs} />
            <Keywords items={self.keywords} lastIsWeak />
            <div className="flex items-center justify-between border-y border-moon/15 py-3.5 text-sm">
              <span className="text-mist">오행 구성의 희귀도</span>
              <span className="text-moon">{chart.rarity.label}</span>
            </div>
          </>
        ) : (
          pending(CHAPTERS[1]!)
        )}
      </section>

      {standard(
        2,
        <ElementDonut elements={detail.elements} strengthLabel={detail.strength.label} dayMasterLabel={dm.label} />,
        () => <LuckyBlock lucky={detail.lucky} />,
      )}
      {standard(3, undefined, (c) => <Keywords items={c.keywords} />)}
      {withPortrait(4, 'lover', 3)}
      {withPortrait(
        5,
        'friend',
        2,
        <div className="flex flex-col gap-3 border-y border-moon/15 py-5">
          <p className="m-0 text-center text-[15px] leading-[1.7] text-moon">
            곁에 있는 그 사람과는 실이 몇 가닥일까.
            <br />
            <span className="text-[13px] text-mist">링크를 보내면 상대는 가입 없이 둘의 점수를 볼 수 있어.</span>
          </p>
          <SecondaryLink href="/friends">붉은 실 보내기</SecondaryLink>
        </div>,
      )}
      {standard(6, <DaeunTimeline daeun={detail.daeun} />)}
      {standard(7, <MonthFlow yearly={detail.yearly} />)}

      <section className="flex flex-col gap-7" aria-label="네가 물은 것">
        {heading(CHAPTERS[8]!)}
        {qna ? (
          <>
            <div className="rise flex flex-col gap-6">
              <WolhaLine face={qna.face}>{qna.opening}</WolhaLine>
              <Headline>{qna.headline}</Headline>
            </div>
            <div className="rise flex flex-col gap-7">
              {answerGroups(qna.paragraphs, questions.length).map((group, i) => (
                <div key={group[0]} className="flex flex-col gap-3">
                  {questions[i] && (
                    <p className="m-0 border-l-2 border-thread pl-3 font-display text-[18px] leading-[1.5] text-moon">
                      {questions[i]}
                    </p>
                  )}
                  {group.map((answer) => (
                    <p key={answer} className="m-0 text-base leading-[1.85] text-moon/90">
                      {answer}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          pending(CHAPTERS[8]!)
        )}
      </section>

      <section className="flex flex-col gap-7" aria-label="월하의 편지">
        {heading(CHAPTERS[9]!)}
        {letter ? (
          <div className="rise">
            <LetterPaper closing={letter.headline}>
              <p className="m-0 font-display text-[19px] text-ink">{letter.opening}</p>
              {letter.paragraphs.map((p) => (
                <p key={p} className="m-0 text-[15px] leading-[1.9] text-ink">
                  {p}
                </p>
              ))}
            </LetterPaper>
            {shareSrc && (
              <div className="mt-7 flex flex-col gap-2">
                <ShareCard
                  src={shareSrc}
                  filename="wolha-saju.png"
                  alt={`${report.nickname}의 공유 카드. 나는 ${dm.label}. ${self?.headline ?? ''}`}
                />
                <p className="m-0 text-center text-[13px] text-mist">별명과 일간, 한 줄 평만 담겨. 생년월일은 들어가지 않아.</p>
              </div>
            )}
          </div>
        ) : (
          pending(CHAPTERS[9]!)
        )}
      </section>

      {doneCount === CHAPTERS.length && (
        <Summary
          report={report}
          chapters={chapters}
          portraitUrls={{ lover: portraits.lover.url, friend: portraits.friend.url }}
        />
      )}

      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <div className="mt-3">
          <SecondaryLink href="/friends">내 사람들 보기</SecondaryLink>
        </div>
        <button
          type="button"
          onClick={() => void leave()}
          disabled={leaving}
          aria-busy={leaving || undefined}
          className="mt-3 cursor-pointer border-0 bg-transparent p-0 text-center font-[inherit] text-[15px] text-brass underline underline-offset-4"
        >
          {leaving ? '나가는 중…' : '로그아웃'}
        </button>
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
