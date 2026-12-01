import Image from 'next/image';
import type { ReactNode } from 'react';
import { ASSETS } from '@/lib/assets';

/** 글이 오기 전에 자리를 잡아 두는 줄 */
export function WritingLines({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-live="polite">
      <p className="m-0 text-sm text-brass">{label}</p>
      <div className="flex flex-col gap-2.5" aria-hidden="true">
        <span className="writing-line h-3 w-full rounded-full bg-moon/10" />
        <span className="writing-line h-3 w-[92%] rounded-full bg-moon/10" />
        <span className="writing-line h-3 w-[68%] rounded-full bg-moon/10" />
      </div>
    </div>
  );
}

export function Paragraphs({ items }: { items: string[] }) {
  return (
    <div className="rise flex flex-col gap-4">
      {items.map((p) => (
        <p key={p} className="m-0 text-base leading-[1.85] text-moon/90">
          {p}
        </p>
      ))}
    </div>
  );
}

export function Headline({ children }: { children: ReactNode }) {
  return <p className="m-0 text-center font-display text-[24px] leading-[1.4] text-moon">{children}</p>;
}

/**
 * 편지지. 이미지를 늘리지 않고, 무늬 없는 가운데 조각을 세로로 반복해 길이를 맞춘다.
 * 글은 종이 높이의 5분의 1 지점부터 시작하고, 낙관은 오른쪽 아래 붉은 실 위쪽에 놓는다.
 */
export function LetterPaper({ children, closing }: { children: ReactNode; closing: string }) {
  return (
    <div className="-mx-3 grid">
      {/* 종이: 위 조각 + 반복되는 가운데 + 아래 조각 */}
      <div className="col-start-1 row-start-1 flex flex-col" aria-hidden="true">
        <Image src="/assets/letter/paper-top.png" alt="" width={1086} height={415} className="block h-auto w-full" />
        <div className="letter-mid min-h-0 grow" />
        <Image src="/assets/letter/paper-bottom.png" alt="" width={1086} height={587} className="block h-auto w-full" />
      </div>
      {/* 글: 좌우는 종이 가장자리 안쪽, 위는 종이 높이의 1/5, 아래는 붉은 실 위 */}
      <div className="col-start-1 row-start-1 flex flex-col gap-4 px-[11%] pb-[30%] pt-[27%] text-ink">
        {children}
        <div className="mt-2 flex items-end justify-end gap-3">
          <span className="font-display text-[17px] leading-[1.5] text-ink">{closing}</span>
          <Image src={ASSETS.seal} alt="월하의 낙관" width={194} height={188} className="h-[46px] w-[48px]" />
        </div>
      </div>
    </div>
  );
}
