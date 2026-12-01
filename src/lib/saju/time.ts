/**
 * 한국 시계 시각 ↔ 절대 시각(UTC) 변환.
 *
 * 한국은 표준시가 여러 번 바뀌었고 서머타임도 시행했다. 사용자가 입력하는 시각은
 * "태어난 당시의 시계"이므로, 당시 UTC 차이를 적용해야 절대 시각이 나온다.
 * 아래 표는 IANA tz database의 Asia/Seoul 기록과 같다 (tests/saju/time.test.ts에서 대조).
 */

/** [이 UTC 시각부터, UTC와의 차이(분)] */
const SEOUL_OFFSET_TABLE: Array<[string, number]> = [
  ['1908-03-31T15:32:08Z', 510], // 한국 표준시 +8:30 시행
  ['1911-12-31T15:30:00Z', 540], // +9:00
  ['1948-05-31T15:00:00Z', 600], // 서머타임
  ['1948-09-12T14:00:00Z', 540],
  ['1949-04-02T15:00:00Z', 600],
  ['1949-09-10T14:00:00Z', 540],
  ['1950-03-31T15:00:00Z', 600],
  ['1950-09-09T14:00:00Z', 540],
  ['1951-05-05T15:00:00Z', 600],
  ['1951-09-08T14:00:00Z', 540],
  ['1954-03-20T15:00:00Z', 510], // +8:30
  ['1955-05-04T15:30:00Z', 570], // 서머타임 (+8:30 기준)
  ['1955-09-08T14:30:00Z', 510],
  ['1956-05-19T15:30:00Z', 570],
  ['1956-09-29T14:30:00Z', 510],
  ['1957-05-04T15:30:00Z', 570],
  ['1957-09-21T14:30:00Z', 510],
  ['1958-05-03T15:30:00Z', 570],
  ['1958-09-20T14:30:00Z', 510],
  ['1959-05-02T15:30:00Z', 570],
  ['1959-09-19T14:30:00Z', 510],
  ['1960-04-30T15:30:00Z', 570],
  ['1960-09-17T14:30:00Z', 510],
  ['1961-08-09T15:30:00Z', 540], // +9:00
  ['1987-05-09T17:00:00Z', 600], // 서머타임 (서울올림픽 전후)
  ['1987-10-10T17:00:00Z', 540],
  ['1988-05-07T17:00:00Z', 600],
  ['1988-10-08T17:00:00Z', 540],
];

/** 1908년 4월 이전 서울 지방평균시 (+8:27:52) */
const SEOUL_LMT_MINUTES = 507 + 52 / 60;

const TABLE_MS: Array<[number, number]> = SEOUL_OFFSET_TABLE.map(([iso, off]) => [Date.parse(iso), off]);
const SUMMER_OFFSETS = new Set([570, 600]);
const ALL_OFFSETS = [SEOUL_LMT_MINUTES, 510, 540, 570, 600];

export const MINUTE = 60_000;
export const DAY = 86_400_000;

/** 주어진 순간에 한국 시계가 UTC보다 몇 분 빨랐는지 */
export function seoulOffsetMinutesAt(utcMs: number): number {
  let offset = SEOUL_LMT_MINUTES;
  for (const [from, off] of TABLE_MS) {
    if (utcMs >= from) offset = off;
    else break;
  }
  return offset;
}

export interface WallToUtcResult {
  utcMs: number;
  offsetMinutes: number;
  dst: boolean;
  /** 시계를 되돌려 같은 시각이 두 번 있었던 경우 */
  ambiguous: boolean;
  /** 시계를 앞당겨 존재하지 않는 시각인 경우 */
  nonexistent: boolean;
}

/** 시계 시각(연월일시분)을 UTC 기준 ms처럼 다루는 값으로 만든다 */
export function wallMs(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute);
}

/**
 * 당시 한국 시계 시각을 절대 시각으로 바꾼다.
 * - 같은 시각이 두 번 있으면(서머타임 종료) 먼저 온 쪽(서머타임 중)으로 본다.
 * - 존재하지 않는 시각이면(서머타임 시작) 전환 전 기준으로 계산한다.
 */
export function koreanWallToUtc(
  year: number, month: number, day: number, hour: number, minute: number,
): WallToUtcResult {
  const wall = wallMs(year, month, day, hour, minute);
  const candidates = ALL_OFFSETS
    .map((off) => ({ off, utcMs: wall - off * MINUTE }))
    .filter((c) => seoulOffsetMinutesAt(c.utcMs) === c.off)
    .sort((a, b) => a.utcMs - b.utcMs);

  if (candidates.length > 0) {
    const pick = candidates[0]!;
    return {
      utcMs: pick.utcMs,
      offsetMinutes: pick.off,
      dst: SUMMER_OFFSETS.has(pick.off),
      ambiguous: candidates.length > 1,
      nonexistent: false,
    };
  }
  const before = seoulOffsetMinutesAt(wall - 600 * MINUTE - 2 * 60 * MINUTE);
  return {
    utcMs: wall - before * MINUTE,
    offsetMinutes: before,
    dst: SUMMER_OFFSETS.has(before),
    ambiguous: false,
    nonexistent: true,
  };
}

/** 경도 보정한 지방평균태양시를 "시계 시각처럼 읽는 ms"로 돌려준다 */
export function solarTimeWallMs(utcMs: number, longitude: number): number {
  return utcMs + Math.round(longitude * 4 * MINUTE);
}

export interface WallParts { year: number; month: number; day: number; hour: number; minute: number }

export function partsOfWallMs(ms: number): WallParts {
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function formatWall(ms: number, withTime = true): string {
  const p = partsOfWallMs(ms);
  const date = `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
  return withTime ? `${date} ${pad(p.hour)}:${pad(p.minute)}` : date;
}

/** 절대 시각을 그 순간의 한국 날짜(YYYY-MM-DD)로 */
export function koreanDateOf(utcMs: number): string {
  return formatWall(utcMs + seoulOffsetMinutesAt(utcMs) * MINUTE, false);
}

/** 달력 날짜(UTC ms로 표현)의 율리우스 적일 */
export function julianDayNumber(wall: number): number {
  return Math.floor(wall / DAY) + 2440588;
}
