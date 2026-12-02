import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL, LEGAL_VERSION, MIN_AGE, OPERATOR_NAME, OPERATOR_REPRESENTATIVE } from '@/config/app';
import { validateStartForm, type StartForm } from '@/lib/start-form';

const form = (over: Partial<StartForm> = {}): StartForm => ({
  nickname: '지안',
  birth: { year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' },
  questions: ['올해 이직해도 될까?'],
  preferredGender: 'male',
  consent: true,
  ...over,
});

describe('약관과 개인정보 동의', () => {
  it('동의하면 정보 입력이 통과한다', () => {
    expect(validateStartForm(form()).ok).toBe(true);
  });

  it('동의가 없으면 다른 값이 다 맞아도 받지 않는다', () => {
    for (const consent of [false, undefined, 'true', 1] as unknown[]) {
      const result = validateStartForm(form({ consent: consent as boolean }));
      expect(result).toMatchObject({ ok: false, field: 'consent' });
    }
  });

  it('운영자 정보와 문서 버전이 설정에 들어 있다', () => {
    expect(OPERATOR_NAME).toBe('codingnakta');
    expect(OPERATOR_REPRESENTATIVE).toBe('코딩낙타');
    expect(CONTACT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(MIN_AGE).toBe(14);
  });
});
