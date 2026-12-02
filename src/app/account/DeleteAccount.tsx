'use client';

import { useState, useTransition } from 'react';
import { SecondaryButton } from '@/components/ui';
import { deleteAccountAction } from './actions';

/** 계정 삭제: 확인 칸을 누른 뒤에만 지운다. 지우면 처음 화면으로 간다 */
export function DeleteAccount() {
  const [confirmed, setConfirmed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remove() {
    if (!confirmed) return setError('삭제하려면 확인 칸을 눌러 주세요.');
    setError(null);
    startTransition(async () => {
      const result = await deleteAccountAction(true);
      if (!result.ok) return setError(result.message);
      setLeaving(true);
      // 로그인 상태가 사라졌으니 화면을 처음부터 다시 받는다
      window.location.assign('/');
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-start gap-2.5 text-[14px] leading-[1.65] text-moon">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => {
            setConfirmed(e.target.checked);
            if (error) setError(null);
          }}
          className="mt-[3px] size-4 shrink-0 accent-[#efeae0]"
        />
        <span>삭제하면 되돌릴 수 없고, 결제한 풀이도 다시 볼 수 없다는 것을 확인했습니다.</span>
      </label>
      <SecondaryButton type="button" onClick={remove} busy={pending || leaving}>
        {pending || leaving ? '삭제하는 중입니다' : '계정 삭제'}
      </SecondaryButton>
      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}
    </div>
  );
}
