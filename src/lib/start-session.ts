/**
 * 가입 전 단계에서 입력값과 계산 요약을 브라우저 탭에만 잠시 둔다.
 * (4단계에서 익명 계정 + DB로 옮긴다)
 */
import type { StartForm, StartResult } from '@/app/actions';
import type { ChapterContent } from '@/lib/report/schema';

const KEY = 'wolha:start';

export interface StartSession {
  form: StartForm;
  result: Extract<StartResult, { ok: true }>;
  /** 생성이 끝난 무료 챕터. 다시 열어도 새로 생성하지 않도록 함께 둔다 */
  chapters?: Record<number, ChapterContent>;
}

export function saveStartSession(session: StartSession): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // 저장이 막힌 브라우저에서는 다음 화면에서 다시 입력을 받는다
  }
}

export function loadStartSession(): StartSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StartSession) : null;
  } catch {
    return null;
  }
}
