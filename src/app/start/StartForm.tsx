'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';
import { submitStartForm, type StartResult } from '@/app/actions';
import { ConsentChecks, NO_CONSENT, allConsented } from '@/components/ConsentChecks';
import { PrimaryButton } from '@/components/ui';
import { NICKNAME_MAX_LENGTH, QUESTION_EXAMPLES, QUESTION_MAX_COUNT, QUESTION_MAX_LENGTH } from '@/config/app';
import { ensureSession } from '@/lib/supabase/browser';

type ErrorState = Extract<StartResult, { ok: false }> | null;

const inputClass =
  'w-full min-w-0 border-0 border-b border-brass/60 bg-transparent px-0 py-2 text-lg text-moon placeholder:text-mist/50 focus:border-moon focus:outline-none disabled:opacity-40';

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <legend className="mb-3 p-0 font-display text-lg tracking-[1px] text-brass">{label}</legend>
      {children}
      {hint && <p className="m-0 text-[13px] text-mist">{hint}</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-thread-soft">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Choice({ name, value, checked, onChange, children }: {
  name: string; value: string; checked: boolean; onChange: () => void; children: ReactNode;
}) {
  return (
    <label className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-full border border-brass/60 text-base text-moon transition-colors has-[:checked]:border-moon has-[:checked]:bg-moon has-[:checked]:text-ground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

function NumberBox({ id, label, value, onChange, placeholder, maxLength, disabled }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; maxLength: number; disabled?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-1 items-baseline gap-1.5">
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        className={`${inputClass} text-center`}
      />
      <span className="shrink-0 text-sm text-mist">{label}</span>
    </label>
  );
}

export function StartForm({ prefill = null }: {
  /** 초대 화면에서 이미 적은 별명과 생년월일. 있으면 채워 둔다 (고칠 수 있다) */
  prefill?: { nickname: string | null; birth: { calendar: 'solar' | 'lunar'; year: number; month: number; day: number; isLeapMonth: boolean } | null } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // 글자를 뽑은 뒤 다음 화면이 뜰 때까지도 버튼을 잠가 둔다
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<ErrorState>(null);

  const [nickname, setNickname] = useState(prefill?.nickname ?? '');
  const [calendar, setCalendar] = useState<'solar' | 'lunar'>(prefill?.birth?.calendar ?? 'solar');
  const [isLeapMonth, setIsLeapMonth] = useState(prefill?.birth?.isLeapMonth ?? false);
  const [year, setYear] = useState(prefill?.birth ? String(prefill.birth.year) : '');
  const [month, setMonth] = useState(prefill?.birth ? String(prefill.birth.month) : '');
  const [day, setDay] = useState(prefill?.birth ? String(prefill.birth.day) : '');
  const [hourUnknown, setHourUnknown] = useState(false);
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [gender, setGender] = useState<'female' | 'male' | ''>('');
  const [preferredGender, setPreferredGender] = useState<'female' | 'male' | 'any' | ''>('');
  const [questions, setQuestions] = useState<string[]>(['']);
  const [consent, setConsent] = useState(NO_CONSENT);

  const setQuestion = (i: number, v: string) => setQuestions((qs) => qs.map((q, j) => (j === i ? v : q)));

  function validate(): ErrorState {
    if (!nickname.trim()) return { ok: false, field: 'nickname', message: '뭐라고 부르면 될지 알려 줘.' };
    if (!year || !month || !day) return { ok: false, field: 'birth', message: '생년월일을 모두 적어 줘.' };
    if (!hourUnknown && hour === '') return { ok: false, field: 'birth', message: '태어난 시간을 적거나 「모름」을 골라 줘.' };
    if (!gender) return { ok: false, field: 'birth', message: '성별을 골라 줘.' };
    if (!preferredGender) return { ok: false, field: 'preferredGender', message: '마음이 가는 쪽을 골라 줘.' };
    if (!questions.some((q) => q.trim())) return { ok: false, field: 'questions', message: '궁금한 걸 하나는 적어 줘.' };
    if (!allConsented(consent)) return { ok: false, field: 'consent', message: '세 가지 모두 동의해 주세요.' };
    return null;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validate();
    setError(invalid);
    if (invalid || !gender || !preferredGender) return;
    const form = {
      nickname,
      birth: {
        year: Number(year), month: Number(month), day: Number(day),
        hour: hourUnknown ? null : Number(hour),
        minute: hourUnknown ? null : Number(minute || 0),
        calendar, isLeapMonth: calendar === 'lunar' && isLeapMonth, gender,
      },
      questions,
      preferredGender,
      consent: allConsented(consent),
    };
    startTransition(async () => {
      // 가입 없이 시작한다: 로그인 상태가 없으면 익명 계정을 만든다
      const session = await ensureSession();
      if (!session.ok) {
        setError({ ok: false, field: 'form', message: session.message });
        return;
      }
      const result = await submitStartForm(form);
      if (!result.ok) {
        setError(result);
        return;
      }
      setLeaving(true);
      router.push('/report/preview');
    });
  }

  const errorFor = (field: NonNullable<ErrorState>['field']) => (error?.field === field ? error.message : undefined);

  return (
    <form onSubmit={onSubmit} onChange={() => error && setError(null)} noValidate className="flex flex-col gap-9">
      {prefill?.birth && (
        <p className="m-0 rounded-[12px] border border-brass/50 px-4 py-3 text-[14px] leading-[1.6] text-moon">
          아까 적어 준 별명과 생년월일은 채워 뒀어. 태어난 시간과 나머지만 알려 줘.
        </p>
      )}
      <Field label="뭐라고 부를까" error={errorFor('nickname')}>
        <input
          id="nickname"
          aria-label="별명"
          value={nickname}
          maxLength={NICKNAME_MAX_LENGTH}
          autoComplete="nickname"
          placeholder="별명"
          onChange={(e) => setNickname(e.target.value)}
          className={inputClass}
        />
      </Field>

      <Field label="태어난 날" error={errorFor('birth')}>
        <div className="flex gap-2" role="radiogroup" aria-label="달력">
          <Choice name="calendar" value="solar" checked={calendar === 'solar'} onChange={() => setCalendar('solar')}>양력</Choice>
          <Choice name="calendar" value="lunar" checked={calendar === 'lunar'} onChange={() => setCalendar('lunar')}>음력</Choice>
        </div>
        <div className="flex gap-4">
          <NumberBox id="year" label="년" value={year} onChange={setYear} placeholder="1997" maxLength={4} />
          <NumberBox id="month" label="월" value={month} onChange={setMonth} placeholder="9" maxLength={2} />
          <NumberBox id="day" label="일" value={day} onChange={setDay} placeholder="21" maxLength={2} />
        </div>
        {calendar === 'lunar' && (
          <label className="flex items-center gap-2 text-[15px] text-moon">
            <input type="checkbox" checked={isLeapMonth} onChange={(e) => setIsLeapMonth(e.target.checked)} className="size-4 accent-[#efeae0]" />
            윤달에 태어났어
          </label>
        )}

        <div className="mt-3 flex items-center gap-4">
          <NumberBox id="hour" label="시" value={hour} onChange={setHour} placeholder="7" maxLength={2} disabled={hourUnknown} />
          <NumberBox id="minute" label="분" value={minute} onChange={setMinute} placeholder="40" maxLength={2} disabled={hourUnknown} />
          <label className="flex h-11 shrink-0 cursor-pointer items-center rounded-full border border-brass/60 px-4 text-[15px] text-moon has-[:checked]:border-moon has-[:checked]:bg-moon has-[:checked]:text-ground">
            <input type="checkbox" checked={hourUnknown} onChange={(e) => setHourUnknown(e.target.checked)} className="sr-only" />
            모름
          </label>
        </div>
        <p className="m-0 text-[13px] text-mist">
          시간은 0~23시로 적어 줘. 오후 3시면 15. 모르면 여섯 글자로 풀어 줄게.
        </p>

        <div className="mt-3 flex gap-2" role="radiogroup" aria-label="성별">
          <Choice name="gender" value="female" checked={gender === 'female'} onChange={() => setGender('female')}>여자</Choice>
          <Choice name="gender" value="male" checked={gender === 'male'} onChange={() => setGender('male')}>남자</Choice>
        </div>
      </Field>

      <Field label="마음이 가는 쪽" hint="연애 이야기를 풀 때 써." error={errorFor('preferredGender')}>
        <div className="flex gap-2" role="radiogroup" aria-label="마음이 가는 쪽">
          <Choice name="preferredGender" value="male" checked={preferredGender === 'male'} onChange={() => setPreferredGender('male')}>남자</Choice>
          <Choice name="preferredGender" value="female" checked={preferredGender === 'female'} onChange={() => setPreferredGender('female')}>여자</Choice>
          <Choice name="preferredGender" value="any" checked={preferredGender === 'any'} onChange={() => setPreferredGender('any')}>상관없어</Choice>
        </div>
      </Field>

      <Field label="뭐가 제일 궁금해" hint="여기 적은 건 풀이 끝에서 따로 답해 줄게." error={errorFor('questions')}>
        {questions.map((q, i) => (
          <input
            key={i}
            aria-label={`궁금한 것 ${i + 1}`}
            value={q}
            maxLength={QUESTION_MAX_LENGTH}
            placeholder={i === 0 ? '예: 올해 이직해도 될까?' : '하나 더'}
            onChange={(e) => setQuestion(i, e.target.value)}
            className={inputClass}
          />
        ))}
        <div className="flex flex-wrap gap-2">
          {QUESTION_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setError(null);
                setQuestion(questions[0]?.trim() && questions.length > 1 ? 1 : 0, ex);
              }}
              className="cursor-pointer rounded-full border border-brass/50 bg-transparent px-3 py-1.5 font-[inherit] text-[13px] text-mist hover:border-moon hover:text-moon"
            >
              {ex}
            </button>
          ))}
        </div>
        {questions.length < QUESTION_MAX_COUNT && (
          <button
            type="button"
            onClick={() => setQuestions((qs) => [...qs, ''])}
            className="cursor-pointer self-start border-0 bg-transparent p-0 font-[inherit] text-[15px] text-brass underline underline-offset-4"
          >
            하나 더 묻기
          </button>
        )}
      </Field>

      <ConsentChecks
        value={consent}
        onChange={(next) => {
          setConsent(next);
          if (error?.field === 'consent') setError(null);
        }}
      />

      <div className="flex flex-col gap-3">
        <PrimaryButton type="submit" busy={pending || leaving}>
          {pending || leaving ? '글자를 뽑는 중' : '여덟 글자 펼치기'}
        </PrimaryButton>
        {error && (
          <p role="alert" className="m-0 text-center text-sm text-thread-soft">
            {error.message}
          </p>
        )}
      </div>
    </form>
  );
}
