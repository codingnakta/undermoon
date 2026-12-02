'use client';

import { useEffect, useRef, useState } from 'react';
import { PrimaryButton, SecondaryButton } from './ui';

/**
 * "공유 카드 만들기". 누르면 서버가 합성한 카드(1080x1920)를 받아 와 크게 보여 주고,
 * 저장하거나 다른 앱으로 보낼 수 있게 한다.
 */
export function ShareCard({ src, filename, label = '공유 카드 만들기', alt }: {
  /** 카드를 만들어 주는 주소 */
  src: string;
  /** 저장할 때의 파일 이름 */
  filename: string;
  label?: string;
  /** 카드에 적힌 내용 (그림을 볼 수 없는 사람을 위한 설명) */
  alt: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  const [canShare, setCanShare] = useState(false);

  // 만든 카드의 임시 주소는 화면을 떠날 때 지운다
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);

  async function make() {
    if (card) return dialog.current?.showModal();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(src, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      setCard({ url: URL.createObjectURL(blob), file });
      setCanShare(typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }));
      dialog.current?.showModal();
    } catch {
      setError('카드를 만들지 못했어. 잠시 뒤에 다시 해 줘.');
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file] });
    } catch {
      // 공유 창을 그냥 닫은 경우
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <SecondaryButton type="button" onClick={() => void make()} busy={busy}>
        {busy ? '카드를 만드는 중' : label}
      </SecondaryButton>
      {error && (
        <p role="alert" className="m-0 text-center text-sm text-thread-soft">
          {error}
        </p>
      )}

      <dialog
        ref={dialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="zoom-dialog m-0 size-full max-h-none max-w-none border-0 bg-transparent p-0"
      >
        <div className="pointer-events-none flex size-full flex-col items-center justify-center gap-4 px-5 pb-6 pt-16">
          {card && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.url}
              alt={alt}
              className="pointer-events-auto max-h-[calc(100dvh-190px)] w-auto max-w-full border border-brass/70 object-contain"
            />
          )}
          {card && (
            <div className="pointer-events-auto flex w-full max-w-[340px] flex-col gap-2">
              {canShare && (
                <PrimaryButton type="button" onClick={() => void share()}>
                  보내기
                </PrimaryButton>
              )}
              <a
                href={card.url}
                download={filename}
                className="flex h-12 w-full items-center justify-center rounded-full border border-brass font-display text-[17px] tracking-[1px] text-moon no-underline"
              >
                그림으로 저장
              </a>
            </div>
          )}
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
    </div>
  );
}
