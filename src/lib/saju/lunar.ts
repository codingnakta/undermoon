/**
 * 음력 → 양력 변환. 한국천문연구원 자료를 담은 korean-lunar-calendar를 쓴다.
 * 한국 음력과 중국 음력은 일부 연도에서 날짜·윤달이 다르므로 한국 기준 자료가 필요하다.
 */
import KoreanLunarCalendar from 'korean-lunar-calendar';

export class SajuInputError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'SajuInputError';
  }
}

export function lunarToSolar(
  year: number, month: number, day: number, isLeapMonth: boolean,
): { year: number; month: number; day: number } {
  const cal = new KoreanLunarCalendar();
  const ok = cal.setLunarDate(year, month, day, isLeapMonth);
  if (!ok) throw new SajuInputError('존재하지 않는 음력 날짜입니다.', 'INVALID_LUNAR_DATE');
  const s = cal.getSolarCalendar();
  // 없는 날짜(작은달의 30일 등)를 걸러내기 위해 양력으로 바꾼 값을 다시 음력으로 되돌려 확인한다.
  const check = new KoreanLunarCalendar();
  check.setSolarDate(s.year, s.month, s.day);
  const back = check.getLunarCalendar();
  if (
    back.year !== year || back.month !== month || back.day !== day ||
    Boolean(back.intercalation) !== isLeapMonth
  ) {
    throw new SajuInputError('존재하지 않는 음력 날짜입니다. 윤달 여부를 확인해 주세요.', 'INVALID_LUNAR_DATE');
  }
  return { year: s.year, month: s.month, day: s.day };
}
