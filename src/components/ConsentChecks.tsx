'use client';

import Link from 'next/link';
import { MIN_AGE } from '@/config/app';

export interface ConsentValue {
  terms: boolean;
  privacy: boolean;
  age: boolean;
}

export const NO_CONSENT: ConsentValue = { terms: false, privacy: false, age: false };
export const allConsented = (value: ConsentValue) => value.terms && value.privacy && value.age;

const boxClass = 'mt-[3px] size-4 shrink-0 accent-[#efeae0]';
const linkClass = 'shrink-0 text-[13px] text-brass underline underline-offset-4';

/**
 * 개인정보를 처음 받는 자리(정보 입력, 초대 링크)에 놓는 동의 칸.
 * 세 가지 모두 필수다. 서버도 동의했는지 다시 확인하고 동의한 시각을 남긴다.
 */
export function ConsentChecks({ value, onChange }: { value: ConsentValue; onChange: (next: ConsentValue) => void }) {
  const all = allConsented(value);
  const row = (key: keyof ConsentValue, label: string, href?: string, detail?: string) => (
    <div className="flex items-start justify-between gap-3">
      <label className="flex min-w-0 items-start gap-2.5 text-[14px] leading-[1.6] text-moon">
        <input
          type="checkbox"
          checked={value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
          className={boxClass}
        />
        <span>
          <span className="text-thread-soft">[필수]</span> {label}
          {detail && <span className="mt-0.5 block text-[12px] leading-[1.6] text-mist">{detail}</span>}
        </span>
      </label>
      {href && (
        <Link href={href} target="_blank" rel="noopener" className={linkClass}>
          보기
        </Link>
      )}
    </div>
  );

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-[14px] border border-brass/50 px-4 py-4">
      <legend className="sr-only">약관과 개인정보 동의</legend>
      <label className="flex items-center gap-2.5 border-b border-moon/15 pb-3 text-[15px] text-moon">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => onChange({ terms: e.target.checked, privacy: e.target.checked, age: e.target.checked })}
          className="size-4 shrink-0 accent-[#efeae0]"
        />
        모두 동의합니다
      </label>
      {row('terms', '이용약관에 동의합니다', '/terms')}
      {row(
        'privacy', '개인정보 수집·이용에 동의합니다', '/privacy',
        '별명, 생년월일시, 성별, 질문을 사주 계산과 풀이에 사용합니다. 풀이 글은 해외의 AI 서비스가 작성하며, 이때 계산된 사주와 별명, 질문이 전달됩니다.',
      )}
      {row('age', `만 ${MIN_AGE}세 이상입니다`)}
    </fieldset>
  );
}
