import Image from 'next/image';
import { EmblemMoon } from '@/components/thread';
import { PrimaryLink, TopBar } from '@/components/ui';
import { ASSETS } from '@/lib/assets';
import type { InviteCard } from '@/lib/data/friends';
import { josa } from '@/lib/josa';
import { InviteForm } from './InviteForm';

/** 초대 링크로 들어온 화면. 자료는 page.tsx가 읽어서 넘긴다 */
export function InviteView({ token, card, isSelf, needsBirth, needsNickname, initialNickname }: {
  token: string;
  card: InviteCard;
  /** 링크를 만든 본인이 연 경우 */
  isSelf: boolean;
  /** 자기 사주가 있거나 이미 한 번 잰 사람에게는 생년월일을 다시 묻지 않는다 */
  needsBirth: boolean;
  /** 프로필이 없는 사람에게만 별명을 받는다 */
  needsNickname: boolean;
  initialNickname?: string;
}) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
      <TopBar />

      <div className="relative -mx-6 h-[236px] overflow-hidden">
        <Image
          src={ASSETS.pose('thread')}
          alt="두 손으로 붉은 실을 펼쳐 든 월하"
          width={724}
          height={543}
          priority
          className="absolute left-1/2 top-0 h-[260px] w-auto max-w-none -translate-x-1/2"
        />
        <div className="night-fade absolute inset-0" aria-hidden="true" />
      </div>

      {card.status !== 'ok' ? (
        <div className="flex flex-col gap-6 text-center">
          <h1 className="m-0 font-display text-[24px] font-normal leading-[1.45] text-moon">
            {card.status === 'expired' ? '이 실은 시간이 지나 풀려 버렸어.' : '이 실은 어디로도 이어지지 않아.'}
          </h1>
          <p className="m-0 text-[15px] text-mist">보낸 사람에게 새 링크를 받아 줘. 그 전에 네 사주부터 펼쳐 봐도 좋아.</p>
          <PrimaryLink href="/start">내 사주 펼쳐 보기</PrimaryLink>
        </div>
      ) : isSelf ? (
        <div className="flex flex-col gap-6 text-center">
          <h1 className="m-0 font-display text-[24px] font-normal leading-[1.45] text-moon">네가 보낸 실이야.</h1>
          <p className="m-0 text-[15px] text-mist">이 주소를 실을 잇고 싶은 사람에게 보내 줘.</p>
          <PrimaryLink href="/friends">내 사람들 보기</PrimaryLink>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <EmblemMoon person={card.sender} size={84} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs tracking-[2px] text-thread-soft">월하</span>
              <h1 className="m-0 font-display text-[22px] font-normal leading-[1.45] text-moon">
                {josa(card.sender.nickname, '이/가')} 너한테 붉은 실을 보냈어.
              </h1>
              <p className="m-0 text-[13px] leading-[1.6] text-mist">
                {card.sender.dayMasterLabel}의 사람이야. 둘 사이의 실이 몇 가닥인지 봐 줄게.
              </p>
            </div>
          </div>
          <div className="changsal" aria-hidden="true" />
          <InviteForm
            token={token}
            needsBirth={needsBirth}
            needsNickname={needsNickname}
            initialNickname={initialNickname}
            senderName={card.sender.nickname}
          />
        </>
      )}

      <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
    </main>
  );
}
