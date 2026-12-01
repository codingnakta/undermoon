import { describe, expect, it } from 'vitest';
import { calculateSaju } from '@/lib/saju';
import { solarTermsOfYear } from '@/lib/saju/solarTerms';
import { koreanWallToUtc, solarTimeWallMs } from '@/lib/saju/time';
import type { BirthInput, SajuChart } from '@/lib/saju';
import { oracleDayHour, oracleYearMonth, seededRandom } from './oracle';

const solar = (year: number, month: number, day: number, hour: number | null = 12, minute = 0): BirthInput =>
  ({ year, month, day, hour, minute, calendar: 'solar', gender: 'male' });

const eight = (c: SajuChart) =>
  [c.pillars.year, c.pillars.month, c.pillars.day, c.pillars.hour].map((p) => p?.hanja ?? '--').join(' ');

describe('여덟 글자: 알려진 사례', () => {
  it('2000-01-01 12:00 → 己卯 丙子 戊午 戊午', () => {
    const c = calculateSaju(solar(2000, 1, 1, 12, 0));
    expect(eight(c)).toBe('己卯 丙子 戊午 戊午');
    expect(c.dayMaster).toMatchObject({ key: 'mu-to', label: '무토', element: 'earth', yang: true });
    expect(c.pillars.day.ko).toBe('무오');
  });

  it('60갑자의 기준일: 1949-10-01은 갑자일', () => {
    expect(calculateSaju(solar(1949, 10, 1, 12, 0)).pillars.day.hanja).toBe('甲子');
  });

  it('연주는 60년마다, 일주는 60일마다 되풀이된다', () => {
    const a = calculateSaju(solar(1984, 6, 15));
    const b = calculateSaju(solar(2044, 6, 15));
    expect(a.pillars.year.hanja).toBe('甲子');
    expect(b.pillars.year.hanja).toBe('甲子');
    const d1 = calculateSaju(solar(2001, 3, 1));
    const d2 = calculateSaju(solar(2001, 4, 30)); // 60일 뒤
    expect(d2.pillars.day.hanja).toBe(d1.pillars.day.hanja);
  });
});

describe('절기 경계', () => {
  it('2024년 입춘(2월 4일 17:27) 직전과 직후에 연주와 월주가 바뀐다', () => {
    const before = calculateSaju(solar(2024, 2, 4, 17, 20));
    const after = calculateSaju(solar(2024, 2, 4, 17, 35));
    expect(before.pillars.year.hanja).toBe('癸卯');
    expect(before.pillars.month.hanja).toBe('乙丑');
    expect(after.pillars.year.hanja).toBe('甲辰');
    expect(after.pillars.month.hanja).toBe('丙寅');
    // 같은 날이므로 일주는 같다
    expect(after.pillars.day.hanja).toBe(before.pillars.day.hanja);
  });

  it('1월 1일이 아니라 입춘에 띠가 바뀐다', () => {
    expect(calculateSaju(solar(2024, 1, 15)).pillars.year.branch.animal).toBe('토끼');
    expect(calculateSaju(solar(2024, 3, 15)).pillars.year.branch.animal).toBe('용');
  });

  it('1912~2049년 모든 절기(1,656개)의 직전과 직후에 월지가 정확히 넘어간다', () => {
    for (let y = 1912; y <= 2049; y += 1) {
      for (const term of solarTermsOfYear(y)) {
        const at = (deltaMin: number) => {
          // 절대 시각을 당시 한국 시계로 바꿔 입력으로 넣는다
          const ms = Math.floor(term.utcMs / 60_000) * 60_000 + deltaMin * 60_000;
          for (const off of [510, 540, 570, 600]) {
            const w = new Date(ms + off * 60_000);
            const args = [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes()] as const;
            if (koreanWallToUtc(...args).utcMs === ms) return calculateSaju(solar(...args));
          }
          throw new Error('시계 시각으로 바꾸지 못함');
        };
        const before = at(-1);
        const after = at(2);
        expect(after.pillars.month.branch.index).toBe(term.branch);
        expect(before.pillars.month.branch.index).toBe((term.branch + 11) % 12);
      }
    }
  });
});

