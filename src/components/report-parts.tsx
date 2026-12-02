import Image from 'next/image';
import type { ReactNode } from 'react';
import { ASSETS } from '@/lib/assets';
import { ZoomableImage } from './ZoomableImage';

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
  // 한 줄이 넘어가면 낱말 중간에서 끊지 않고, 두 줄의 길이를 비슷하게 맞춘다
  return <p className="m-0 text-balance break-keep text-center font-display text-[24px] leading-[1.4] text-moon">{children}</p>;
}

/**
 * 인연의 초상을 거는 액자. 그림이 아직 없으면 그 자리에 상태를 적는다.
 * 그림 주소는 서버가 본인 확인 뒤 내준 것이라 그대로 쓴다.
 */
export function PortraitFrame({ title, nature, url, status, onRetry }: {
  title: string;
  nature: string;
  url: string | null;
  status: 'drawing' | 'failed' | 'unavailable' | 'idle';
  onRetry?: () => void;
}) {
  return (
    <figure className="m-0 mx-auto flex w-[82%] flex-col items-center gap-3.5">
      <div className="w-full border border-brass/70 p-2">
        <div className="relative flex aspect-[2/3] w-full items-center justify-center overflow-hidden bg-ground-deep">
          {url ? (
            <ZoomableImage
              src={url}
              alt={`${title}: ${nature}의 분위기를 그린 가상의 인물`}
              caption={`${title} · ${nature}`}
              className="rise size-full object-cover"
            />
          ) : status === 'drawing' ? (
            <div className="flex w-[70%] flex-col items-center gap-3" role="status" aria-live="polite">
              <p className="m-0 text-sm text-brass">월하가 얼굴을 그리는 중</p>
              <span className="writing-line h-2.5 w-full rounded-full bg-moon/10" aria-hidden="true" />
              <span className="writing-line h-2.5 w-[70%] rounded-full bg-moon/10" aria-hidden="true" />
            </div>
          ) : status === 'failed' ? (
            <div className="flex flex-col items-center gap-3 px-4 text-center">
              <p className="m-0 text-sm text-thread-soft">그림을 걸지 못했어.</p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-sm text-brass underline underline-offset-4"
                >
                  다시 걸어 보기
                </button>
              )}
            </div>
          ) : (
            <p className="m-0 px-4 text-center text-sm text-mist">
              {status === 'unavailable' ? '이 그림은 준비하지 못했어.' : '그림이 걸릴 자리'}
            </p>
          )}
        </div>
      </div>
      <figcaption className="flex flex-col items-center gap-1 text-center">
        <span className="font-display text-[19px] text-moon">{title}</span>
        <span className="text-[13px] text-mist">{nature}</span>
        <span className="text-[11px] text-mist/70">AI가 그린 가상의 인물</span>
      </figcaption>
    </figure>
  );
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
