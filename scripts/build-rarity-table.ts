/**
 * 희귀도 빈도표 생성.
 * 1950-01-01 ~ 2010-12-31의 모든 날짜에 대해
 *  - 여덟 글자: 하루 12개 시간대(자시~해시)를 각각 계산
 *  - 여섯 글자: 시간 모름으로 한 번 계산
 * 하여 오행 구성(목,화,토,금,수 글자 수)별 건수를 센다.
 *
 * 실행: npm run rarity:build
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { elementVector } from '../src/lib/saju/analysis';
import { DEFAULT_SAJU_CONFIG } from '../src/lib/saju/config';
import { computeCorePillars } from '../src/lib/saju/pillars';

export const RARITY_SAMPLE = { fromYear: 1950, toYear: 2010 };

export function buildRarityTable() {
  const eight: Record<string, number> = {};
  const six: Record<string, number> = {};
  const bump = (t: Record<string, number>, v: number[]) => {
    const k = v.join(',');
    t[k] = (t[k] ?? 0) + 1;
  };
  const start = Date.UTC(RARITY_SAMPLE.fromYear, 0, 1);
  const end = Date.UTC(RARITY_SAMPLE.toYear, 11, 31);
  for (let ms = start; ms <= end; ms += 86_400_000) {
    const d = new Date(ms);
    const base = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), calendar: 'solar' as const, gender: 'male' as const };
    bump(six, elementVector(computeCorePillars({ ...base, hour: null }, DEFAULT_SAJU_CONFIG)));
    // 시계 기준 01:30, 03:30 ... 23:30 → 보정 후 각 시진의 한가운데 부근
    for (let h = 1; h < 24; h += 2) {
      bump(eight, elementVector(computeCorePillars({ ...base, hour: h, minute: 30 }, DEFAULT_SAJU_CONFIG)));
    }
  }
  const sort = (t: Record<string, number>) =>
    Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)));
  return { sample: RARITY_SAMPLE, eight: sort(eight), six: sort(six) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL('../src/lib/saju/rarity-table.json', import.meta.url));
  const table = buildRarityTable();
  writeFileSync(out, JSON.stringify(table) + '\n');
  console.log(`eight: ${Object.keys(table.eight).length}종, six: ${Object.keys(table.six).length}종 → ${out}`);
}
