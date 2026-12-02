/**
 * 사주 계산 모듈의 입구.
 *
 * 순수 함수다: 같은 입력과 설정이면 항상 같은 결과가 나오고, 네트워크·DB·현재 시각에 의존하지 않는다.
 * UI와 LLM은 이 모듈이 돌려준 객체만 읽는다.
 */
import { analyzeElements, analyzeNatalRelations, analyzeStrength, analyzeTenGods, elementVector } from './analysis';
import { DEFAULT_SAJU_CONFIG } from './config';
import { DAY_MASTER_KEYS, ELEMENT_KO, ENGINE_VERSION, STEMS } from './constants';
import { computeDaeun, computeYearly } from './fortune';
import { computeCorePillars, describePillar } from './pillars';
import { rarityOf } from './rarity';
import type { BirthInput, SajuChart, SajuConfig } from './types';

export function calculateSaju(input: BirthInput, overrides: Partial<SajuConfig> = {}): SajuChart {
  const config: SajuConfig = { ...DEFAULT_SAJU_CONFIG, ...overrides };
  const core = computeCorePillars(input, config);
  const dayStem = core.day.stem;
  const stem = STEMS[dayStem]!;

  const strength = analyzeStrength(core);

  return {
    engineVersion: ENGINE_VERSION,
    input: {
      year: input.year, month: input.month, day: input.day,
      hour: core.hourKnown ? input.hour! : null,
      minute: core.hourKnown ? input.minute ?? 0 : null,
      calendar: input.calendar,
      isLeapMonth: input.calendar === 'lunar' ? Boolean(input.isLeapMonth) : false,
      gender: input.gender,
    },
    config,
    time: {
      hourKnown: core.hourKnown,
      solarDate: core.solarDate,
      utc: new Date(core.utcMs).toISOString(),
      clockOffsetMinutes: core.clockOffsetMinutes,
      dst: core.dst,
      solarTime: core.solarTime,
      notes: core.notes,
    },
    pillars: {
      year: describePillar(core.year, dayStem),
      month: describePillar(core.month, dayStem),
      day: describePillar(core.day, dayStem, true),
      hour: core.hour ? describePillar(core.hour, dayStem) : null,
    },
    dayMaster: {
      key: DAY_MASTER_KEYS[dayStem]!,
      ko: stem.ko,
      hanja: stem.hanja,
      element: stem.element,
      yang: stem.yang,
      label: stem.ko + ELEMENT_KO[stem.element],
    },
    elements: analyzeElements(core),
    tenGods: analyzeTenGods(core),
    strength,
    natalRelations: analyzeNatalRelations(core),
    daeun: computeDaeun(core, input.gender),
    yearly: computeYearly(core, config.targetYear, strength.favorableElements, strength.unfavorableElements),
    rarity: rarityOf(elementVector(core)),
  };
}

export { calculateCompatibility, calculateFriendCompatibility, compatProfile, COMPAT_RULES, strandsOf } from './compat';
export { currentDaeun } from './fortune';
export { DEFAULT_SAJU_CONFIG } from './config';
export { SajuInputError } from './lunar';
export { ENGINE_VERSION, STEMS, BRANCHES, ELEMENTS, ELEMENT_KO, ELEMENT_KEY, DAY_MASTER_KEYS } from './constants';
export type * from './types';
