/**
 * 대운(10년 단위 흐름)과 세운·월운(대상 연도의 흐름).
 */
import { BRANCHES, STEMS, index60Of, mod } from './constants';
import {
  describePillar, monthPillarOf, pillarFromIndex60, type CorePillars, type PillarLite,
} from './pillars';
import { branchRelations } from './relations';
import { ipchunOf, solarTermsOfYear } from './solarTerms';
import { DAY, MINUTE, koreanDateOf, partsOfWallMs, seoulOffsetMinutesAt } from './time';
import type { DaeunCycle, Element, Gender, MonthFlow, SajuChart } from './types';

const YEAR_MS = 365.2425 * DAY;

const lite = (raw: { stem: number; branch: number }, dayStem: number): PillarLite => {
  const p = describePillar(raw, dayStem);
  return {
    ko: p.ko, hanja: p.hanja, index60: p.index60, stem: p.stem, branch: p.branch,
    stemTenGod: p.stemTenGod, branchTenGod: p.branchTenGod,
  };
};

/**
 * 대운.
 * - 방향: 양년생 남자·음년생 여자는 순행, 음년생 남자·양년생 여자는 역행
 * - 시작 나이: 순행은 다음 절기까지, 역행은 지난 절기까지의 날수를 3으로 나눈 값 (3일 = 1년)
 */
export function computeDaeun(core: CorePillars, gender: Gender): SajuChart['daeun'] {
  const yearYang = STEMS[core.year.stem]!.yang;
  const forward = yearYang === (gender === 'male');
  const gapMs = forward ? core.nextTerm.utcMs - core.utcMs : core.utcMs - core.prevTerm.utcMs;
  const startAge = gapMs / DAY / 3;
  const monthIdx = index60Of(core.month.stem, core.month.branch);
  const dayStem = core.day.stem;

  const cycles: DaeunCycle[] = [];
  for (let i = 0; i < 10; i++) {
    const raw = pillarFromIndex60(monthIdx + (forward ? 1 : -1) * (i + 1));
    const startMs = core.utcMs + (startAge + i * 10) * YEAR_MS;
    const start = partsOfWallMs(startMs + seoulOffsetMinutesAt(startMs) * MINUTE);
    cycles.push({
      order: i + 1,
      pillar: lite(raw, dayStem),
      startAge: Math.round((startAge + i * 10) * 10) / 10,
      startYear: start.year,
      startMonth: start.month,
      endYear: start.year + 10,
    });
  }
  return {
    forward,
    startAgeRounded: Math.max(1, Math.round(startAge)),
    startAge: Math.round(startAge * 10) / 10,
    approximate: !core.hourKnown,
    cycles,
  };
}

/** 주어진 날짜에 어느 대운을 지나고 있는지. 첫 대운 전이면 null */
export function currentDaeun(chart: Pick<SajuChart, 'daeun'>, year: number, month: number): DaeunCycle | null {
  let found: DaeunCycle | null = null;
  for (const c of chart.daeun.cycles) {
    if (year > c.startYear || (year === c.startYear && month >= c.startMonth)) found = c;
  }
  return found;
}

/** 월별 흐름 점수에 쓰는 값. 근거는 docs/saju-engine.md */
export const MONTH_FLOW = {
  stemWeight: 0.4,
  branchWeight: 0.6,
  clashPenalty: -0.3,
  harmonyBonus: 0.2,
  pushThreshold: 0.5,
  restThreshold: -0.5,
} as const;

export function computeYearly(
  core: CorePillars, targetYear: number,
  favorable: Element[], unfavorable: Element[],
): SajuChart['yearly'] {
  const dayStem = core.day.stem;
  const yearRaw = { stem: mod(targetYear - 4, 10), branch: mod(targetYear - 4, 12) };
  // 입춘부터 다음 해 입춘 전까지 12개 절기 달
  const terms = [
    ...solarTermsOfYear(targetYear).slice(1),
    solarTermsOfYear(targetYear + 1)[0]!,
  ];
  const end = ipchunOf(targetYear + 1).utcMs;
  const fit = (e: Element) => (favorable.includes(e) ? 1 : unfavorable.includes(e) ? -1 : 0);

  const months: MonthFlow[] = terms.map((term, i) => {
    const raw = monthPillarOf(yearRaw.stem, term.branch);
    const nextStart = i + 1 < terms.length ? terms[i + 1]!.utcMs : end;
    const rel = branchRelations(raw.branch, core.day.branch);
    let score =
      MONTH_FLOW.stemWeight * fit(STEMS[raw.stem]!.element) +
      MONTH_FLOW.branchWeight * fit(BRANCHES[raw.branch]!.element);
    if (rel.includes('충')) score += MONTH_FLOW.clashPenalty;
    if (rel.includes('육합')) score += MONTH_FLOW.harmonyBonus;
    score = Math.max(-1, Math.min(1, Math.round(score * 100) / 100));
    const startDate = koreanDateOf(term.utcMs);
    return {
      order: i + 1,
      termName: term.name,
      startDate,
      endDate: koreanDateOf(nextStart - DAY),
      label: `${Number(startDate.slice(5, 7))}월`,
      pillar: lite(raw, dayStem),
      score,
      level: score >= MONTH_FLOW.pushThreshold ? 'push' : score <= MONTH_FLOW.restThreshold ? 'rest' : 'steady',
      relationsWithDayBranch: rel,
    };
  });

  return {
    year: targetYear,
    pillar: lite(yearRaw, dayStem),
    months,
    pushMonths: months.filter((m) => m.level === 'push').map((m) => m.order),
    restMonths: months.filter((m) => m.level === 'rest').map((m) => m.order),
  };
}
