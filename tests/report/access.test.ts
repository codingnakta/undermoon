import { describe, expect, it } from 'vitest';
import { chapterAccess } from '@/lib/report/access';

describe('챕터 열람 권한 (기획서 2번)', () => {
  const anonymous = { isAnonymous: true, hasPaid: false };
  const loggedIn = { isAnonymous: false, hasPaid: false };
  const paid = { isAnonymous: false, hasPaid: true };

  it('0~1장은 정보를 입력한 사람이면 누구나 본다', () => {
    for (const who of [anonymous, loggedIn, paid]) {
      expect(chapterAccess(0, who)).toBe('ok');
      expect(chapterAccess(1, who)).toBe('ok');
    }
  });

  it('2~9장은 가입하지 않으면 볼 수 없다', () => {
    for (let no = 2; no <= 9; no++) expect(chapterAccess(no, anonymous)).toBe('needs-login');
  });

  it('2~9장은 가입만 하고 결제하지 않으면 볼 수 없다', () => {
    for (let no = 2; no <= 9; no++) expect(chapterAccess(no, loggedIn)).toBe('needs-payment');
  });

  it('2~9장은 가입과 결제를 모두 마치면 본다', () => {
    for (let no = 2; no <= 9; no++) expect(chapterAccess(no, paid)).toBe('ok');
  });

  it('익명 계정은 결제 기록이 있어도 유료 챕터를 볼 수 없다', () => {
    expect(chapterAccess(2, { isAnonymous: true, hasPaid: true })).toBe('needs-login');
  });

  it('없는 장 번호는 거절한다', () => {
    for (const no of [-1, 10, 1.5, Number.NaN]) expect(chapterAccess(no, paid)).toBe('unknown-chapter');
  });
});
