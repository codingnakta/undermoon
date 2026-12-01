import { describe, expect, it } from 'vitest';
import { calculateSaju, currentDaeun } from '@/lib/saju';
import { tenGodOf, STEMS } from '@/lib/saju/constants';
import { strengthLevelOf } from '@/lib/saju/analysis';
import { koreanWallToUtc } from '@/lib/saju/time';
import type { BirthInput, Gender } from '@/lib/saju';
import { oracleDaeun, seededRandom } from './oracle';

const solar = (year: number, month: number, day: number, hour: number | null, minute: number, gender: Gender): BirthInput =>
  ({ year, month, day, hour, minute, calendar: 'solar', gender });
const stem = (ko: string) => STEMS.findIndex((s) => s.ko === ko);

describe('십성', () => {
  it('갑목 일간 기준 열 가지 십성', () => {
    const expected: Record<string, string> = {
      갑: '비견', 을: '겁재', 병: '식신', 정: '상관', 무: '편재',
      기: '정재', 경: '편관', 신: '정관', 임: '편인', 계: '정인',
    };
    for (const [ko, god] of Object.entries(expected)) expect(tenGodOf(stem('갑'), stem(ko))).toBe(god);
  });

  it('음간 일간(정화) 기준', () => {
    expect(tenGodOf(stem('정'), stem('임'))).toBe('정관');
    expect(tenGodOf(stem('정'), stem('계'))).toBe('편관');
    expect(tenGodOf(stem('정'), stem('갑'))).toBe('정인');
    expect(tenGodOf(stem('정'), stem('경'))).toBe('정재');
    expect(tenGodOf(stem('정'), stem('기'))).toBe('식신');
  });

  it('지지의 십성은 본기로 따진다 (2000-01-01 12:00, 무토 일간)', () => {
    const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));
    expect(c.pillars.year.stemTenGod).toBe('겁재'); // 기토
    expect(c.pillars.year.branchTenGod).toBe('정관'); // 묘(을목)
    expect(c.pillars.month.stemTenGod).toBe('편인'); // 병화
    expect(c.pillars.month.branchTenGod).toBe('정재'); // 자(계수)
    expect(c.pillars.day.stemTenGod).toBeNull();
    expect(c.pillars.day.branchTenGod).toBe('정인'); // 오(정화)
    expect(Object.values(c.tenGods.counts).reduce((a, b) => a + b, 0)).toBe(7);
    expect(Object.values(c.tenGods.groups).reduce((a, b) => a + b, 0)).toBe(7);
  });
});

describe('오행 분포와 신강/신약', () => {
  const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));

  it('글자 수의 합은 8이고 비율의 합은 100이다', () => {
    expect(c.elements.counts).toEqual({ wood: 1, fire: 3, earth: 3, metal: 0, water: 1 });
    expect(c.elements.total).toBe(8);
    expect(Object.values(c.elements.percent).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
    expect(c.elements.dominant).toEqual(['fire', 'earth']);
    expect(c.elements.lacking).toEqual(['metal']);
  });

  it('신강/신약 점수: 가중치 합으로 계산된다', () => {
    // 무토 일간을 돕는 것은 토(비겁)와 화(인성):
    // 연간 기토 8 + 월간 병화 12 + 일지 오화 18 + 시간 무토 12 + 시지 오화 12 = 62
    expect(c.strength.score).toBe(62);
    expect(c.strength.level).toBe('strong');
    expect(c.strength.label).toBe('신강');
    expect(c.strength.favorableElements.sort()).toEqual(['metal', 'water', 'wood']);
    expect(c.strength.unfavorableElements.sort()).toEqual(['earth', 'fire']);
  });

  it('구간 경계', () => {
    expect(strengthLevelOf(24)).toBe('very-weak');
    expect(strengthLevelOf(25)).toBe('weak');
    expect(strengthLevelOf(45)).toBe('balanced');
    expect(strengthLevelOf(55)).toBe('balanced');
    expect(strengthLevelOf(56)).toBe('strong');
    expect(strengthLevelOf(76)).toBe('very-strong');
  });

  it('이로운 오행과 부담되는 오행은 겹치지 않고 합치면 다섯 가지다', () => {
    const rnd = seededRandom(7);
    for (let i = 0; i < 300; i++) {
      const x = calculateSaju(solar(1960 + Math.floor(rnd() * 60), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), 0, 'female'));
      const all = [...x.strength.favorableElements, ...x.strength.unfavorableElements];
      expect(new Set(all).size).toBe(5);
      expect(all).toHaveLength(5);
    }
  });
});

