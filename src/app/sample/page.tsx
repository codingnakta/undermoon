/**
 * 풀이 견본. 결제 전에 풀이가 어떤 글인지 볼 수 있게 한다.
 *
 * 무료로 쓰는 장이 없어서(결제 전에는 모델을 부르지 않는다), 미리 써 둔 견본 두 장을 보여 준다.
 * 지어낸 견본 인물의 사주로 쓴 글이고, 누구의 실제 풀이도 아니다.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/legal';
import { PillarScrolls } from '@/components/PillarScrolls';
import { Headline, Paragraphs } from '@/components/report-parts';
import { ChapterHeading, PrimaryLink, TopBar, WolhaLine } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { toChartView } from '@/lib/chart-view';
import { SAMPLE_CHAPTERS } from '@/lib/report/sample';
import { calculateSaju } from '@/lib/saju';

export const metadata: Metadata = { title: `풀이 견본 · ${APP_NAME}` };

/** 견본 인물: 지어낸 사람이다 */
const SAMPLE_CHART = toChartView(
  calculateSaju({ year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' }),
);

export default function SamplePage() {
  const prologue = SAMPLE_CHAPTERS[0]!;
  const self = SAMPLE_CHAPTERS[1]!;
  return (
    <main className="flex flex-col gap-8 px-6 pb-12 pt-6">
      <TopBar
        right={
          <Link href="/report/preview" className="text-brass underline underline-offset-4">
            내 사주로
          </Link>
        }
      />

      <p className="m-0 rounded-[12px] border border-brass/50 px-4 py-3 text-[14px] leading-[1.7] text-moon">
        견본입니다. 지어낸 인물 &quot;지안&quot;의 사주로 쓴 열 장 가운데 앞의 두 장입니다. 실제 풀이는 입력하신 사주로 새로 쓰며, 여덟 장이 더 이어지고
        인연의 초상 두 장이 함께 걸립니다.
      </p>

      <section className="flex flex-col gap-7" aria-label="프롤로그 견본">
        <ChapterHeading mark="서 序" title="프롤로그" />
        <div className="flex flex-col gap-6">
          <WolhaLine face={prologue.face}>{prologue.opening}</WolhaLine>
          <Headline>{prologue.headline}</Headline>
        </div>
        <PillarScrolls chart={SAMPLE_CHART} />
        <Paragraphs items={prologue.paragraphs} />
      </section>

      <section className="flex flex-col gap-7" aria-label="나라는 사람 견본">
        <ChapterHeading mark="일 一" title="나라는 사람" />
        <div className="flex flex-col gap-6">
          <WolhaLine face={self.face}>{self.opening}</WolhaLine>
          <Headline>{self.headline}</Headline>
        </div>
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
      </section>

      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <p className="m-0 pt-2 text-center text-[15px] leading-[1.7] text-moon">
          네 사주로는 어떤 이야기가 나올까.
        </p>
        <PrimaryLink href="/report/preview">내 사주 펼치러 가기</PrimaryLink>
      </div>
      <SiteFooter />
    </main>
  );
}