describe('자시와 자정', () => {
  it('보정 후 23시가 넘으면 일주가 다음 날로 넘어간다 (기본값)', () => {
    // 시계 23:20 → 태양시 22:50 (해시, 아직 당일)
    const hae = calculateSaju(solar(2000, 1, 1, 23, 20));
    expect(hae.time.solarTime).toBe('2000-01-01 22:50');
    expect(hae.pillars.day.hanja).toBe('戊午');
    expect(hae.pillars.hour!.hanja).toBe('癸亥');
    // 시계 23:40 → 태양시 23:10 (자시, 다음 날 일주)
    const ja = calculateSaju(solar(2000, 1, 1, 23, 40));
    expect(ja.time.solarTime).toBe('2000-01-01 23:10');
    expect(ja.pillars.day.hanja).toBe('己未');
    expect(ja.pillars.hour!.hanja).toBe('甲子');
  });

  it('자정 기준(야자시) 설정에서는 23시대에 일주가 그대로이고 시주만 다음 날 기준이다', () => {
    const ja = calculateSaju(solar(2000, 1, 1, 23, 40), { dayBoundary: 'midnight' });
    expect(ja.pillars.day.hanja).toBe('戊午');
    expect(ja.pillars.hour!.hanja).toBe('甲子');
  });

  it('시계로는 자정이 지났어도 태양시가 전날이면 전날 기준으로 본다', () => {
    // 시계 1월 2일 00:20 → 태양시 1월 1일 23:50
    const c = calculateSaju(solar(2000, 1, 2, 0, 20));
    expect(c.time.solarTime).toBe('2000-01-01 23:50');
    expect(c.pillars.day.hanja).toBe('己未'); // 23시 이후라 다음 날(1월 2일) 일주
    const m = calculateSaju(solar(2000, 1, 2, 0, 20), { dayBoundary: 'midnight' });
    expect(m.pillars.day.hanja).toBe('戊午'); // 자정 기준이면 아직 1월 1일
    // 시계 00:40 → 태양시 00:10 이면 두 방식이 같다
    const later = calculateSaju(solar(2000, 1, 2, 0, 40));
    const laterM = calculateSaju(solar(2000, 1, 2, 0, 40), { dayBoundary: 'midnight' });
    expect(later.pillars.day.hanja).toBe('己未');
    expect(laterM.pillars.day.hanja).toBe('己未');
    expect(later.pillars.hour!.hanja).toBe('甲子');
  });

  it('시지는 두 시간 단위로 바뀐다 (태양시 기준)', () => {
    const branchAt = (h: number, mi: number) => calculateSaju(solar(2010, 5, 5, h, mi)).pillars.hour!.branch.ko;
    expect(branchAt(1, 29)).toBe('자'); // 태양시 00:59
    expect(branchAt(1, 30)).toBe('축'); // 태양시 01:00
    expect(branchAt(11, 29)).toBe('사');
    expect(branchAt(11, 30)).toBe('오');
    expect(branchAt(13, 30)).toBe('미');
  });
});

