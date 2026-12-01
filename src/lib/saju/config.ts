import type { SajuConfig } from './types';

/**
 * 계산 기준 기본값. 학파마다 갈리는 선택은 여기서 한 번에 바꾼다.
 * 근거는 docs/saju-engine.md 참고.
 */
export const DEFAULT_SAJU_CONFIG: SajuConfig = {
  longitude: 127.5,
  dayBoundary: 'ziStart',
  targetYear: 2027,
};

/** 지원하는 출생 연도 범위 (음력 변환 자료와 표준시 표의 범위) */
export const MIN_BIRTH_YEAR = 1900;
export const MAX_BIRTH_YEAR = 2050;
