import { describe, expect, it } from 'vitest';
import { calculateSaju } from '@/lib/saju';
import { lunarToSolar } from '@/lib/saju/lunar';
import type { BirthInput } from '@/lib/saju';
import { Lunar } from './oracle';

const lunar = (year: number, month: number, day: number, isLeapMonth = false, hour: number | null = 12): BirthInput =>
  ({ year, month, day, hour, minute: 0, calendar: 'lunar', isLeapMonth, gender: 'female' });
const ymd = (s: { year: number; month: number; day: number }) =>
  `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;

describe('음력 → 양력', () => {
  it('설날과 추석 날짜가 맞다', () => {
    expect(ymd(lunarToSolar(2023, 1, 1, false))).toBe('2023-01-22');
    expect(ymd(lunarToSolar(2024, 1, 1, false))).toBe('2024-02-10');
    expect(ymd(lunarToSolar(2025, 1, 1, false))).toBe('2025-01-29');
    expect(ymd(lunarToSolar(1990, 1, 1, false))).toBe('1990-01-27');
    expect(ymd(lunarToSolar(2024, 8, 15, false))).toBe('2024-09-17');
    expect(ymd(lunarToSolar(2025, 8, 15, false))).toBe('2025-10-06');
  });

  it('윤달: 평달과 윤달은 서로 다른 날이다', () => {
    expect(ymd(lunarToSolar(2020, 4, 1, false))).toBe('2020-04-23');
    expect(ymd(lunarToSolar(2020, 4, 1, true))).toBe('2020-05-23');
    expect(ymd(lunarToSolar(2023, 2, 1, true))).toBe('2023-03-22');
  });

  it('한국 음력 기준이다: 2017년 윤달은 한국 윤5월, 중국 윤6월', () => {
    expect(ymd(lunarToSolar(2017, 5, 1, true))).toBe('2017-06-24');
    expect(() => lunarToSolar(2017, 6, 1, true)).toThrow('존재하지 않는 음력 날짜');
    // 중국 음력에는 2017년 윤5월이 없다
    expect(() => Lunar.fromYmd(2017, -5, 1)).toThrow();
  });

  it('없는 윤달과 없는 날짜는 거절한다', () => {
    expect(() => lunarToSolar(2024, 3, 1, true)).toThrow('존재하지 않는 음력 날짜');
    expect(() => lunarToSolar(2024, 13, 1, false)).toThrow();
    // 작은달(29일)의 30일
    let rejected = 0;
    for (let m = 1; m <= 12; m++) {
      try { lunarToSolar(2024, m, 30, false); } catch { rejected++; }
    }
    expect(rejected).toBeGreaterThan(0);
    expect(rejected).toBeLessThan(12);
  });

  it('음력으로 넣은 결과는 같은 날의 양력 입력과 여덟 글자가 같다', () => {
    const a = calculateSaju(lunar(2017, 5, 1, true, 9));
    const b = calculateSaju({ year: 2017, month: 6, day: 24, hour: 9, minute: 0, calendar: 'solar', gender: 'female' });
    expect(a.time.solarDate).toEqual({ year: 2017, month: 6, day: 24 });
    expect(a.pillars).toEqual(b.pillars);
    expect(a.input.isLeapMonth).toBe(true);
  });
});

describe('태어난 시간을 모를 때', () => {
  const unknown = calculateSaju({ year: 1995, month: 9, day: 12, hour: null, calendar: 'solar', gender: 'female' });
  const known = calculateSaju({ year: 1995, month: 9, day: 12, hour: 14, minute: 0, calendar: 'solar', gender: 'female' });

  it('시주 없이 여섯 글자로 계산한다', () => {
    expect(unknown.pillars.hour).toBeNull();
    expect(unknown.time.hourKnown).toBe(false);
    expect(unknown.time.solarTime).toBeNull();
    expect(unknown.elements.total).toBe(6);
    expect(Object.values(unknown.tenGods.counts).reduce((a, b) => a + b, 0)).toBe(5);
    expect(unknown.time.notes.join(' ')).toContain('여섯 글자');
    expect(unknown.daeun.approximate).toBe(true);
  });

  it('연·월·일주는 시간을 알 때와 같다', () => {
    expect(unknown.pillars.year).toEqual(known.pillars.year);
    expect(unknown.pillars.month).toEqual(known.pillars.month);
    expect(unknown.pillars.day).toEqual(known.pillars.day);
    expect(known.elements.total).toBe(8);
  });

  it('hour를 아예 생략해도 같다', () => {
    const omitted = calculateSaju({ year: 1995, month: 9, day: 12, calendar: 'solar', gender: 'female' });
    expect(JSON.stringify(omitted)).toBe(JSON.stringify(unknown));
  });

  it('신강/신약은 시주를 뺀 자리만으로 다시 계산한다 (0~100)', () => {
    expect(unknown.strength.score).toBeGreaterThanOrEqual(0);
    expect(unknown.strength.score).toBeLessThanOrEqual(100);
  });

  it('절기가 드는 날이면 연·월주가 달라질 수 있다고 알려 준다', () => {
    const c = calculateSaju({ year: 2024, month: 2, day: 4, hour: null, calendar: 'solar', gender: 'male' });
    expect(c.time.notes.join(' ')).toContain('입춘');
    const plain = calculateSaju({ year: 2024, month: 2, day: 20, hour: null, calendar: 'solar', gender: 'male' });
    expect(plain.time.notes).toHaveLength(1);
  });
});
