/**
 * 정보 입력 폼의 검증. 화면에서 넘어온 값을 믿지 않고 서버에서 다시 확인한다.
 */
import { NICKNAME_MAX_LENGTH, QUESTION_MAX_COUNT, QUESTION_MAX_LENGTH, QUESTION_MIN_COUNT } from '@/config/app';
import type { PreferredGender } from '@/lib/portrait/spec';
import { calculateSaju, SajuInputError, type BirthInput, type SajuChart } from '@/lib/saju';

export interface StartForm {
  nickname: string;
  birth: BirthInput;
  questions: string[];
  /** 끌리는 쪽. 연애 이야기와 초상에 쓴다 */
  preferredGender: PreferredGender;
  /** 이용약관, 개인정보 수집·이용, 만 14세 이상에 모두 동의했는지 */
  consent: boolean;
}

export type StartFormField = 'nickname' | 'birth' | 'preferredGender' | 'questions' | 'consent' | 'form';

export type ValidatedStartForm =
  | { ok: true; nickname: string; questions: string[]; preferredGender: PreferredGender; birth: BirthInput; chart: SajuChart }
  | { ok: false; field: StartFormField; message: string };

const BIRTH_ERROR_MESSAGE: Record<string, string> = {
  INVALID_YEAR: '태어난 해를 다시 봐 줘. 1900년부터 받을 수 있어.',
  INVALID_LUNAR_DATE: '음력에 없는 날짜야. 날짜와 윤달 여부를 다시 봐 줘.',
  INVALID_DATE: '달력에 없는 날짜야. 생년월일을 다시 봐 줘.',
  INVALID_HOUR: '태어난 시간은 0시부터 23시 사이로 적어 줘.',
  INVALID_MINUTE: '분은 0부터 59 사이로 적어 줘.',
};

export function validateStartForm(form: StartForm, now: number = Date.now()): ValidatedStartForm {
  // 동의 없이는 개인정보를 받지 않는다
  if (form?.consent !== true) {
    return { ok: false, field: 'consent', message: '약관과 개인정보 수집·이용에 동의해 주세요.' };
  }
  const nickname = String(form?.nickname ?? '').trim();
  if (nickname.length < 1 || nickname.length > NICKNAME_MAX_LENGTH) {
    return { ok: false, field: 'nickname', message: `별명은 1~${NICKNAME_MAX_LENGTH}자로 적어 줘.` };
  }

  const preferredGender = form?.preferredGender;
  if (preferredGender !== 'male' && preferredGender !== 'female' && preferredGender !== 'any') {
    return { ok: false, field: 'preferredGender', message: '마음이 가는 쪽을 골라 줘.' };
  }

  const questions = (Array.isArray(form?.questions) ? form.questions : [])
    .map((q) => String(q ?? '').trim())
    .filter(Boolean)
    .slice(0, QUESTION_MAX_COUNT);
  if (questions.length < QUESTION_MIN_COUNT) {
    return { ok: false, field: 'questions', message: '궁금한 걸 하나는 적어 줘.' };
  }
  if (questions.some((q) => q.length > QUESTION_MAX_LENGTH)) {
    return { ok: false, field: 'questions', message: `질문은 ${QUESTION_MAX_LENGTH}자 안으로 적어 줘.` };
  }

  const b = form?.birth;
  const hourUnknown = b?.hour === null || b?.hour === undefined;
  const birth: BirthInput = {
    year: Number(b?.year), month: Number(b?.month), day: Number(b?.day),
    hour: hourUnknown ? null : Number(b.hour),
    minute: hourUnknown ? null : Number(b?.minute ?? 0),
    calendar: b?.calendar === 'lunar' ? 'lunar' : 'solar',
    isLeapMonth: b?.calendar === 'lunar' && Boolean(b?.isLeapMonth),
    gender: b?.gender === 'male' ? 'male' : 'female',
  };

  try {
    const chart = calculateSaju(birth);
    // 아직 오지 않은 날짜는 받지 않는다
    if (Date.parse(chart.time.utc) > now) {
      return { ok: false, field: 'birth', message: '아직 오지 않은 날짜야. 생년월일을 다시 봐 줘.' };
    }
    return { ok: true, nickname, questions, preferredGender, birth, chart };
  } catch (e) {
    if (e instanceof SajuInputError) {
      return { ok: false, field: 'birth', message: BIRTH_ERROR_MESSAGE[e.code] ?? '생년월일을 다시 봐 줘.' };
    }
    throw e;
  }
}
