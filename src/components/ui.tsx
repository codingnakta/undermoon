import Image from 'next/image';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { APP_NAME, APP_NAME_HANJA } from '@/config/app';
import { ASSETS, type WolhaFace } from '@/lib/assets';
import { LinkPending } from './pending';

/** 창살 무늬 띠 + 장 제목 */
export function ChapterHeading({ mark, title }: { mark: string; title: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="changsal" aria-hidden="true" />
      <div className="flex items-baseline justify-between">
        <span className="font-display text-lg tracking-[2px] text-brass">{mark}</span>
        <h2 className="m-0 text-[13px] font-normal text-mist">{title}</h2>
      </div>
    </div>
  );
}

const primaryClass =
  'relative flex h-14 w-full items-center justify-center rounded-full bg-moon font-display text-[19px] tracking-[2px] text-ground no-underline transition-colors hover:bg-moon-bright disabled:cursor-not-allowed disabled:opacity-50';

/**
 * 버튼의 busy: 누른 뒤 일이 끝나거나 다음 화면이 뜰 때까지 true로 둔다.
 * 도는 표시가 붙고, 그동안 다시 누를 수 없다.
 */
type ButtonProps = ComponentProps<'button'> & { busy?: boolean };

function Button({ busy, disabled, children, className, ...props }: ButtonProps) {
  return (
    <button {...props} disabled={disabled || busy} aria-busy={busy || undefined} className={className}>
      {children}
      {busy && <span aria-hidden="true" className="spinner absolute right-5" />}
    </button>
  );
}

export function PrimaryLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={primaryClass}>
      {children}
      <LinkPending />
    </Link>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <Button {...props} className={primaryClass} />;
}

const secondaryClass =
  'relative flex h-12 w-full cursor-pointer items-center justify-center rounded-full border border-brass bg-transparent font-display text-[17px] tracking-[1px] text-moon no-underline transition-colors hover:border-moon disabled:cursor-not-allowed disabled:opacity-50';

/** 덜 중요한 갈림길: 테두리만 있는 버튼 */
export function SecondaryLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={secondaryClass}>
      {children}
      <LinkPending />
    </Link>
  );
}

export function SecondaryButton(props: ButtonProps) {
  return <Button {...props} className={secondaryClass} />;
}

/** 화면 맨 위의 서비스 이름 줄 */
export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between text-[13px] text-mist">
      <Link href="/" className="inline-flex items-center gap-2 text-mist no-underline hover:text-moon">
        {APP_NAME}
        <LinkPending className="!size-3 !border" />
      </Link>
      {right ?? <span className="tracking-[3px]">{APP_NAME_HANJA}</span>}
    </div>
  );
}

/** 원 안에서 얼굴을 얼마나 키울지, 어디를 중심으로 키울지 (표정 컷 5종 공통) */
const FACE_ZOOM = 1.75;
const FACE_CENTER = '50% 30%';

/** 월하의 얼굴 컷과 대사 */
export function WolhaLine({ face, children }: { face: WolhaFace; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="size-[84px] shrink-0 overflow-hidden rounded-full border border-brass bg-moon">
        <Image
          src={ASSETS.face(face)}
          alt="월하"
          width={320}
          height={320}
          className="size-[84px] object-cover"
          // 얼굴이 잘 보이도록 얼굴을 중심으로 확대해서 원 안에 넣는다 (그림 자체는 바꾸지 않는다)
          style={{ objectPosition: '50% 12%', transform: `scale(${FACE_ZOOM})`, transformOrigin: FACE_CENTER }}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 pt-0.5">
        <span className="text-xs tracking-[2px] text-thread-soft">월하</span>
        <p className="m-0 text-base leading-[1.75] text-moon">{children}</p>
      </div>
    </div>
  );
}
