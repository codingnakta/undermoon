/**
 * 갈무리: 풀이 전체를 한 장으로 줄여 보여 준다.
 *
 * 새로 글을 짓지 않는다. 각 장의 한 줄(headline)과 계산된 값만 모아서 보여 주므로
 * 앞에서 읽은 내용과 어긋날 일이 없고, 따로 비용도 들지 않는다.
 */
import Image from 'next/image';
import { ChapterHeading } from '@/components/ui';
import { ZoomableImage } from '@/components/ZoomableImage';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import type { MyReport } from '@/lib/data/report';
import type { PortraitKind } from '@/lib/portrait/spec';
import { CHAPTERS } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';
import type { Element } from '@/lib/saju';

const ELEMENT_KO: Record<Element, string> = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const names = (list: Element[]) => list.map((e) => ELEMENT_KO[e]).join(' · ') || '없음';

/** portrait가 있으면 그 칸의 오른쪽에 초상을 작게 건다 */
function Row({ label, children, portrait }: {
  label: string;
  children: React.ReactNode;
  portrait?: { url: string | null; title: string; nature: string };
}) {
  return (
    <div className="flex items-start gap-4 border-t border-ink/15 py-3 first:border-t-0">
      <div className="flex min-w-0 grow flex-col gap-1">
        <dt className="text-xs tracking-[1px] text-ink-soft">{label}</dt>
        <dd className="m-0 text-[15px] leading-[1.6] text-ink">
          {children}
          {portrait?.url && (
            <span className="mt-1 block text-[13px] text-ink-soft">
              {portrait.title} · {portrait.nature}
            </span>
          )}
        </dd>
      </div>
      {portrait?.url && (
        <div className="w-[76px] shrink-0 border border-ink/25 bg-moon-bright p-1">
          <ZoomableImage
            src={portrait.url}
            alt={`${portrait.title}: ${portrait.nature}의 분위기를 그린 가상의 인물`}
            caption={`${portrait.title} · ${portrait.nature}`}
            className="block aspect-[2/3] w-full object-cover"
          />
        </div>
      )}
    </div>
  );
}

export function Summary({ report, chapters, portraitUrls }: {
  report: MyReport;
  chapters: Record<number, ChapterContent>;
  /** 지금 화면에 걸린 초상의 주소. 아직 그리지 못했으면 null */
  portraitUrls: Record<PortraitKind, string | null>;
}) {
  const { chart, detail } = report;
  const dm = chart.dayMaster;
  const now = detail.daeun.cycles.find((c) => c.current);
  const months = (level: 'push' | 'rest') =>
    detail.yearly.months.filter((m) => m.level === level).map((m) => m.label).join(' · ') || '없음';
  /** 그 장의 한 줄. 아직 없으면 줄표 */
  const line = (no: number) => chapters[no]?.headline ?? '—';
  const title = (no: number) => CHAPTERS[no]!.title;
  const portrait = (kind: PortraitKind) => {
    const view = report.portraits?.[kind];
    return view ? { url: portraitUrls[kind], title: view.title, nature: view.nature } : undefined;
  };

  return (
    <section className="flex flex-col gap-7" aria-label="갈무리">
      <ChapterHeading mark="갈무리" title="한 장으로 보는 내 사주" />

      <div className="rise bg-moon px-5 pb-3 pt-6 text-ink">
        <div className="flex items-center gap-4 pb-5">
          <div className="flex size-[84px] shrink-0 items-center justify-center rounded-full bg-moon-bright ring-1 ring-ink/15">
            <Image src={ASSETS.ilgan(dm.key)} alt={`${dm.label}의 문양, ${ILGAN_EMBLEM[dm.key] ?? ''}`} width={160} height={160} className="size-[66px]" />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="m-0 font-display text-[26px] leading-[1.15] text-ink">
              {dm.label} <span className="text-base text-ink-soft">{detail.strength.label}</span>
            </p>
            <p className="m-0 text-[15px] leading-[1.5] text-ink">{line(1)}</p>
          </div>
        </div>

        <dl className="m-0">
          <Row label="내 기운">
            {line(2)}
            <span className="mt-1 block text-[13px] text-ink-soft">
              넘치는 기운 {names(detail.elements.dominant)} · 부족한 기운 {names(detail.elements.lacking)} · 이로운 기운{' '}
              {names(detail.strength.favorable)}
            </span>
          </Row>
          <Row label={title(3)}>
            {line(3)}
            {chapters[3] && chapters[3].keywords.length > 0 && (
              <span className="mt-1 block text-[13px] text-ink-soft">{chapters[3].keywords.join(' · ')}</span>
            )}
          </Row>
          <Row label={title(4)} portrait={portrait('lover')}>
            {line(4)}
          </Row>
          <Row label={title(5)} portrait={portrait('friend')}>
            {line(5)}
          </Row>
          <Row label={title(6)}>
            {line(6)}
            {now && (
              <span className="mt-1 block text-[13px] text-ink-soft">
                지금 지나는 대운 {now.ko} ({now.startYear}~{now.endYear}년)
              </span>
            )}
          </Row>
          <Row label={title(7)}>
            {line(7)}
            <span className="mt-1 block text-[13px] text-ink-soft">
              힘줄 달 {months('push')} · 쉬어갈 달 {months('rest')}
            </span>
          </Row>
          <Row label="행운의 색과 물건">
            {detail.lucky.colors.map((c) => c.name).join(' · ')}
            <span className="mt-1 block text-[13px] text-ink-soft">{detail.lucky.items.map((i) => i.name).join(' · ')}</span>
          </Row>
        </dl>
      </div>
    </section>
  );
}
