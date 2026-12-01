import Image from 'next/image';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { ASSETS, type WolhaFace } from '@/lib/assets';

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
  'flex h-14 w-full items-center justify-center rounded-full bg-moon font-display text-[19px] tracking-[2px] text-ground no-underline transition-colors hover:bg-moon-bright disabled:cursor-not-allowed disabled:opacity-50';

export function PrimaryLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className={primaryClass} />;
}

export function PrimaryButton(props: ComponentProps<'button'>) {
  return <button {...props} className={primaryClass} />;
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
