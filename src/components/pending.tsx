'use client';

import { useLinkStatus } from 'next/link';

/**
 * 링크를 누른 뒤 다음 화면이 뜰 때까지 도는 표시. Link 안에 넣어 쓴다.
 * 늘 자리를 차지하고 있다가 보이기만 하므로 글자가 밀리지 않는다.
 * 도는 동안에는 그 링크를 다시 누를 수 없다 (globals.css의 :has 규칙).
 */
export function LinkPending({ className = 'absolute right-5' }: { className?: string }) {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={`spinner ${pending ? 'is-pending' : 'invisible'} ${className}`} />;
}
