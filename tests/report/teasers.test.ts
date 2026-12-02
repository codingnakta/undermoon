import { describe, expect, it } from 'vitest';
import { toChartDetailView, toChartView } from '@/lib/chart-view';
import { BANNED_PATTERNS } from '@/lib/report/guard';
import { buildTeasers } from '@/lib/report/teasers';
import { calculateSaju } from '@/lib/saju';

const view = (year: number, month: number, day: number, hour: number | null = 9) => {
  const chart = calculateSaju({ year, month, day, hour, minute: hour === null ? null : 0, calendar: 'solar', gender: 'female' });
  return { chart: toChartView(chart), detail: toChartDetailView(chart, { year: 2026, month: 12 }) };
};

describe('결제 전 화면의 유도 문구', () => {
  it('계산된 값으로 장마다 한 줄씩 만들고, 같은 사주면 같은 문장이 나온다', () => {
    const a = view(1997, 9, 21, 7);
    const teasers = buildTeasers({ ...a, questions: ['올해 이직해도 될까?'] });
    expect(teasers[1]).toContain(a.chart.dayMaster.label);
    expect(teasers[2]).toBeTruthy();
    expect(teasers[4]).toContain('닮은 사람');
    expect(teasers[7]).toContain(String(a.detail.yearly.year));
    expect(teasers[8]).toContain('「올해 이직해도 될까?」');
    expect(buildTeasers({ ...a, questions: ['올해 이직해도 될까?'] })).toEqual(teasers);
  });

  it('힘줄 달과 쉬어갈 달의 수가 실제 계산과 같다', () => {
    const a = view(1990, 3, 3);
    const push = a.detail.yearly.months.filter((m) => m.level === 'push').length;
    const rest = a.detail.yearly.months.filter((m) => m.level === 'rest').length;
    const line = buildTeasers({ ...a, questions: [] })[7]!;
    if (push) expect(line).toContain(`힘줄 달이 ${push}번`);
    if (rest) expect(line).toContain(`쉬어갈 달이 ${rest}번`);
    if (!push) expect(line).not.toContain('힘줄 달');
    if (!rest) expect(line).not.toContain('쉬어갈 달이');
  });

  it('"하나도 없다"는 정말 글자가 없는 오행에만 쓴다', () => {
    const dates: Array<[number, number, number]> = [[1997, 9, 21], [1990, 3, 3], [1984, 2, 4], [2001, 7, 30], [1969, 6, 27], [1995, 1, 8]];
    for (const [y, m, d] of dates) {
      const a = view(y, m, d);
      const line = buildTeasers({ ...a, questions: [] })[2]!;
      const absent = Object.values(a.detail.elements.counts).some((n) => n === 0);
      expect(line.includes('하나도 없어'), `${y}-${m}-${d}: ${line}`).toBe(absent);
    }
  });

  it('질문이 없으면 질문 줄은 만들지 않는다', () => {
    expect(buildTeasers({ ...view(1988, 12, 12), questions: ['  '] })[8]).toBeUndefined();
  });

  it('여러 사주에서 표현 규칙에 걸리는 말과 조급하게 만드는 말이 없다', () => {
    const dates: Array<[number, number, number, number | null]> = [
      [1969, 6, 27, 23], [1984, 2, 4, 0], [1995, 1, 8, null], [1998, 11, 2, 15], [2001, 7, 30, 6], [2004, 10, 10, 12], [1977, 5, 5, 3],
    ];
    for (const [y, m, d, h] of dates) {
      const lines = Object.values(buildTeasers({ ...view(y, m, d, h), questions: ['돈은 어떻게 모아야 할까?'] }));
      expect(lines.length).toBeGreaterThanOrEqual(5);
      for (const line of lines) {
        expect(line!.length).toBeGreaterThan(10);
        expect(line).not.toMatch(/undefined|null|NaN/);
        for (const { pattern, reason } of BANNED_PATTERNS) expect(pattern.test(line!), `${reason}: ${line}`).toBe(false);
        expect(line).not.toMatch(/마감|한정|오늘만|지금 아니면|남은 수량|서둘러/);
      }
    }
  });
});
