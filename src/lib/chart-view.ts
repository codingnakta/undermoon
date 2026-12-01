/**
 * 화면에 내려 주는 사주 요약. 계산 결과 전체가 아니라 화면에 필요한 값만 담는다.
 */
import { pickLucky, type LuckyPick } from '@/lib/lucky';
import type { BirthInput, Element, Pillar, SajuChart } from '@/lib/saju';

export interface PillarView {
  label: '시주' | '일주' | '월주' | '연주';
  isDay: boolean;
  stem: { hanja: string; ko: string; element: Element; tenGod: string | null };
  branch: { hanja: string; ko: string; element: Element; tenGod: string };
}

export interface ChartView {
  pillars: Array<PillarView | { label: '시주'; missing: true }>;
  dayMaster: SajuChart['dayMaster'];
  birthSummary: string;
  hourKnown: boolean;
  notes: string[];
  /** 오행 구성의 희귀도. label은 화면에 쓰는 짧은 말 */
  rarity: { grade: SajuChart['rarity']['grade']; label: string };
}

/** 희귀도 등급을 화면에 쓰는 짧은 말로. 등급 구간은 docs/saju-engine.md 4.4 */
export const RARITY_LABEL: Record<SajuChart['rarity']['grade'], string> = {
  1: '백에 하나도 드문 구성',
  2: '스물에 하나꼴인 구성',
  3: '열에 한둘꼴인 구성',
  4: '흔하지 않은 구성',
  5: '다섯 기운을 고루 갖춘 구성',
};

const toView = (label: PillarView['label'], p: Pillar, isDay = false): PillarView => ({
  label,
  isDay,
  stem: { hanja: p.stem.hanja, ko: p.stem.ko, element: p.stem.element, tenGod: p.stemTenGod },
  branch: { hanja: p.branch.hanja, ko: p.branch.ko, element: p.branch.element, tenGod: p.branchTenGod },
});

function birthSummary(input: BirthInput): string {
  const date = `${input.year}년 ${input.month}월 ${input.day}일`;
  const calendar = input.calendar === 'lunar' ? `음력${input.isLeapMonth ? ' 윤달' : ''}` : '양력';
  if (input.hour === null || input.hour === undefined) return `${date} · ${calendar} · 시간 모름`;
  const h = input.hour;
  const period = h < 6 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : '밤';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const minute = input.minute ? ` ${input.minute}분` : '';
  return `${date} ${period} ${h12}시${minute} · ${calendar}`;
}

export function toChartView(chart: SajuChart): ChartView {
  const { hour, day, month, year } = chart.pillars;
  return {
    // 전통 순서(오른쪽부터 연·월·일·시)에 맞춰 왼쪽부터 시·일·월·연
    pillars: [
      hour ? toView('시주', hour) : { label: '시주', missing: true },
      toView('일주', day, true),
      toView('월주', month),
      toView('연주', year),
    ],
    dayMaster: chart.dayMaster,
    birthSummary: birthSummary(chart.input),
    hourKnown: chart.time.hourKnown,
    notes: chart.time.notes.filter((n) => !n.includes('여섯 글자')),
    rarity: { grade: chart.rarity.grade, label: RARITY_LABEL[chart.rarity.grade] },
  };
}

/** 전체 리포트의 그림(오행 분포, 대운, 월별 흐름)에 쓰는 값 */
export interface ChartDetailView {
  elements: {
    counts: Record<Element, number>;
    percent: Record<Element, number>;
    total: number;
    dominant: Element[];
    lacking: Element[];
  };
  strength: { label: string; level: SajuChart['strength']['level']; favorable: Element[] };
  /** 행운의 색과 물건 */
  lucky: LuckyPick;
  daeun: {
    forward: boolean;
    approximate: boolean;
    cycles: Array<{
      order: number;
      ko: string;
      hanja: string;
      tenGods: string;
      startAge: number;
      startYear: number;
      endYear: number;
      current: boolean;
    }>;
  };
  yearly: {
    year: number;
    ko: string;
    hanja: string;
    months: Array<{ order: number; label: string; ko: string; score: number; level: 'push' | 'steady' | 'rest' }>;
  };
}

export function toChartDetailView(chart: SajuChart, today: { year: number; month: number }): ChartDetailView {
  // 지금 지나는 대운: 시작 연·월이 오늘보다 앞선 것 가운데 마지막
  let currentOrder = 0;
  for (const c of chart.daeun.cycles) {
    if (today.year > c.startYear || (today.year === c.startYear && today.month >= c.startMonth)) currentOrder = c.order;
  }
  return {
    elements: {
      counts: chart.elements.counts,
      percent: chart.elements.percent,
      total: chart.elements.total,
      dominant: chart.elements.dominant,
      lacking: chart.elements.lacking,
    },
    strength: {
      label: chart.strength.label,
      level: chart.strength.level,
      favorable: chart.strength.favorableElements,
    },
    lucky: pickLucky(chart),
    daeun: {
      forward: chart.daeun.forward,
      approximate: chart.daeun.approximate,
      cycles: chart.daeun.cycles.slice(0, 8).map((c) => ({
        order: c.order,
        ko: c.pillar.ko,
        hanja: c.pillar.hanja,
        tenGods: `${c.pillar.stemTenGod} · ${c.pillar.branchTenGod}`,
        startAge: Math.floor(c.startAge),
        startYear: c.startYear,
        endYear: c.endYear,
        current: c.order === currentOrder,
      })),
    },
    yearly: {
      year: chart.yearly.year,
      ko: chart.yearly.pillar.ko,
      hanja: chart.yearly.pillar.hanja,
      months: chart.yearly.months.map((m) => ({
        order: m.order, label: m.label, ko: m.pillar.ko, score: m.score, level: m.level,
      })),
    },
  };
}
