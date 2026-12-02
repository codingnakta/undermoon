'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CompatReportResponse } from '@/app/api/compat/report/route';
import { Headline, Paragraphs, WritingLines } from '@/components/report-parts';
import { ShareCard } from '@/components/ShareCard';
import { ElementExchange, EmblemMoon, ThreadPair } from '@/components/thread';
import { ChapterHeading, PrimaryButton, PrimaryLink, SecondaryLink, TopBar, WolhaLine } from '@/components/ui';
import { ASSETS, type WolhaFace } from '@/lib/assets';
import { relationLabel } from '@/lib/compat/one-liner';
import type { CompatReportContent } from '@/lib/compat/schema';
import type { CompatPageData } from '@/lib/data/compat';
import { josa } from '@/lib/josa';

/** 실 가닥 수에 맞는 월하의 표정 */
const FACE_BY_STRANDS: Record<CompatPageData['strands'], WolhaFace> = {
  5: 'surprised', 4: 'warm', 3: 'smirk', 2: 'serious', 1: 'worried',
};

/** 잠겨 있을 때 보여 주는 목차 */
const LOCKED_SECTIONS = [
  { mark: '二', title: '두 기운의 만남' },
  { mark: '三', title: '관계별 풀이' },
  { mark: '四', title: '서로 조심할 것' },
];

/** 상대의 화면이 먼저 쓰기 시작했을 때 다시 물어보는 간격과 횟수 */
const POLL_MS = 10000;
const POLL_LIMIT = 18;

async function requestReport(friendshipId: string): Promise<CompatReportResponse> {
  try {
    const response = await fetch('/api/compat/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ friendshipId }),
    });
    return (await response.json()) as CompatReportResponse;
  } catch {
    return { ok: false, message: '연결이 끊겼어. 한 번 더 해 볼까.', retryable: true };
  }
}

/**
 * 궁합 풀이. 붉은 실(점수, 가닥 수, 한 줄 평)은 언제나 보이고,
 * 나머지 세 섹션은 두 사람이 모두 자기 풀이를 연 뒤에만 보인다.
 */