describe('대운', () => {
  it('방향: 양년생 남자·음년생 여자는 순행', () => {
    // 2000년은 경진년(양)이 아니라 입춘 전이라 기묘년(음)
    expect(calculateSaju(solar(2000, 1, 1, 12, 0, 'male')).daeun.forward).toBe(false);
    expect(calculateSaju(solar(2000, 1, 1, 12, 0, 'female')).daeun.forward).toBe(true);
    // 2000년 6월은 경진년(양)
    expect(calculateSaju(solar(2000, 6, 1, 12, 0, 'male')).daeun.forward).toBe(true);
    expect(calculateSaju(solar(2000, 6, 1, 12, 0, 'female')).daeun.forward).toBe(false);
  });

  it('월주에서 한 칸씩 이어진다 (역행 예: 병자월 → 을해, 갑술, 계유)', () => {
    const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));
    expect(c.daeun.cycles.slice(0, 3).map((d) => d.pillar.hanja)).toEqual(['乙亥', '甲戌', '癸酉']);
    expect(c.daeun.cycles).toHaveLength(10);
    expect(c.daeun.cycles[1]!.startAge - c.daeun.cycles[0]!.startAge).toBeCloseTo(10, 5);
  });

  it('시작 나이: 지난 절기(대설 1999-12-07)까지 약 24.7일 ÷ 3 ≈ 8.2세', () => {
    const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));
    expect(c.daeun.startAge).toBeCloseTo(8.2, 1);
    expect(c.daeun.startAgeRounded).toBe(8);
    expect(c.daeun.cycles[0]!.startYear).toBe(2008);
  });

  it('무작위 1,000건의 방향·간지·시작 시점이 대조용 만세력과 일치한다', () => {
    const rnd = seededRandom(424242);
    let checked = 0;
    while (checked < 1000) {
      const gender: Gender = rnd() < 0.5 ? 'male' : 'female';
      const input = solar(1930 + Math.floor(rnd() * 100), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), Math.floor(rnd() * 60), gender);
      const clock = koreanWallToUtc(input.year, input.month, input.day, input.hour!, input.minute!);
      if (clock.nonexistent) continue;
      const mine = calculateSaju(input);
      const ref = oracleDaeun(clock.utcMs, gender === 'male');
      // 절기 바로 근처에서는 두 계산의 절기 시각 차이로 월주가 달라질 수 있어 건너뛴다
      if (mine.daeun.startAge < 0.01 || mine.daeun.startAge > 10.4) continue;
      expect(mine.daeun.forward).toBe(ref.forward);
      expect(mine.daeun.cycles.slice(0, 8).map((d) => d.pillar.hanja)).toEqual(ref.ganji);
      const myStart = clock.utcMs + (mine.daeun.cycles[0]!.startAge * 365.2425 * 86_400_000);
      // 대조용은 일 단위로 환산하므로 40일 이내면 같은 것으로 본다
      expect(Math.abs(myStart - ref.startUtcMs)).toBeLessThan(40 * 86_400_000);
      checked++;
    }
  });

  it('지금 지나는 대운을 찾는다', () => {
    const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));
    expect(currentDaeun(c, 2005, 1)).toBeNull();
    expect(currentDaeun(c, 2010, 1)!.pillar.hanja).toBe('乙亥');
    expect(currentDaeun(c, 2027, 6)!.pillar.hanja).toBe('甲戌');
    expect(currentDaeun(c, 2028, 12)!.pillar.hanja).toBe('癸酉');
  });
});

describe('세운과 월운', () => {
  const c = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'));

  it('2027년은 정미년이고 임인월부터 계축월까지 12달이다', () => {
    expect(c.yearly.year).toBe(2027);
    expect(c.yearly.pillar.hanja).toBe('丁未');
    expect(c.yearly.months.map((m) => m.pillar.hanja)).toEqual([
      '壬寅', '癸卯', '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥', '壬子', '癸丑',
    ]);
    expect(c.yearly.months[0]).toMatchObject({ termName: '입춘', startDate: '2027-02-04', label: '2월' });
    expect(c.yearly.months[11]).toMatchObject({ termName: '소한', label: '1월' });
  });

  it('달과 달 사이에 빈 날이나 겹치는 날이 없다', () => {
    const months = c.yearly.months;
    for (let i = 1; i < months.length; i++) {
      const prevEnd = Date.parse(months[i - 1]!.endDate);
      expect(Date.parse(months[i]!.startDate) - prevEnd).toBe(86_400_000);
    }
    expect(months[11]!.endDate).toBe('2028-02-03'); // 2028년 입춘(2월 4일) 전날
  });

  it('월별 흐름 점수: 이로운 오행이면 힘줄 달, 부담되는 오행이면 쉬어갈 달', () => {
    // 무토 신강 → 목·금·수가 이롭고 화·토가 부담
    const byHanja = Object.fromEntries(c.yearly.months.map((m) => [m.pillar.hanja, m]));
    expect(byHanja['壬寅']).toMatchObject({ score: 1, level: 'push' }); // 수 + 목
    expect(byHanja['丙午']).toMatchObject({ score: -1, level: 'rest' }); // 화 + 화, 일지 오와 자형
    expect(byHanja['壬子']).toMatchObject({ score: 0.7, level: 'push' }); // 수 + 수, 일지 오와 충(-0.3)
    expect(byHanja['壬子']!.relationsWithDayBranch).toContain('충');
    expect(byHanja['丁未']!.relationsWithDayBranch).toContain('육합'); // 오미합
    expect(c.yearly.pushMonths).toEqual([1, 2, 10, 11]);
    expect(c.yearly.restMonths).toEqual([5, 6]);
    for (const m of c.yearly.months) {
      expect(m.score).toBeGreaterThanOrEqual(-1);
      expect(m.score).toBeLessThanOrEqual(1);
    }
  });

  it('대상 연도는 설정으로 바꿀 수 있다', () => {
    const y = calculateSaju(solar(2000, 1, 1, 12, 0, 'male'), { targetYear: 2028 });
    expect(y.yearly.pillar.hanja).toBe('戊申');
    expect(y.yearly.months[0]!.pillar.hanja).toBe('甲寅');
  });
});
