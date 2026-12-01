'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PillarScrolls } from '@/components/PillarScrolls';
import { ChapterHeading, WolhaLine } from '@/components/ui';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import { loadStartSession, type StartSession } from '@/lib/start-session';

const ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' } as const;

export function PreviewView() {
  const router = useRouter();
  const [session, setSession] = useState<StartSession | null>(null);

  useEffect(() => {
    const loaded = loadStartSession();
    if (!loaded) router.replace('/start');
    else setSession(loaded);
  }, [router]);

  if (!session) return <main className="min-h-dvh" aria-busy="true" />;

  const { nickname, chart } = session.result;
  const dm = chart.dayMaster;

  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-7">
      <ChapterHeading mark="서 序" title="프롤로그" />

      <WolhaLine face="smirk">
        어디 보자, {nickname}. 네 여덟 글자, 꽤 재밌는데? 족자부터 걸어 볼까.
      </WolhaLine>

      <div className="rise">
        <PillarScrolls chart={chart} />
      </div>

      {!chart.hourKnown && (
        <p className="m-0 text-center text-sm text-mist">
          태어난 시간을 알면 시주까지 걸어서 더 정확하게 풀어 줄 수 있어.
        </p>
      )}
      {chart.notes.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-brass">
          {chart.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      <ChapterHeading mark="일 一" title="나라는 사람" />

      <div className="flex flex-col items-center gap-[18px]">
        <div className="moon flex size-[188px] items-center justify-center rounded-full">
          <Image
            src={ASSETS.ilgan(dm.key)}
            alt={`${dm.label}의 문양, ${ILGAN_EMBLEM[dm.key] ?? ''}`}
            width={300}
            height={300}
            className={dm.key === 'im-su' ? 'size-[168px]' : 'size-[150px]'}
          />
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="text-xs tracking-[2px] text-mist">너의 일간</span>
          <p className="m-0 font-display text-[38px] leading-[1.1] text-moon">
            {dm.label}{' '}
            <span className="font-hanja text-[22px] font-semibold text-thread-soft">
              {dm.hanja}
              {ELEMENT_HANJA[dm.element]}
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-2">
        <Link href="/start" className="text-center text-[15px] text-brass underline underline-offset-4">
          다시 입력하기
        </Link>
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