export function CompatView({ data, generate = true, shareSrc }: {
  data: CompatPageData;
  /** false면 글을 쓰러 가지 않는다 (견본 화면용) */
  generate?: boolean;
  /** 공유 카드를 만들어 주는 주소 (견본 화면은 견본 카드 주소를 넘긴다) */
  shareSrc?: string;
}) {
  const [report, setReport] = useState<CompatReportContent | null>(data.report);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const started = useRef(false);

  const write = useCallback(async () => {
    setError(null);
    setWriting(true);
    for (let i = 0; i <= POLL_LIMIT; i++) {
      const result = await requestReport(data.friendshipId);
      if (result.ok) {
        setReport(result.content);
        setWriting(false);
        return;
      }
      if (!result.inProgress) {
        setWriting(false);
        setError(result);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    setWriting(false);
    setError({ message: '생각보다 오래 걸리네. 조금 뒤에 다시 열어 줘.', retryable: true });
  }, [data.friendshipId]);

  const open = data.access === 'open';
  useEffect(() => {
    if (!generate || !open || data.report || started.current) return;
    started.current = true;
    void write();
  }, [generate, open, data.report, write]);

  const { first, second } = data;
  const [me, other] = data.viewer === 'first' ? [first, second] : [second, first];
  const showWriting = open && !report && (writing || !generate);

  return (
    <main className="flex flex-col gap-10 px-6 pb-12 pt-6">
      <TopBar
        right={
          <Link href="/friends" className="text-brass underline underline-offset-4">
            내 사람들
          </Link>
        }
      />

      <div className="relative -mx-6 -mb-4 h-[236px] overflow-hidden">
        <Image
          src={ASSETS.pose('thread')}
          alt="두 손으로 붉은 실을 펼쳐 든 월하"
          width={724}
          height={543}
          priority
          className="absolute left-1/2 top-0 h-[260px] w-auto max-w-none -translate-x-1/2"
        />
        <div className="night-fade absolute inset-0" aria-hidden="true" />
      </div>

      <section className="flex flex-col gap-8" aria-label="붉은 실">
        <ChapterHeading mark="일 一 · 붉은 실" title={relationLabel(data.relation)} />
        <div className="rise pt-2">
          <ThreadPair left={first} right={second} score={data.score} strands={data.strands} />
        </div>
        <WolhaLine face={FACE_BY_STRANDS[data.strands]}>{data.oneLiner}</WolhaLine>
        {data.access !== 'not-connected' && (
          <div className="flex flex-col gap-2">
            <ShareCard
              src={shareSrc ?? `/api/share/pair?f=${data.friendshipId}`}
              filename="wolha-thread.png"
              alt={`${first.nickname}와 ${second.nickname}의 공유 카드. ${data.score}점, 붉은 실 ${data.strands}가닥. ${data.oneLiner}`}
            />
            <p className="m-0 text-center text-[13px] text-mist">두 사람의 별명과 일간, 점수, 한 줄 평만 담겨.</p>
          </div>
        )}
      </section>

      {open && report && (
        <>
          <section className="flex flex-col gap-7" aria-label="두 기운의 만남">
            <ChapterHeading mark="이 二" title="두 기운의 만남" />
            <div className="rise flex flex-col gap-6">
              <WolhaLine face={report.face}>{report.opening}</WolhaLine>
              <Headline>{report.meeting.headline}</Headline>
            </div>
            <ElementExchange first={first.nickname} second={second.nickname} gifts={report.gifts} />
            <Paragraphs items={report.meeting.paragraphs} />
          </section>

          <section className="flex flex-col gap-7" aria-label="관계별 풀이">
            <ChapterHeading mark="삼 三" title={`${relationLabel(data.relation)} 사이의 둘`} />
            <Headline>{report.relation.headline}</Headline>
            <Paragraphs items={report.relation.paragraphs} />
          </section>

          <section className="flex flex-col gap-7" aria-label="서로 조심할 것">
            <ChapterHeading mark="사 四" title="서로 조심할 것" />
            <Headline>{report.caution.headline}</Headline>
            <div className="rise flex flex-col gap-4">
              {[first, second].map((person, i) => (
                <div key={i} className="flex flex-col gap-3 rounded-[16px] border border-brass/50 px-4 py-4">
                  <div className="flex items-center gap-3">
                    <EmblemMoon person={person} size={44} />
                    <span className="font-display text-[18px] text-moon">{josa(person.nickname, '이/가')} 조심할 것</span>
                  </div>
                  <p className="m-0 text-base leading-[1.85] text-moon/90">{report.caution.paragraphs[i]}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {showWriting && (
        <section className="flex flex-col gap-5" aria-label="쓰는 중">
          <div className="changsal" aria-hidden="true" />
          <WolhaLine face="serious">잠깐만. 둘의 실을 한 가닥씩 짚어 보는 중이야.</WolhaLine>
          <WritingLines label="월하가 둘의 궁합을 쓰는 중 (1~2분쯤 걸려)" />
        </section>
      )}

      {error && (
        <div className="flex flex-col gap-3" role="alert">
          <p className="m-0 text-center text-[15px] text-thread-soft">{error.message}</p>
          {error.retryable && (
            <PrimaryButton type="button" onClick={() => void write()}>
              다시 쓰기
            </PrimaryButton>
          )}
        </div>
      )}

      {!open && (
        <section className="flex flex-col gap-6" aria-label="잠긴 풀이">
          <div className="flex flex-col gap-0">
            <div className="changsal" aria-hidden="true" />
            <div className="flex items-baseline justify-between pb-1.5 pt-3">
              <h2 className="m-0 font-display text-lg font-normal tracking-[2px] text-brass">남은 이야기</h2>
              <span className="text-[13px] text-mist">세 장</span>
            </div>
            <ul className="m-0 list-none p-0">
              {LOCKED_SECTIONS.map((s) => (
                <li key={s.mark} className="flex justify-between border-b border-moon/15 px-0.5 py-[11px] text-[15px] text-mist">
                  <span>
                    <span className="inline-block w-[30px] font-hanja text-brass">{s.mark}</span>
                    {s.title}
                  </span>
                  <span className="text-xs">잠김</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <p className="m-0 text-center text-[15px] leading-[1.75] text-moon">
              둘의 궁합 전체는 두 사람이 모두 자기 풀이를 열어야 열려.
              <br />
              <span className="text-[13px] text-mist">
                {data.access === 'needs-other' && `${josa(other.nickname, '이/가')} 자기 풀이를 열면 여기서 바로 볼 수 있어.`}
                {data.access === 'needs-me' && `${josa(other.nickname, '은/는')} 이미 열었어. ${me.nickname}, 네 차례야.`}
                {data.access === 'needs-both' && '아직 둘 다 열지 않았어.'}
                {data.access === 'not-connected' && '아직 이어지지 않은 실이야.'}
              </span>
            </p>
            {(data.access === 'needs-me' || data.access === 'needs-both') && (
              <PrimaryLink href={data.viewerHasReport ? '/report/preview' : '/start'}>
                {data.viewerHasReport ? '내 풀이 열러 가기' : '내 사주 펼쳐 보기'}
              </PrimaryLink>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <div className="mt-3">
          <SecondaryLink href="/friends">내 사람들로 돌아가기</SecondaryLink>
        </div>
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
