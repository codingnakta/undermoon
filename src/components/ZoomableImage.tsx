'use client';

import { useRef } from 'react';

/**
 * 누르면 화면 가득 크게 보이는 그림. 바깥을 누르거나 닫기 버튼, Esc로 닫는다.
 */
export function ZoomableImage({ src, alt, className, caption }: {
  src: string;
  alt: string;
  className?: string;
  /** 크게 볼 때 그림 아래에 적는 말 */
  caption?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`${alt} 크게 보기`}
        className="block size-full cursor-zoom-in border-0 bg-transparent p-0"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={className} />
      </button>

      <dialog
        ref={dialog}
        // 그림 바깥(어두운 바탕)을 누르면 닫는다
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="zoom-dialog m-0 size-full max-h-none max-w-none border-0 bg-transparent p-0"
      >
        <div className="pointer-events-none flex size-full flex-col items-center justify-center gap-4 px-5 py-14">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="pointer-events-auto max-h-[78dvh] w-auto max-w-full border border-brass/70 object-contain" />
          {caption && <p className="m-0 text-center text-sm text-moon">{caption}</p>}
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="닫기"
          className="absolute right-4 top-4 flex size-11 cursor-pointer items-center justify-center rounded-full border border-moon/40 bg-ground/80 text-moon"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </dialog>
    </>
  );
}
