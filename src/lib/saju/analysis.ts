/**
 * 여덟 글자에서 파생되는 분석: 오행 분포, 십성, 신강/신약, 사주 내부의 합충.
 * 여기의 가중치와 구간은 전통적으로 하나의 정답이 없는 부분이라 자체 기준이다 (docs/saju-engine.md).
 */
import {
  BRANCHES, BRANCH_MAIN_STEM, ELEMENTS, STEMS, TEN_GODS, TEN_GOD_GROUP,
  generates, tenGodOf,
} from './constants';
import type { CorePillars, RawPillar } from './pillars';
import { branchRelations, stemRelations } from './relations';
import type { Element, PillarKey, SajuChart, StrengthLevel, TenGod } from './types';

/** 분석에 필요한 것은 네 기둥의 글자뿐이다 */
export type PillarSet = Pick<CorePillars, 'year' | 'month' | 'day' | 'hour'>;

const zeroElements = (): Record<Element, number> =>
  ({ wood: 0, fire: 0, earth: 0, metal: 0, water: 0 });

function listPillars(core: PillarSet): Array<[PillarKey, RawPillar]> {
  const list: Array<[PillarKey, RawPillar]> = [
    ['year', core.year], ['month', core.month], ['day', core.day],
  ];
  if (core.hour) list.push(['hour', core.hour]);
  return list;
}

/** 오행별 글자 수 [목, 화, 토, 금, 수]. 천간은 그 오행, 지지는 본기의 오행 */
export function elementVector(core: Pick<CorePillars, 'year' | 'month' | 'day' | 'hour'>): number[] {
  const v = [0, 0, 0, 0, 0];
  for (const p of [core.year, core.month, core.day, core.hour]) {
    if (!p) continue;
    v[ELEMENTS.indexOf(STEMS[p.stem]!.element)]!++;
    v[ELEMENTS.indexOf(BRANCHES[p.branch]!.element)]!++;
  }
  return v;
}

export function analyzeElements(core: PillarSet): SajuChart['elements'] {
  const v = elementVector(core);
  const total = v.reduce((a, b) => a + b, 0);
  const counts = zeroElements();
  const percent = zeroElements();
  ELEMENTS.forEach((e, i) => {
    counts[e] = v[i]!;
    percent[e] = Math.round((v[i]! / total) * 1000) / 10;
  });
  const max = Math.max(...v);
  const min = Math.min(...v);
  return {
    counts, percent, total,
    dominant: ELEMENTS.filter((_, i) => v[i] === max),
    lacking: ELEMENTS.filter((_, i) => v[i] === min),
  };
}

export function analyzeTenGods(core: CorePillars): SajuChart['tenGods'] {
  const counts = Object.fromEntries(TEN_GODS.map((t) => [t, 0])) as Record<TenGod, number>;
  const groups = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
  const dayStem = core.day.stem;
  for (const [key, p] of listPillars(core)) {
    if (key !== 'day') {
      const g = tenGodOf(dayStem, p.stem);
      counts[g]++; groups[TEN_GOD_GROUP[g]]++;
    }
    const g = tenGodOf(dayStem, BRANCH_MAIN_STEM[p.branch]!);
    counts[g]++; groups[TEN_GOD_GROUP[g]]++;
  }
  return { counts, groups };
}

/**
 * 신강/신약 가중치. 일간을 뺀 일곱 자리의 영향력 합이 100.
 * 월지(태어난 계절)가 가장 크고, 일지·시주·월간 순이다.
 */
export const STRENGTH_WEIGHTS = {
  yearStem: 8, yearBranch: 8,
  monthStem: 12, monthBranch: 30,
  dayBranch: 18,
  hourStem: 12, hourBranch: 12,
} as const;

const STRENGTH_LABEL: Record<StrengthLevel, string> = {
  'very-weak': '극신약', weak: '신약', balanced: '중화', strong: '신강', 'very-strong': '극신강',
};

export function strengthLevelOf(score: number): StrengthLevel {
  if (score < 25) return 'very-weak';
  if (score < 45) return 'weak';
  if (score <= 55) return 'balanced';
  if (score <= 75) return 'strong';
  return 'very-strong';
}

export function analyzeStrength(core: PillarSet): SajuChart['strength'] {
  const dayEl = STEMS[core.day.stem]!.element;
  const helps = (e: Element) => e === dayEl || generates(e, dayEl);
  const slots: Array<[number, Element]> = [
    [STRENGTH_WEIGHTS.yearStem, STEMS[core.year.stem]!.element],
    [STRENGTH_WEIGHTS.yearBranch, BRANCHES[core.year.branch]!.element],
    [STRENGTH_WEIGHTS.monthStem, STEMS[core.month.stem]!.element],
    [STRENGTH_WEIGHTS.monthBranch, BRANCHES[core.month.branch]!.element],
    [STRENGTH_WEIGHTS.dayBranch, BRANCHES[core.day.branch]!.element],
  ];
  if (core.hour) {
    slots.push([STRENGTH_WEIGHTS.hourStem, STEMS[core.hour.stem]!.element]);
    slots.push([STRENGTH_WEIGHTS.hourBranch, BRANCHES[core.hour.branch]!.element]);
  }
  const total = slots.reduce((s, [w]) => s + w, 0);
  const support = slots.reduce((s, [w, e]) => s + (helps(e) ? w : 0), 0);
  const score = Math.round((support / total) * 100);
  const level = strengthLevelOf(score);

  // 간이 억부 기준: 강하면 기운을 빼거나 눌러 주는 오행이, 약하면 도와주는 오행이 이롭다
  const helping = ELEMENTS.filter(helps);
  const draining = ELEMENTS.filter((e) => !helps(e));
  const strongSide = score >= 50;
  return {
    score, level, label: STRENGTH_LABEL[level],
    favorableElements: strongSide ? draining : helping,
    unfavorableElements: strongSide ? helping : draining,
  };
}

export function analyzeNatalRelations(core: CorePillars): SajuChart['natalRelations'] {
  const list = listPillars(core);
  const out: SajuChart['natalRelations'] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const [ka, pa] = list[i]!;
      const [kb, pb] = list[j]!;
      const st = stemRelations(pa.stem, pb.stem).filter((t) => t === '천간합' || t === '천간충');
      if (st.length) out.push({ a: ka, b: kb, kind: 'stem', types: st });
      const br = branchRelations(pa.branch, pb.branch).filter((t) => t !== '같은 지지');
      if (br.length) out.push({ a: ka, b: kb, kind: 'branch', types: br });
    }
  }
  return out;
}

