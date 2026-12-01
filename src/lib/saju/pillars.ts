/**
 * 사주 여덟 글자(연주·월주·일주·시주) 계산.
 */
import { DEFAULT_SAJU_CONFIG, MAX_BIRTH_YEAR, MIN_BIRTH_YEAR } from './config';
import { BRANCHES, BRANCH_MAIN_STEM, STEMS, index60Of, mod, tenGodOf } from './constants';
import { SajuInputError, lunarToSolar } from './lunar';
import { surroundingTerms, type SolarTerm } from './solarTerms';
import {
  DAY, formatWall, julianDayNumber, koreanWallToUtc, partsOfWallMs, solarTimeWallMs, wallMs,
} from './time';
import type { BirthInput, Pillar, SajuConfig } from './types';

export interface RawPillar { stem: number; branch: number }

export interface CorePillars {
  year: RawPillar;
  month: RawPillar;
  day: RawPillar;
  hour: RawPillar | null;
  hourKnown: boolean;
  solarDate: { year: number; month: number; day: number };
  utcMs: number;
  clockOffsetMinutes: number;
  dst: boolean;
  solarTime: string | null;
  prevTerm: SolarTerm;
  nextTerm: SolarTerm;
  notes: string[];
}

function assertInt(value: unknown, min: number, max: number, message: string, code: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new SajuInputError(message, code);
  }
}

export function validateInput(input: BirthInput): void {
  assertInt(input.year, MIN_BIRTH_YEAR, MAX_BIRTH_YEAR,
    `태어난 해는 ${MIN_BIRTH_YEAR}~${MAX_BIRTH_YEAR}년 사이여야 합니다.`, 'INVALID_YEAR');
  assertInt(input.month, 1, 12, '태어난 달이 올바르지 않습니다.', 'INVALID_MONTH');
  assertInt(input.day, 1, 31, '태어난 날이 올바르지 않습니다.', 'INVALID_DAY');
  if (input.hour !== null && input.hour !== undefined) {
    assertInt(input.hour, 0, 23, '태어난 시가 올바르지 않습니다.', 'INVALID_HOUR');
    if (input.minute !== null && input.minute !== undefined) {
      assertInt(input.minute, 0, 59, '태어난 분이 올바르지 않습니다.', 'INVALID_MINUTE');
    }
  }
  if (input.calendar !== 'solar' && input.calendar !== 'lunar') {
    throw new SajuInputError('양력/음력 구분이 올바르지 않습니다.', 'INVALID_CALENDAR');
  }
  if (input.gender !== 'male' && input.gender !== 'female') {
    throw new SajuInputError('성별이 올바르지 않습니다.', 'INVALID_GENDER');
  }
  if (input.calendar === 'solar') {
    const d = new Date(Date.UTC(input.year, input.month - 1, input.day));
    if (d.getUTCFullYear() !== input.year || d.getUTCMonth() !== input.month - 1 || d.getUTCDate() !== input.day) {
      throw new SajuInputError('존재하지 않는 날짜입니다.', 'INVALID_DATE');
    }
  }
}

/** 연주: 입춘을 기준으로 해가 바뀐다 */
function yearPillarOf(prev: SolarTerm): { pillar: RawPillar; sajuYear: number } {
  const termYear = new Date(prev.utcMs).getUTCFullYear();
  // 소한(1월)은 아직 전년도, 그 밖의 절기는 그해
  const sajuYear = prev.name === '소한' ? termYear - 1 : termYear;
  return { pillar: { stem: mod(sajuYear - 4, 10), branch: mod(sajuYear - 4, 12) }, sajuYear };
}

/** 월주: 월지는 절기로, 월간은 연간에서 정해진다 (갑·기년의 인월은 병인) */
export function monthPillarOf(yearStem: number, monthBranch: number): RawPillar {
  const offset = mod(monthBranch - 2, 12);
  return { stem: mod((yearStem % 5) * 2 + 2 + offset, 10), branch: monthBranch };
}

/** 달력 날짜(wall ms)의 일진 */
export function dayPillarOfDate(wall: number): RawPillar {
  const idx = mod(julianDayNumber(wall) + 49, 60);
  return { stem: idx % 10, branch: idx % 12 };
}

/** 시지: 23~01시 자시, 01~03시 축시 ... */
export const hourBranchOf = (hour: number): number => Math.floor((hour + 1) / 2) % 12;

/** 시간: 갑·기일의 자시는 갑자 */
export const hourStemOf = (dayStem: number, hourBranch: number): number =>
  mod((dayStem % 5) * 2 + hourBranch, 10);

