import type { ChartView, PillarView } from '@/lib/chart-view';
import type { Element } from '@/lib/saju';

const ELEMENT_KO: Record<Element, string> = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const ELEMENT_COLOR: Record<Element, string> = {
  wood: 'text-el-wood', fire: 'text-el-fire', earth: 'text-el-earth', metal: 'text-el-metal', water: 'text-el-water',
};

function Glyph({ hanja, ko, element }: { hanja: string; ko: string; element: Element }) {
  return (
    <>
      <span className={`font-hanja text-[42px] font-black leading-[1.15] ${ELEMENT_COLOR[element]}`}>{hanja}</span>
      <span className="text-xs text-ink-soft">
        {ko} · {ELEMENT_KO[element]}
      </span>
    </>
  );
}

function Scroll({ pillar }: { pillar: PillarView }) {
  const rod = pillar.isDay ? 'bg-thread' : 'bg-brass';
  return (
    <div className="flex flex-col items-center">
      <div className={`h-[5px] w-full rounded-[3px] ${rod}`} />
      <div
        className={`flex w-[88%] flex-col items-center gap-1 pb-3.5 pt-3 text-ink ${
          pillar.isDay ? 'bg-moon-bright shadow-[0_0_26px_rgb(239_234_224/0.3)]' : 'bg-moon'
        }`}
      >
        <span className={`text-xs tracking-[2px] ${pillar.isDay ? 'text-el-fire' : 'text-ink-soft'}`}>{pillar.label}</span>
        <span className={`text-xs ${pillar.isDay ? 'text-el-fire' : 'text-ink-soft'}`}>{pillar.isDay ? '나' : pillar.stem.tenGod}</span>
        <Glyph {...pillar.stem} />
        <Glyph {...pillar.branch} />
        <span className="text-xs text-ink-soft">{pillar.branch.tenGod}</span>
      </div>
      <div className={`h-[7px] w-full rounded ${rod}`} />
    </div>
  );
}

function EmptyScroll() {
  return (
    <div className="flex flex-col items-center">
      <div className="h-[5px] w-full rounded-[3px] bg-brass/40" />
      <div className="flex w-[88%] grow flex-col items-center justify-center gap-2 border border-dashed border-brass/50 px-1 py-3 text-center text-mist">
        <span className="text-xs tracking-[2px]">시주</span>
        <span className="text-[13px] leading-normal">시간<br />모름</span>
      </div>
      <div className="h-[7px] w-full rounded bg-brass/40" />
    </div>
  );
}

/** 여덟 글자를 족자 네 점으로 건다. 왼쪽부터 시·일·월·연 */
export function PillarScrolls({ chart }: { chart: ChartView }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="사주 여덟 글자">
        {chart.pillars.map((p) => ('missing' in p ? <EmptyScroll key={p.label} /> : <Scroll key={p.label} pillar={p} />))}
      </div>
      <p className="m-0 text-center text-xs text-mist">{chart.birthSummary}</p>
    </div>
  );
}
