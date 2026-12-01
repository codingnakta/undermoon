import { describe, expect, it } from 'vitest';
import { koreanWallToUtc, seoulOffsetMinutesAt, solarTimeWallMs, formatWall } from '@/lib/saju/time';

const iso = (ms: number) => new Date(ms).toISOString();

describe('한국 표준시·서머타임 표', () => {
  it('런타임의 tz database(Asia/Seoul)와 1908~2050년 전 구간에서 일치한다', () => {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', timeZoneName: 'longOffset' });
    const intlOffset = (ms: number) => {
      const tz = fmt.formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')!.value;
      const m = tz.match(/GMT([+-])(\d\d):(\d\d)/)!;
      return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
    };
    // 6시간 간격으로 훑는다 (전환은 모두 그보다 드물다)
    for (let ms = Date.UTC(1908, 4, 1); ms < Date.UTC(2051, 0, 1); ms += 6 * 3600_000) {
      if (seoulOffsetMinutesAt(ms) !== intlOffset(ms)) {
        throw new Error(`불일치: ${iso(ms)} 표=${seoulOffsetMinutesAt(ms)} tz=${intlOffset(ms)}`);
      }
    }
  });

  it('시대별 UTC 차이', () => {
    expect(koreanWallToUtc(1950, 1, 1, 12, 0).offsetMinutes).toBe(540);
    expect(koreanWallToUtc(1957, 1, 1, 12, 0).offsetMinutes).toBe(510); // +8:30 시기
    expect(koreanWallToUtc(1961, 8, 9, 12, 0).offsetMinutes).toBe(510);
    expect(koreanWallToUtc(1961, 8, 10, 12, 0).offsetMinutes).toBe(540);
    expect(koreanWallToUtc(2000, 1, 1, 12, 0).offsetMinutes).toBe(540);
  });

  it('서머타임 기간', () => {
    const a = koreanWallToUtc(1988, 7, 1, 12, 0);
    expect(a).toMatchObject({ offsetMinutes: 600, dst: true });
    expect(iso(a.utcMs)).toBe('1988-07-01T02:00:00.000Z');
    const b = koreanWallToUtc(1957, 7, 1, 12, 0); // +8:30 시기의 서머타임
    expect(b).toMatchObject({ offsetMinutes: 570, dst: true });
    const c = koreanWallToUtc(1949, 7, 1, 12, 0);
    expect(c).toMatchObject({ offsetMinutes: 600, dst: true });
    expect(koreanWallToUtc(1988, 12, 1, 12, 0).dst).toBe(false);
    expect(koreanWallToUtc(1989, 7, 1, 12, 0).dst).toBe(false);
  });

  it('서머타임 전환 순간: 건너뛴 시각과 두 번 지나간 시각', () => {
    // 1988-05-08 02:00 → 03:00 으로 건너뜀
    const gap = koreanWallToUtc(1988, 5, 8, 2, 30);
    expect(gap.nonexistent).toBe(true);
    expect(gap.offsetMinutes).toBe(540);
    // 1988-10-09 03:00 → 02:00 으로 되돌림: 02:30은 두 번 있었다
    const twice = koreanWallToUtc(1988, 10, 9, 2, 30);
    expect(twice.ambiguous).toBe(true);
    expect(twice.dst).toBe(true);
  });

  it('경도 보정: 같은 정오라도 시대에 따라 태양시가 다르다', () => {
    const solar = (y: number, mo: number, d: number, h: number, mi: number) =>
      formatWall(solarTimeWallMs(koreanWallToUtc(y, mo, d, h, mi).utcMs, 127.5));
    expect(solar(2000, 1, 1, 12, 0)).toBe('2000-01-01 11:30'); // +9:00 시계는 30분 빠르다
    expect(solar(1957, 1, 1, 12, 0)).toBe('1957-01-01 12:00'); // +8:30 시계는 태양시와 같다
    expect(solar(1988, 7, 1, 12, 0)).toBe('1988-07-01 10:30'); // 서머타임은 1시간 30분 빠르다
  });
});
