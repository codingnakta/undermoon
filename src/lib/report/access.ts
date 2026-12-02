/**
 * 누가 어느 챕터를 생성하고 읽을 수 있는가.
 * 지금은 무료로 쓰는 장이 없어서, 열 장 모두 가입(구글 로그인)과 결제가 있어야 한다.
 * DB의 접근 규칙과 같은 내용을 서버 코드에서도 한 번 더 확인한다.
 */
import { CHAPTERS } from './chapters';

export type ChapterAccess = 'ok' | 'unknown-chapter' | 'needs-login' | 'needs-payment';

export function chapterAccess(
  chapterNo: number, who: { isAnonymous: boolean; hasPaid: boolean },
): ChapterAccess {
  const def = CHAPTERS.find((c) => c.no === chapterNo);
  if (!def) return 'unknown-chapter';
  if (def.free) return 'ok';
  // 유료 챕터: 가입(구글 로그인) + 결제
  if (who.isAnonymous) return 'needs-login';
  if (!who.hasPaid) return 'needs-payment';
  return 'ok';
}