describe('표준시가 달랐던 시기와 서머타임', () => {
  it('1954~61년(+8:30)에는 시계 시각이 그대로 태양시다', () => {
    const c = calculateSaju(solar(1957, 1, 1, 11, 10));
    expect(c.time.clockOffsetMinutes).toBe(510);
    expect(c.time.solarTime).toBe('1957-01-01 11:10');
    expect(c.pillars.hour!.branch.ko).toBe('오');
    // 같은 시계 시각이라도 1970년(+9:00)이면 태양시 10:40 → 사시
    expect(calculateSaju(solar(1970, 1, 1, 11, 10)).pillars.hour!.branch.ko).toBe('사');
  });

  it('서머타임 기간에는 1시간을 더 뺀다', () => {
    const c = calculateSaju(solar(1988, 7, 1, 12, 0));
    expect(c.time.dst).toBe(true);
    expect(c.time.solarTime).toBe('1988-07-01 10:30');
    expect(c.pillars.hour!.branch.ko).toBe('사');
    expect(c.time.notes.join(' ')).toContain('서머타임');
  });

  it('서머타임 중 자정 직후에 태어나면 일주는 전날 기준이 된다', () => {
    // 시계 7월 1일 00:10 → 태양시 6월 30일 22:40
    const c = calculateSaju(solar(1988, 7, 1, 0, 10));
    expect(c.time.solarTime).toBe('1988-06-30 22:40');
    expect(c.pillars.day.hanja).toBe(calculateSaju(solar(1988, 6, 30, 12, 0)).pillars.day.hanja);
    expect(c.pillars.hour!.branch.ko).toBe('해');
  });
});

describe('대조용 만세력과의 일치 (무작위 6,000건)', () => {
  for (const dayBoundary of ['ziStart', 'midnight'] as const) {
    it(`1920~2045년 무작위 생년월일시 3,000건의 여덟 글자가 모두 일치한다 (${dayBoundary})`, () => {
      const rnd = seededRandom(dayBoundary === 'ziStart' ? 20270101 : 19880917);
      const allTerms = new Map<number, number[]>();
      const nearTerm = (utcMs: number) => {
        const y = new Date(utcMs).getUTCFullYear();
        for (const yy of [y - 1, y, y + 1]) {
          if (!allTerms.has(yy)) allTerms.set(yy, solarTermsOfYear(yy).map((t) => t.utcMs));
          if (allTerms.get(yy)!.some((t) => Math.abs(t - utcMs) < 3 * 60_000)) return true;
        }
        return false;
      };
      let checked = 0;
      while (checked < 3000) {
        const input = solar(
          1920 + Math.floor(rnd() * 126), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28),
          Math.floor(rnd() * 24), Math.floor(rnd() * 60),
        );
        const clock = koreanWallToUtc(input.year, input.month, input.day, input.hour!, input.minute!);
        // 두 계산의 절기 시각이 최대 1분쯤 다르므로 절기 3분 이내는 건너뛴다 (경계는 위에서 따로 검증)
        if (clock.nonexistent || nearTerm(clock.utcMs)) continue;
        const mine = calculateSaju(input, { dayBoundary });
        const ym = oracleYearMonth(clock.utcMs);
        const dh = oracleDayHour(solarTimeWallMs(clock.utcMs, 127.5), dayBoundary);
        const expected = `${ym.year} ${ym.month} ${dh.day} ${dh.hour}`;
        if (eight(mine) !== expected) {
          throw new Error(`불일치 ${JSON.stringify(input)}: 계산=${eight(mine)} 대조=${expected}`);
        }
        checked++;
      }
      expect(checked).toBe(3000);
    });
  }
});

describe('입력 검증', () => {
  it('없는 날짜와 범위를 벗어난 값은 거절한다', () => {
    expect(() => calculateSaju(solar(2001, 2, 29))).toThrow('존재하지 않는 날짜');
    expect(() => calculateSaju(solar(2000, 13, 1))).toThrow();
    expect(() => calculateSaju(solar(1899, 1, 1))).toThrow();
    expect(() => calculateSaju(solar(2000, 1, 1, 24, 0))).toThrow();
    expect(() => calculateSaju(solar(2000, 1, 1, 12, 60))).toThrow();
    expect(() => calculateSaju({ ...solar(2000, 1, 1), gender: 'x' as never })).toThrow();
  });

  it('같은 입력은 항상 같은 결과를 낸다', () => {
    const a = calculateSaju(solar(1993, 8, 21, 7, 45));
    const b = calculateSaju(solar(1993, 8, 21, 7, 45));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