export function computeCorePillars(
  input: BirthInput, config: SajuConfig = DEFAULT_SAJU_CONFIG,
): CorePillars {
  validateInput(input);
  const notes: string[] = [];

  const solarDate = input.calendar === 'lunar'
    ? lunarToSolar(input.year, input.month, input.day, Boolean(input.isLeapMonth))
    : { year: input.year, month: input.month, day: input.day };

  const hourKnown = input.hour !== null && input.hour !== undefined;
  // 시간을 모르면 그날 정오로 두고 연·월주만 정한다
  const hour = hourKnown ? input.hour! : 12;
  const minute = hourKnown ? input.minute ?? 0 : 0;

  const clock = koreanWallToUtc(solarDate.year, solarDate.month, solarDate.day, hour, minute);
  if (hourKnown && clock.dst) notes.push('서머타임 시행 기간이라 시계 시각에서 1시간을 뺀 뒤 계산했습니다.');
  if (hourKnown && clock.nonexistent) notes.push('서머타임이 시작되며 건너뛴 시각입니다. 전환 전 기준으로 계산했습니다.');
  if (hourKnown && clock.ambiguous) notes.push('서머타임이 끝나며 두 번 지나간 시각입니다. 먼저 지나간 쪽으로 계산했습니다.');

  const { prev, next } = surroundingTerms(clock.utcMs);
  const { pillar: year } = yearPillarOf(prev);
  const month = monthPillarOf(year.stem, prev.branch);

  let day: RawPillar;
  let hourPillar: RawPillar | null = null;
  let solarTime: string | null = null;

  if (hourKnown) {
    const solarWall = solarTimeWallMs(clock.utcMs, config.longitude);
    const p = partsOfWallMs(solarWall);
    solarTime = formatWall(solarWall);
    const lateZi = p.hour >= 23;
    const dateWall = wallMs(p.year, p.month, p.day);
    day = dayPillarOfDate(lateZi && config.dayBoundary === 'ziStart' ? dateWall + DAY : dateWall);
    const hb = hourBranchOf(p.hour);
    // 자정 기준(야자시)일 때 23~24시는 일주는 그대로, 시간만 다음 날 기준
    const stemBase = lateZi && config.dayBoundary === 'midnight' ? mod(day.stem + 1, 10) : day.stem;
    hourPillar = { stem: hourStemOf(stemBase, hb), branch: hb };
  } else {
    day = dayPillarOfDate(wallMs(solarDate.year, solarDate.month, solarDate.day));
    notes.push('태어난 시간을 몰라 시주 없이 여섯 글자로 계산했습니다.');
    // 절기가 바뀌는 날이면 연·월주가 시간에 따라 달라질 수 있다
    const dayStart = koreanWallToUtc(solarDate.year, solarDate.month, solarDate.day, 0, 0).utcMs;
    const dayEnd = dayStart + DAY;
    const crossing = [prev, next].find((t) => t.utcMs >= dayStart && t.utcMs < dayEnd);
    if (crossing) {
      notes.push(`${crossing.name}이 드는 날이라, 태어난 시간에 따라 월주${crossing.name === '입춘' ? '와 연주' : ''}가 달라질 수 있습니다.`);
    }
  }

  return {
    year, month, day, hour: hourPillar, hourKnown, solarDate,
    utcMs: clock.utcMs, clockOffsetMinutes: clock.offsetMinutes, dst: clock.dst,
    solarTime, prevTerm: prev, nextTerm: next, notes,
  };
}

export type PillarLite = Pick<Pillar, 'ko' | 'hanja' | 'index60' | 'stem' | 'branch' | 'stemTenGod' | 'branchTenGod'>;

/** 순번만 있는 기둥에 글자·십성 정보를 붙인다 */
export function describePillar(raw: RawPillar, dayStem: number, isDayPillar = false): Pillar {
  const stem = STEMS[raw.stem]!;
  const branch = BRANCHES[raw.branch]!;
  return {
    stem, branch,
    ko: stem.ko + branch.ko,
    hanja: stem.hanja + branch.hanja,
    index60: index60Of(raw.stem, raw.branch),
    stemTenGod: isDayPillar ? null : tenGodOf(dayStem, raw.stem),
    branchTenGod: tenGodOf(dayStem, BRANCH_MAIN_STEM[raw.branch]!),
  };
}

export function pillarFromIndex60(index60: number): RawPillar {
  const i = mod(index60, 60);
  return { stem: i % 10, branch: i % 12 };
}
