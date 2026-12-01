/**
 * 리포트에 들어가는 그림. 이미지가 아니라 코드로 그린다.
 */
import type { ChartDetailView } from '@/lib/chart-view';
import { LUCKY_ITEM_IMAGES_READY, type LuckyPick } from '@/lib/lucky';
import type { Element } from '@/lib/saju';

const ELEMENT_ORDER: Element[] = ['wood', 'fire', 'earth', 'metal', 'water'];
const ELEMENT_KO: Record<Element, string> = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const ELEMENT_NATURE: Record<Element, string> = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };
/** 밤 바탕 위에 올리는 오행색 (globals.css의 --color-night-*) */
const NIGHT_COLOR: Record<Element, string> = {
  wood: 'var(--color-night-wood)',
  fire: 'var(--color-night-fire)',
  earth: 'var(--color-night-earth)',
  metal: 'var(--color-night-metal)',
  water: 'var(--color-night-water)',
};

/** 오행 분포 도넛 */
export function ElementDonut({ elements, strengthLabel, dayMasterLabel }: {
  elements: ChartDetailView['elements']; strengthLabel: string; dayMasterLabel: string;
}) {
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const gap = 3;
  let offset = 0;
  const arcs = ELEMENT_ORDER.filter((e) => elements.counts[e] > 0).map((e) => {
    const length = (elements.counts[e] / elements.total) * circumference;
    const arc = { element: e, length: Math.max(0, length - gap), offset };
    offset += length;
    return arc;
  });
  const summary = ELEMENT_ORDER.map((e) => `${ELEMENT_KO[e]} ${elements.counts[e]}`).join(', ');

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 160 160" className="size-[150px] shrink-0" role="img" aria-label={`오행 분포: ${summary}`}>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="rgb(239 234 224 / 0.08)" strokeWidth="18" />
        {arcs.map((a) => (
          <circle
            key={a.element}
            cx="80" cy="80" r={radius} fill="none"
            stroke={NIGHT_COLOR[a.element]} strokeWidth="18"
            strokeDasharray={`${a.length} ${circumference - a.length}`}
            strokeDashoffset={-a.offset}
            transform="rotate(-90 80 80)"
          />
        ))}
        <text x="80" y="76" textAnchor="middle" fill="var(--color-moon)" fontSize="19" style={{ fontFamily: 'var(--font-display)' }}>
          {dayMasterLabel}
        </text>
        <text x="80" y="97" textAnchor="middle" fill="var(--color-mist)" fontSize="12">
          {strengthLabel}
        </text>
      </svg>

      <ul className="m-0 flex min-w-0 grow list-none flex-col gap-2 p-0">
        {ELEMENT_ORDER.map((e) => (
          <li key={e} className="flex items-center gap-2.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: NIGHT_COLOR[e] }} aria-hidden="true" />
            <span className="w-[52px] text-moon">
              {ELEMENT_KO[e]} <span className="text-mist">{ELEMENT_NATURE[e]}</span>
            </span>
            <span className="tabular-nums text-mist">
              {elements.counts[e] === 0 ? '없음' : `${elements.counts[e]}글자`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 대운 타임라인. 옆으로 넘겨 본다 */
export function DaeunTimeline({ daeun }: { daeun: ChartDetailView['daeun'] }) {
  return (
    <div className="flex flex-col gap-3">
      <ol
        className="-mx-6 m-0 flex list-none snap-x snap-mandatory gap-2.5 overflow-x-auto px-6 pb-2"
        aria-label="10년 단위 대운"
      >
        {daeun.cycles.map((c) => (
          <li
            key={c.order}
            aria-current={c.current ? 'true' : undefined}
            className={`flex w-[84px] shrink-0 snap-start flex-col items-center gap-1 rounded-sm px-1 pb-3 pt-2.5 ${
              c.current ? 'moon text-ink' : 'border border-brass/40 text-moon'
            }`}
          >
            <span className={`text-[11px] ${c.current ? 'text-el-fire' : 'text-mist'}`}>{c.current ? '지금' : `${c.startAge}세부터`}</span>
            <span className="font-hanja text-[26px] font-black leading-[1.2]">{c.hanja}</span>
            <span className="text-[13px]">{c.ko}</span>
            <span className={`text-[11px] ${c.current ? 'text-ink-soft' : 'text-mist'}`}>{c.tenGods}</span>
            <span className={`text-[11px] tabular-nums ${c.current ? 'text-ink-soft' : 'text-mist'}`}>
              {c.startYear}~{String(c.endYear).slice(2)}
            </span>
          </li>
        ))}
      </ol>
      <p className="m-0 text-xs text-mist">
        {daeun.forward ? '순행' : '역행'}하는 대운이야. 옆으로 넘겨 봐.
        {daeun.approximate && ' 태어난 시간을 몰라서 바뀌는 해는 한두 해 여유를 두고 봐.'}
      </p>
    </div>
  );
}

/** 월별 흐름. 가운데 선 위는 힘이 실리는 달, 아래는 쉬어 가는 달 */
export function MonthFlow({ yearly }: { yearly: ChartDetailView['yearly'] }) {
  const levelText = { push: '힘줄 달', steady: '평이한 달', rest: '쉬어갈 달' } as const;
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 grid list-none grid-cols-12 gap-1 p-0" aria-label={`${yearly.year}년 월별 흐름`}>
        {yearly.months.map((m) => {
          const height = Math.max(6, Math.round(Math.abs(m.score) * 44));
          const up = m.score >= 0;
          const color = m.level === 'push' ? 'bg-moon' : m.level === 'rest' ? 'bg-night-water' : 'bg-brass/55';
          return (
            <li key={m.order} className="flex flex-col items-center gap-1.5" aria-label={`${m.label} ${m.ko}월, ${levelText[m.level]}`}>
              <div className="flex h-[100px] w-full flex-col items-center">
                <div className="flex h-[50px] w-full items-end justify-center">
                  {up && <span className={`w-[70%] rounded-t-sm ${color}`} style={{ height }} />}
                </div>
                <div className="h-px w-full bg-moon/25" />
                <div className="flex h-[50px] w-full items-start justify-center">
                  {!up && <span className={`w-[70%] rounded-b-sm ${color}`} style={{ height }} />}
                </div>
              </div>
              <span className={`text-[11px] tabular-nums ${m.level === 'steady' ? 'text-mist' : 'text-moon'}`}>
                {m.label.replace('월', '')}
              </span>
            </li>
          );
        })}
      </ol>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-mist">
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-moon" aria-hidden="true" />힘줄 달</li>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brass/55" aria-hidden="true" />평이한 달</li>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-night-water" aria-hidden="true" />쉬어갈 달</li>
        <li>숫자는 양력 달 (절기 기준)</li>
      </ul>
    </div>
  );
}

/** 행운의 색과 물건. 이로운 오행에서 코드가 고른 것을 보여 준다 */
export function LuckyBlock({ lucky }: { lucky: LuckyPick }) {
  return (
    <div className="flex flex-col gap-4 border-y border-moon/15 py-5">
      <div className="flex items-baseline justify-between">
        <h3 className="m-0 font-display text-lg font-normal tracking-[1px] text-brass">행운의 색과 물건</h3>
        <span className="text-[13px] text-mist">
          {ELEMENT_KO[lucky.element]}({ELEMENT_NATURE[lucky.element]})의 기운을 채우는 것
        </span>
      </div>
      <ul className="m-0 flex list-none gap-5 p-0">
        {lucky.colors.map((c) => (
          <li key={c.name} className="flex items-center gap-2.5 text-[15px] text-moon">
            <span className="size-9 shrink-0 rounded-full ring-1 ring-moon/30" style={{ background: c.hex }} aria-hidden="true" />
            {c.name}
          </li>
        ))}
      </ul>
      <ul className="m-0 flex list-none gap-5 p-0">
        {lucky.items.map((item) => (
          <li key={item.key} className="flex flex-col items-center gap-2 text-sm text-moon">
            {LUCKY_ITEM_IMAGES_READY ? (
              <span className="moon flex size-[92px] items-center justify-center rounded-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/assets/lucky/${item.key}.png`} alt="" className="size-[68px] object-contain" />
              </span>
            ) : null}
            <span className={LUCKY_ITEM_IMAGES_READY ? '' : 'rounded-full border border-brass px-3.5 py-1.5'}>{item.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
