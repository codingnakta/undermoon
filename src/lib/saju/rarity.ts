/**
 * 희귀도. 오행 구성(목·화·토·금·수 글자 수 조합)이 실제로 얼마나 드문지로 정한다.
 * 빈도표는 1950~2010년의 모든 날짜·시간대를 이 엔진으로 계산해 만든다
 * (scripts/build-rarity-table.ts → rarity-table.json).
 */
import table from './rarity-table.json';
import type { RarityResult } from './types';

type FreqTable = Record<string, number>;

/** 등급 구간: 이만큼 드물거나 더 드문 구성을 가진 사람의 비율(%) */
export const RARITY_GRADE_CUTS: Array<[number, RarityResult['grade']]> = [
  [1, 1], [5, 2], [15, 3], [40, 4], [100, 5],
];

function lookup(freq: FreqTable, vector: number[]): RarityResult {
  const total = Object.values(freq).reduce((a, b) => a + b, 0);
  const count = freq[vector.join(',')] ?? 0;
  let atMost = 0;
  for (const c of Object.values(freq)) if (c <= count) atMost += c;
  const topPercent = total > 0 ? (atMost / total) * 100 : 100;
  const grade = RARITY_GRADE_CUTS.find(([cut]) => topPercent <= cut)?.[1] ?? 5;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { grade, topPercent: round(topPercent), sharePercent: round((count / total) * 100) };
}

/** vector: [목, 화, 토, 금, 수] 글자 수. 합이 8이면 여덟 글자, 6이면 시간 모름 */
export function rarityOf(vector: number[]): RarityResult {
  const sum = vector.reduce((a, b) => a + b, 0);
  const freq = (sum === 8 ? table.eight : table.six) as FreqTable;
  return lookup(freq, vector);
}
