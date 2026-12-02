import { describe, expect, it } from 'vitest';
import { chapterAccess } from '@/lib/report/access';
import { CHAPTERS, FREE_CHAPTER_NOS } from '@/lib/report/chapters';

describe('챕터 열람 권한 (무료로 쓰는 장은 없다)', () => {
  const anonymous = { isAnonymous: true, hasPaid: false };
  const loggedIn = { isAnonymous: false, hasPaid: false };
  const paid = { isAnonymous: false, hasPaid: true };

  it('열 장 모두 유료다', () => {
    expect(CHAPTERS).toHaveLength(10);
    expect(CHAPTERS.every((c) => !c.free)).toBe(true);
    expect(FREE_CHAPTER_NOS).toEqual([]);
  });

  it('가입하지 않으면 프롤로그를 포함해 어느 장도 쓰거나 볼 수 없다', () => {
    for (let no = 0; no <= 9; no++) expect(chapterAccess(no, anonymous)).toBe('needs-login');
  });

  it('가입만 하고 결제하지 않으면 어느 장도 쓰거나 볼 수 없다', () => {
    for (let no = 0; no <= 9; no++) expect(chapterAccess(no, loggedIn)).toBe('needs-payment');
  });

  it('가입과 결제를 모두 마치면 열 장을 다 본다', () => {
    for (let no = 0; no <= 9; no++) expect(chapterAccess(no, paid)).toBe('ok');
  });

  it('익명 계정은 결제 기록이 있어도 볼 수 없다', () => {
    expect(chapterAccess(0, { isAnonymous: true, hasPaid: true })).toBe('needs-login');
    expect(chapterAccess(2, { isAnonymous: true, hasPaid: true })).toBe('needs-login');
  });

  it('없는 장 번호는 거절한다', () => {
    for (const no of [-1, 10, 1.5, Number.NaN]) expect(chapterAccess(no, paid)).toBe('unknown-chapter');
  });
});
