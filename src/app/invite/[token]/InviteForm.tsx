'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { submitInvitePreviewAction } from '@/app/friends/actions';
import { ConsentChecks, NO_CONSENT, allConsented } from '@/components/ConsentChecks';
import { PrimaryButton } from '@/components/ui';
import { NICKNAME_MAX_LENGTH } from '@/config/app';
import { RELATIONS, type Relation } from '@/lib/compat/one-liner';
import { josa } from '@/lib/josa';
import { ensureSession } from '@/lib/supabase/browser';

const inputClass =
  'w-full min-w-0 border-0 border-b border-brass/60 bg-transparent px-0 py-2 text-center text-lg text-moon placeholder:text-mist/50 focus:border-moon focus:outline-none';
const choiceClass =
  'flex h-11 flex-1 cursor-pointer items-center justify-center rounded-full border border-brass/60 text-[15px] text-moon transition-colors has-[:checked]:border-moon has-[:checked]:bg-moon has-[:checked]:text-ground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass';

/**
 * 초대받은 사람이 넣는 것: 별명, 생년월일, 어떤 사이인지.
 * 자기 사주가 이미 있으면 사이만 고른다. 한 번 잰 사람이 다시 올 때는 생년월일을 다시 받지 않는다.
 */
export function InviteForm({ token, needsBirth, needsNickname, initialNickname = '', senderName }: {
  token: string;
  needsBirth: boolean;
  /** 프로필이 없는 사람에게만 별명을 받는다 (이은 뒤 상대의 목록에 뜨는 이름) */
  needsNickname: boolean;
  initialNickname?: string;
  senderName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nickname, setNickname] = useState(initialNickname);
  const [calendar, setCalendar] = useState<'solar' | 'lunar'>('solar');
  const [isLeapMonth, setIsLeapMonth] = useState(false);
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [relation, setRelation] = useState<Relation | ''>('');
  // 여기서 처음 정보를 적는 사람에게만 동의를 받는다 (이미 사주를 펼친 사람은 그때 동의했다)
  const needsConsent = needsBirth || needsNickname;
  const [consent, setConsent] = useState(NO_CONSENT);
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, ''));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (needsNickname && !nickname.trim()) return setError('뭐라고 부르면 될지 알려 줘.');
    if (needsBirth && (!year || !month || !day)) return setError('생년월일을 모두 적어 줘.');
    if (!relation) return setError('어떤 사이인지 골라 줘.');
    if (needsConsent && !allConsented(consent)) return setError('세 가지 모두 동의해 주세요.');
    setError(null);
    startTransition(async () => {
      // 가입 없이 본다: 로그인 상태가 없으면 익명 계정을 만든다
      const session = await ensureSession();
      if (!session.ok) return setError(session.message);
      const result = await submitInvitePreviewAction(token, {
        relation,
        nickname: needsNickname ? nickname : null,
        consent: needsConsent ? allConsented(consent) : false,
        birth: needsBirth
          ? { calendar, year: Number(year), month: Number(month), day: Number(day), isLeapMonth: calendar === 'lunar' && isLeapMonth }
          : null,
      });
      if (!result.ok) return setError(result.message);
      setLeaving(true);
      router.push(`/invite/${token}/result`);
    });
  }

  return (
    <form onSubmit={onSubmit} onChange={() => error && setError(null)} noValidate className="flex flex-col gap-8">
      {needsNickname && (
        <div className="flex flex-col gap-3">
          <label htmlFor="guest-nickname" className="font-display text-lg tracking-[1px] text-brass">
            뭐라고 부를까
          </label>
          <input
            id="guest-nickname"
            autoComplete="nickname"
            maxLength={NICKNAME_MAX_LENGTH}
            placeholder="별명"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="w-full border-0 border-b border-brass/60 bg-transparent px-0 py-2 text-lg text-moon placeholder:text-mist/50 focus:border-moon focus:outline-none"
          />
        </div>
      )}

      {needsBirth && (
        <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
          <legend className="mb-3 p-0 font-display text-lg tracking-[1px] text-brass">네가 태어난 날</legend>
          <div className="flex gap-2" role="radiogroup" aria-label="달력">
            <label className={choiceClass}>
              <input type="radio" name="calendar" className="sr-only" checked={calendar === 'solar'} onChange={() => setCalendar('solar')} />
              양력
            </label>
            <label className={choiceClass}>
              <input type="radio" name="calendar" className="sr-only" checked={calendar === 'lunar'} onChange={() => setCalendar('lunar')} />
              음력
            </label>
          </div>
          <div className="flex gap-4">
            <label className="flex min-w-0 flex-1 items-baseline gap-1.5">
              <input id="guest-year" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="1998" value={year} onChange={digits(setYear)} className={inputClass} />
              <span className="shrink-0 text-sm text-mist">년</span>
            </label>
            <label className="flex min-w-0 flex-1 items-baseline gap-1.5">
              <input id="guest-month" inputMode="numeric" autoComplete="off" maxLength={2} placeholder="7" value={month} onChange={digits(setMonth)} className={inputClass} />
              <span className="shrink-0 text-sm text-mist">월</span>
            </label>
            <label className="flex min-w-0 flex-1 items-baseline gap-1.5">
              <input id="guest-day" inputMode="numeric" autoComplete="off" maxLength={2} placeholder="21" value={day} onChange={digits(setDay)} className={inputClass} />
              <span className="shrink-0 text-sm text-mist">일</span>
            </label>
          </div>
          {calendar === 'lunar' && (
            <label className="flex items-center gap-2 text-[15px] text-moon">
              <input type="checkbox" checked={isLeapMonth} onChange={(e) => setIsLeapMonth(e.target.checked)} className="size-4 accent-[#efeae0]" />
              윤달에 태어났어
            </label>
          )}
          <p className="m-0 text-[13px] text-mist">태어난 시간은 몰라도 돼. 가입도 필요 없어.</p>
        </fieldset>
      )}

      <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
        <legend className="mb-3 p-0 font-display text-lg tracking-[1px] text-brass">{josa(senderName, '와/과')}는 어떤 사이야</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="관계">
          {RELATIONS.map((r) => (
            <label key={r.key} className={choiceClass}>
              <input type="radio" name="relation" className="sr-only" checked={relation === r.key} onChange={() => setRelation(r.key)} />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>

      {needsConsent && <ConsentChecks value={consent} onChange={setConsent} />}

      <div className="flex flex-col gap-3">
        <PrimaryButton type="submit" busy={pending || leaving}>
          {pending || leaving ? '실을 재는 중' : '우리 사이 실 보기'}
        </PrimaryButton>
        {error && (
          <p role="alert" className="m-0 text-center text-sm text-thread-soft">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
