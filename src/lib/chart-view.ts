/**
 * 화면에 내려 주는 사주 요약. 계산 결과 전체가 아니라 화면에 필요한 값만 담는다.
 */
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
}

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
  };
}
