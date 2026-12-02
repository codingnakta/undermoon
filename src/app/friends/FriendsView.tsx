import Link from 'next/link';
import { EmblemMoon, PendingInvites, Strands } from '@/components/thread';
import { TopBar, WolhaLine } from '@/components/ui';
import { relationLabel } from '@/lib/compat/one-liner';
import type { FriendItem, PersonCard } from '@/lib/data/friends';
import { InviteBox, type InviteLink } from './InviteBox';

/** 친구 목록: 이어진 사람들의 문양, 관계, 점수. 초대 링크 만들기 */
export function FriendsView({ me, friends, pending, invite }: {
  me: { nickname: string; dayMasterLabel: string };
  friends: FriendItem[];
  pending: Array<{ token: string; sender: PersonCard }>;
  invite: InviteLink | null;
}) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
      <TopBar
        right={
          <Link href="/report" className="text-brass underline underline-offset-4">
            내 풀이
          </Link>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <div className="flex items-baseline justify-between">
          <h1 className="m-0 font-display text-[26px] font-normal tracking-[1px] text-moon">내 사람들</h1>
          <span className="text-[13px] text-mist">이어진 사람 {friends.length}명</span>
        </div>
      </div>

      <WolhaLine face={friends.length > 0 ? 'warm' : 'smirk'}>
        {friends.length > 0
          ? `${me.nickname}, 네 실 끝에 이어진 사람들이야.`
          : `${me.nickname}, 아직 이어진 실이 없어. 궁금한 사람한테 한 가닥 보내 봐.`}
      </WolhaLine>

      {pending.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="받은 실">
          <h2 className="m-0 font-display text-lg font-normal tracking-[1px] text-brass">받은 실</h2>
          <PendingInvites items={pending} />
        </section>
      )}

      <InviteBox initial={invite} dayMasterLabel={me.dayMasterLabel} />

      {friends.length > 0 && (
        <section className="flex flex-col" aria-label="이어진 사람들">
          <h2 className="m-0 pb-1 font-display text-lg font-normal tracking-[1px] text-brass">이어진 사람들</h2>
          <ul className="m-0 list-none p-0">
            {friends.map((friend) => (
              <li key={friend.id} className="flex flex-col gap-3 border-b border-moon/15 py-5">
                <div className="flex items-center gap-4">
                  <EmblemMoon person={friend} size={64} />
                  <div className="flex min-w-0 grow flex-col gap-1">
                    <span className="truncate text-[17px] leading-tight text-moon">{friend.nickname}</span>
                    <span className="text-[13px] text-mist">
                      {friend.dayMasterLabel} · {relationLabel(friend.relation)}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="font-display leading-none text-moon">
                      <span className="text-[30px] tabular-nums">{friend.score}</span>
                      <span className="ml-0.5 text-sm text-mist">점</span>
                    </span>
                    <Strands count={friend.strands} />
                  </div>
                </div>
                <p className="m-0 text-[15px] leading-[1.7] text-moon/90">{friend.oneLiner}</p>
              </li>
            ))}
          </ul>
          <p className="m-0 pt-4 text-center text-[13px] text-mist">둘의 궁합 풀이 전체는 곧 열려.</p>
        </section>
      )}

      <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
    </main>
  );
}
