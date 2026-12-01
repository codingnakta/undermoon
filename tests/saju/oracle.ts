/**
 * 대조용 만세력(lunar-javascript). 서비스 코드에서는 쓰지 않고 테스트에서만 쓴다.
 * 이 라이브러리는 입력 시각을 중국 표준시(UTC+8) 시계로 해석하므로,
 * 연·월주는 "UTC+8 시계", 일·시주는 "경도 보정한 태양시 시계"로 바꿔 넣어 비교한다.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Solar, Lunar } = require('lunar-javascript') as any;

export { Solar, Lunar };

function eightCharAt(wallMs: number, sect: 1 | 2) {
  const d = new Date(wallMs);
  const ec = Solar.fromYmdHms(
    d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(),
  ).getLunar().getEightChar();
  ec.setSect(sect);
  return ec;
}

/** 절대 시각 기준 연주·월주 */
export function oracleYearMonth(utcMs: number): { year: string; month: string } {
  const ec = eightCharAt(utcMs + 8 * 3600_000, 2);
  return { year: ec.getYear(), month: ec.getMonth() };
}

/** 태양시 시계 기준 일주·시주. ziStart = 23시에 날이 바뀜 */
export function oracleDayHour(solarWallMs: number, dayBoundary: 'ziStart' | 'midnight') {
  const ec = eightCharAt(solarWallMs, dayBoundary === 'ziStart' ? 1 : 2);
  return { day: ec.getDay() as string, hour: ec.getTime() as string };
}

/** 대운: 방향, 간지 목록, 시작 시각 */
export function oracleDaeun(utcMs: number, male: boolean) {
  const ec = eightCharAt(utcMs + 8 * 3600_000, 2);
  const yun = ec.getYun(male ? 1 : 0, 2);
  const start = yun.getStartSolar();
  return {
    forward: yun.isForward() as boolean,
    ganji: (yun.getDaYun() as any[]).slice(1, 9).map((d) => d.getGanZhi() as string),
    startUtcMs: Date.UTC(start.getYear(), start.getMonth() - 1, start.getDay()) - 8 * 3600_000,
  };
}

/** 재현 가능한 난수 */
export function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x1_0000_0000;
  };
}
