/**
 * 서비스 설정값. 기획서에서 "미정"이던 항목은 여기서 한 번에 바꾼다.
 * 결정 근거는 docs/decisions.md 참고.
 */

/** 서비스 이름 */
export const APP_NAME = '월하사주';
export const APP_NAME_HANJA = '月下四柱';
export const APP_TAGLINE = '달 아래에서 펼쳐 보는 여덟 글자';

/**
 * 개인 사주 풀이 가격(원). 0이면 결제 단계를 건너뛴다.
 * 1,000원 이상이면 PayApp 결제를 거쳐 연다 (PayApp의 최소 결제 금액이 1,000원이다).
 * 사용자 결정(2026-12-02): 정가 5,900원, 할인가 2,900원.
 */
export const REPORT_PRICE: number = 2900;

/** 정가(원). 화면에서 줄을 그어 보여 주는 값이고 결제 금액에는 쓰이지 않는다. 할인이 없으면 REPORT_PRICE와 같게 둔다 */
export const REPORT_LIST_PRICE: number = 5900;

/** 운영자 정보. 약관과 화면 아래에 적는다 (사용자가 준 값, 2026-12-02) */
export const OPERATOR_NAME = 'codingnakta';
export const OPERATOR_REPRESENTATIVE = '코딩낙타';
export const CONTACT_EMAIL = 'codingnakta@gmail.com';

/** 약관·개인정보 처리방침·환불 규정의 시행일이자 버전. 문서를 고치면 올린다 (동의 기록에 함께 남는다) */
export const LEGAL_VERSION = '2026-12-02';

/** 가입할 수 있는 최소 나이(만) */
export const MIN_AGE = 14;

/** 초대 링크 유효 기간(일) */
export const INVITE_TTL_DAYS = 3;

/**
 * 초대 링크 하나로 궁합 맛보기를 볼 수 있는 사람 수.
 * 생년월일을 바꿔 가며 점수를 여러 번 받아 보낸 사람의 사주를 거꾸로 짐작하는 것을 막는다.
 */
export const INVITE_MAX_GUESTS = 20;

/** 가입하지 않은 익명 계정 보관 기간(일) */
export const ANON_RETENTION_DAYS = 7;

/** 별명 글자 수 제한 */
export const NICKNAME_MAX_LENGTH = 10;

/** 궁금한 질문: 최소·최대 개수와 글자 수 */
export const QUESTION_MIN_COUNT = 1;
export const QUESTION_MAX_COUNT = 2;
export const QUESTION_MAX_LENGTH = 60;

/** 질문 입력 예시 */
export const QUESTION_EXAMPLES = [
  '올해 이직해도 될까?',
  '내 연애는 언제쯤 풀릴까?',
  '나한테 맞는 일은 뭘까?',
  '돈은 어떻게 모아야 할까?',
];
