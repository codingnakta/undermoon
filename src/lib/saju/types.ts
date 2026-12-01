export type Element = 'wood' | 'fire' | 'earth' | 'metal' | 'water';
export type Gender = 'male' | 'female';
export type CalendarType = 'solar' | 'lunar';

/** 사용자가 입력하는 출생 정보. 시각은 "태어난 당시 한국 시계" 기준이다. */
export interface BirthInput {
  year: number;
  /** 1~12 */
  month: number;
  day: number;
  /** 0~23. 모르면 null 또는 생략 */
  hour?: number | null;
  /** 0~59. 시간을 알면 분도 받는다(생략 시 0) */
  minute?: number | null;
  calendar: CalendarType;
  /** 음력 입력일 때 윤달 여부 */
  isLeapMonth?: boolean;
  gender: Gender;
}

export interface SajuConfig {
  /** 진태양시 보정에 쓰는 경도(동경). 기본 127.5 = 한국 표준시(135도)보다 30분 느림 */
  longitude: number;
  /**
   * 날이 바뀌는 시점.
   * - ziStart: 자시가 시작되는 23시(보정 후)에 일주가 다음 날로 넘어간다 (기본)
   * - midnight: 자정에 일주가 바뀐다. 23~24시는 야자시로, 시주의 천간만 다음 날 기준으로 잡는다
   */
  dayBoundary: 'ziStart' | 'midnight';
  /** 세운·월운을 계산할 연도 */
  targetYear: number;
}

export type TenGod =
  | '비견' | '겁재' | '식신' | '상관' | '편재'
  | '정재' | '편관' | '정관' | '편인' | '정인';

export type PillarKey = 'year' | 'month' | 'day' | 'hour';

export interface StemInfo {
  index: number;
  hanja: string;
  ko: string;
  element: Element;
  yang: boolean;
}

export interface BranchInfo {
  index: number;
  hanja: string;
  ko: string;
  element: Element;
  animal: string;
}

export interface Pillar {
  stem: StemInfo;
  branch: BranchInfo;
  /** 예: "갑자" */
  ko: string;
  /** 예: "甲子" */
  hanja: string;
  /** 60갑자 순번 (갑자 = 0) */
  index60: number;
  /** 일간 기준 십성. 일주의 천간(일간 자신)은 null */
  stemTenGod: TenGod | null;
  /** 지지의 본기 기준 십성 */
  branchTenGod: TenGod;
}

export type StrengthLevel = 'very-weak' | 'weak' | 'balanced' | 'strong' | 'very-strong';

export type BranchRelationType = '육합' | '반합' | '충' | '형' | '자형' | '해' | '같은 지지';
export type StemRelationType = '천간합' | '천간충' | '생' | '극' | '같은 오행';

export interface DaeunCycle {
  order: number;
  pillar: Pick<Pillar, 'ko' | 'hanja' | 'index60' | 'stem' | 'branch' | 'stemTenGod' | 'branchTenGod'>;
  /** 만 나이 기준 시작 나이 (소수 1자리) */
  startAge: number;
  /** 시작하는 양력 연·월 */
  startYear: number;
  startMonth: number;
  endYear: number;
}

export interface MonthFlow {
  /** 1 = 인월(입춘~경칩) ... 12 = 축월 */
  order: number;
  /** 이 달이 시작하는 절기 이름 */
  termName: string;
  /** 시작일·종료일(한국 날짜, YYYY-MM-DD). 종료일은 다음 절기 전날 */
  startDate: string;
  endDate: string;
  /** 화면에 쓰는 양력 월 표시 (절기 시작일이 속한 달) */
  label: string;
  pillar: Pick<Pillar, 'ko' | 'hanja' | 'index60' | 'stem' | 'branch' | 'stemTenGod' | 'branchTenGod'>;
  /** -1 ~ +1 */
  score: number;
  level: 'push' | 'steady' | 'rest';
  /** 일지와의 관계 */
  relationsWithDayBranch: BranchRelationType[];
}

export interface RarityResult {
  /** 1(가장 드묾) ~ 5 */
  grade: 1 | 2 | 3 | 4 | 5;
  /** 이만큼 드물거나 더 드문 오행 구성을 가진 사람의 비율(%) */
  topPercent: number;
  /** 같은 오행 구성을 가진 사람의 비율(%) */
  sharePercent: number;
}

export interface SajuChart {
  engineVersion: string;
  input: BirthInput;
  config: SajuConfig;
  /** 계산에 실제로 쓴 시각 정보 */
  time: {
    hourKnown: boolean;
    /** 양력 생년월일 (음력 입력이면 변환 결과) */
    solarDate: { year: number; month: number; day: number };
    /** 출생 순간 (UTC ISO). 시간을 모르면 그날 한국 시각 정오로 가정 */
    utc: string;
    /** 당시 한국 시계의 UTC 차이(분). 540 = +9:00, 510 = +8:30 */
    clockOffsetMinutes: number;
    /** 서머타임 적용 기간이었는지 */
    dst: boolean;
    /** 경도 보정 후 태양시 (YYYY-MM-DD HH:mm). 일주·시주의 기준 */
    solarTime: string | null;
    /** 계산 주의 사항 (절기 당일인데 시간 모름 등) */
    notes: string[];
  };
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour: Pillar | null };
  /** 일간. 에셋 파일명(ilgan/<key>.png)과 같은 키 */
  dayMaster: { key: string; ko: string; hanja: string; element: Element; yang: boolean; label: string };
  elements: {
    /** 글자 수 (천간 + 지지 본기) */
    counts: Record<Element, number>;
    percent: Record<Element, number>;
    total: number;
    dominant: Element[];
    lacking: Element[];
  };
  tenGods: {
    counts: Record<TenGod, number>;
    /** 비겁·식상·재성·관성·인성 묶음별 글자 수 */
    groups: Record<'비겁' | '식상' | '재성' | '관성' | '인성', number>;
  };
  strength: {
    /** 0~100. 일간을 돕는 기운의 비중 */
    score: number;
    level: StrengthLevel;
    label: string;
    favorableElements: Element[];
    unfavorableElements: Element[];
  };
  natalRelations: Array<{ a: PillarKey; b: PillarKey; kind: 'stem' | 'branch'; types: string[] }>;
  daeun: {
    forward: boolean;
    /** 전통적인 대운수(반올림한 시작 나이, 최소 1) */
    startAgeRounded: number;
    startAge: number;
    approximate: boolean;
    cycles: DaeunCycle[];
  };
  yearly: {
    year: number;
    pillar: Pick<Pillar, 'ko' | 'hanja' | 'index60' | 'stem' | 'branch' | 'stemTenGod' | 'branchTenGod'>;
    months: MonthFlow[];
    pushMonths: number[];
    restMonths: number[];
  };
  rarity: RarityResult;
}

export interface CompatBranchRelation {
  position: PillarKey;
  a: string;
  b: string;
  types: BranchRelationType[];
  points: number;
}

export interface CompatResult {
  engineVersion: string;
  /** 50~99 */
  score: number;
  /** 붉은 실 가닥 수 1~5 */
  strands: 1 | 2 | 3 | 4 | 5;
  rawPoints: number;
  dayStem: { a: string; b: string; types: StemRelationType[]; points: number };
  branches: CompatBranchRelation[];
  complements: Array<{
    /** 기운을 받는 쪽 */
    to: 'a' | 'b';
    element: Element;
    reason: 'fills-lacking' | 'favorable-day-master';
    points: number;
  }>;
  /** 가장 점수를 올린 요소와 가장 깎은 요소 (풀이문 작성용) */
  highlights: { best: string | null; caution: string | null };
}
