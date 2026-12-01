/**
 * 절기 시각 계산.
 *
 * 사주의 연·월은 음력 달이 아니라 절기로 나눈다. 12개 "절"(입춘, 경칩 ...)은
 * 태양 황경이 15도 단위의 특정 값에 닿는 순간이므로 천문 계산으로 구한다.
 */
import * as Astronomy from 'astronomy-engine';

export interface SolarTerm {
  name: string;
  /** 이 절기부터 시작하는 달의 지지 순번 (인월 = 2) */
  branch: number;
  utcMs: number;
}

/** 양력 한 해에 들어 있는 12절. [이름, 황경, 월지, 대략의 월, 대략의 일] */
const JIE: Array<[string, number, number, number, number]> = [
  ['소한', 285, 1, 1, 5],
  ['입춘', 315, 2, 2, 4],
  ['경칩', 345, 3, 3, 5],
  ['청명', 15, 4, 4, 4],
  ['입하', 45, 5, 5, 5],
  ['망종', 75, 6, 6, 5],
  ['소서', 105, 7, 7, 7],
  ['입추', 135, 8, 8, 7],
  ['백로', 165, 9, 9, 7],
  ['한로', 195, 10, 10, 8],
  ['입동', 225, 11, 11, 7],
  ['대설', 255, 0, 12, 7],
];

const cache = new Map<number, SolarTerm[]>();

/** 양력 year 년의 12절 (소한 ~ 대설), 시간순 */
export function solarTermsOfYear(year: number): SolarTerm[] {
  const hit = cache.get(year);
  if (hit) return hit;
  const terms = JIE.map(([name, lon, branch, m, d]) => {
    const start = new Date(Date.UTC(year, m - 1, d - 6));
    const found = Astronomy.SearchSunLongitude(lon, start, 12);
    if (!found) throw new Error(`절기를 찾지 못함: ${year} ${name}`);
    return { name, branch, utcMs: found.date.getTime() };
  });
  cache.set(year, terms);
  return terms;
}

/** 주어진 순간 직전의 절과 직후의 절 */
export function surroundingTerms(utcMs: number): { prev: SolarTerm; next: SolarTerm } {
  const y = new Date(utcMs).getUTCFullYear();
  const all = [...solarTermsOfYear(y - 1), ...solarTermsOfYear(y), ...solarTermsOfYear(y + 1)];
  let prev = all[0]!;
  let next = all[all.length - 1]!;
  for (let i = 0; i < all.length; i++) {
    if (all[i]!.utcMs <= utcMs) prev = all[i]!;
    else { next = all[i]!; break; }
  }
  return { prev, next };
}

/** 양력 year 년의 입춘 */
export function ipchunOf(year: number): SolarTerm {
  return solarTermsOfYear(year)[1]!;
}
