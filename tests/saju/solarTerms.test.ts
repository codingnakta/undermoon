import { describe, expect, it } from 'vitest';
import { solarTermsOfYear } from '@/lib/saju/solarTerms';
import { Lunar } from './oracle';

const ZH: Record<string, string> = {
  소한: '小寒', 입춘: '立春', 경칩: '惊蛰', 청명: '清明', 입하: '立夏', 망종: '芒种',
  소서: '小暑', 입추: '立秋', 백로: '白露', 한로: '寒露', 입동: '立冬', 대설: '大雪',
};

describe('절기 시각', () => {
  it('발표된 입춘 시각(한국 시각)과 1분 이내로 일치한다', () => {
    const kst = (y: number) => new Date(solarTermsOfYear(y)[1]!.utcMs + 9 * 3600_000).toISOString().slice(0, 16);
    const near = (actual: string, expected: string) =>
      Math.abs(Date.parse(actual + 'Z') - Date.parse(expected + 'Z')) <= 60_000;
    expect(near(kst(2024), '2024-02-04T17:27')).toBe(true);
    expect(near(kst(2025), '2025-02-03T23:10')).toBe(true);
    expect(near(kst(2026), '2026-02-04T05:02')).toBe(true);
  });

  it('1900~2050년의 모든 절(1812개)이 대조용 만세력과 90초 이내로 일치한다', () => {
    let worst = 0;
    let count = 0;
    for (let y = 1900; y <= 2050; y++) {
      const table = Lunar.fromYmd(y, 6, 1).getJieQiTable();
      for (const t of solarTermsOfYear(y)) {
        const s = table[ZH[t.name]!];
        const ms = Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * 3600_000;
        worst = Math.max(worst, Math.abs(ms - t.utcMs));
        count++;
      }
    }
    expect(count).toBe(151 * 12);
    expect(worst).toBeLessThan(90_000);
  });

  it('한 해의 12절은 시간순이고 월지가 축→인→…→자 순서다', () => {
    const terms = solarTermsOfYear(2027);
    expect(terms.map((t) => t.name)).toEqual(Object.keys(ZH));
    expect(terms.map((t) => t.branch)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);
    for (let i = 1; i < terms.length; i++) expect(terms[i]!.utcMs).toBeGreaterThan(terms[i - 1]!.utcMs);
  });
});
