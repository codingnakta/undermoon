/**
 * 붉은 실로 이어진 두 사람. 궁합 맛보기와 친구 목록에서 쓴다.
 */
import Image from 'next/image';
import Link from 'next/link';
import { ASSETS, ILGAN_EMBLEM } from '@/lib/assets';
import { josa } from '@/lib/josa';

export interface ThreadPerson {
  nickname: string;
  dayMasterKey: string;
  dayMasterLabel: string;
}

/** 일간 문양을 담은 달 */
export function EmblemMoon({ person, size = 104 }: { person: ThreadPerson; size?: number }) {
  // 물결무늬(임수)는 납작해서 조금 크게 넣는다
  const inner = Math.round(size * (person.dayMasterKey === 'im-su' ? 0.9 : 0.78));
  return (
    <div className="moon flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size }}>
      <Image
        src={ASSETS.ilgan(person.dayMasterKey)}
        alt={`${person.dayMasterLabel}의 문양, ${ILGAN_EMBLEM[person.dayMasterKey] ?? ''}`}
        width={200}
        height={200}
        style={{ width: inner, height: inner }}
      />
    </div>
  );
}

/** 실 가닥 수. 다섯 가닥 중 몇 가닥이 이어졌는지 */
export function Strands({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-1.5" role="img" aria-label={`붉은 실 ${count}가닥`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-[3px] w-6 rounded-full ${i <= count ? 'bg-thread' : 'bg-moon/15'}`} />
      ))}
    </div>
  );
}

/** 두 사람의 문양을 실로 잇고 가운데에 점수를 적는다 */
export function ThreadPair({ left, right, score, strands }: {
  left: ThreadPerson; right: ThreadPerson; score: number; strands: number;
}) {
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex w-full items-start justify-between">
        <svg aria-hidden="true" viewBox="0 0 342 120" className="absolute inset-x-0 top-0 h-[120px] w-full" preserveAspectRatio="none">
          <path d="M 52 56 C 120 6, 140 116, 171 62 C 200 12, 232 112, 290 56" fill="none" stroke="var(--color-thread)" strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {[left, right].map((person, i) => (
          <div key={i} className="relative flex w-[112px] flex-col items-center gap-2 text-center">
            <EmblemMoon person={person} />
            <span className="text-[15px] leading-tight text-moon">{person.nickname}</span>
            <span className="text-xs text-mist">{person.dayMasterLabel}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center gap-2.5">
        <p className="m-0 font-display leading-none text-moon">
          <span className="text-[64px] tabular-nums">{score}</span>
          <span className="ml-1 text-lg text-mist">점</span>
        </p>
        <Strands count={strands} />
        <span className="text-[13px] text-mist">붉은 실 {strands}가닥</span>
      </div>
    </div>
  );
}

/** 맛보기는 봤지만 아직 잇지 않은 실. 누르면 궁합 맛보기로 돌아간다 */
export function PendingInvites({ items }: { items: Array<{ token: string; sender: ThreadPerson }> }) {
  if (items.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {items.map(({ token, sender }) => (
        <li key={token}>
          <Link
            href={`/invite/${token}/result`}
            className="flex items-center gap-3 rounded-[14px] border border-thread/70 px-3.5 py-3 no-underline"
          >
            <EmblemMoon person={sender} size={44} />
            <span className="min-w-0 grow text-[15px] leading-[1.5] text-moon">
              {josa(sender.nickname, '이/가')} 보낸 붉은 실이 기다리고 있어.
            </span>
            <span className="shrink-0 text-sm text-thread-soft">잇기</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
