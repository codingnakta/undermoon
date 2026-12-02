import Link from 'next/link';
import { LinkPending } from '@/components/pending';
import { EmblemMoon, PendingInvites, Strands } from '@/components/thread';
import { PrimaryLink, TopBar, WolhaLine } from '@/components/ui';
import { relationLabel } from '@/lib/compat/one-liner';
import type { FriendItem, PersonCard } from '@/lib/data/friends';
import { InviteBox, type InviteLink } from './InviteBox';

/** 친구 목록: 이어진 사람들의 문양, 관계, 점수. 초대 링크 만들기 */
export function FriendsView({ me, friends, pending, invite }: {
  /** dayMasterLabel이 없으면 아직 자기 사주를 펼치지 않은 사람이다 */
  me: { nickname: string; dayMasterLabel: string | null };
  friends: FriendItem[];
  pending: Array<{ token: string; sender: PersonCard }>;
  invite: InviteLink | null;
}) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
      <TopBar
        right={
          <Link href={me.dayMasterLabel ? '/report' : '/start'} className="text-brass underline underline-offset-4">
            {me.dayMasterLabel ? '내 풀이' : '내 사주 펼치기'}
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
          : me.dayMasterLabel
            ? `${me.nickname}, 아직 이어진 실이 없어. 궁금한 사람한테 한 가닥 보내 봐.`
            : `${me.nickname}, 아직 이어진 실이 없어.`}
      </WolhaLine>

      {pending.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="받은 실">
          <h2 className="m-0 font-display text-lg font-normal tracking-[1px] text-brass">받은 실</h2>
          <PendingInvites items={pending} />
        </section>
      )}

      {me.dayMasterLabel ? (
        <InviteBox initial={invite} dayMasterLabel={me.dayMasterLabel} />
      ) : (
        <section className="flex flex-col gap-4 rounded-[18px] border border-brass/60 px-5 py-5" aria-label="내 사주 펼치기">
          <div className="flex flex-col gap-1.5">
            <h2 className="m-0 font-display text-[20px] font-normal text-moon">네 사주도 펼쳐 볼까</h2>
            <p className="m-0 text-[13px] leading-[1.65] text-mist">
              사주를 펼치면 너도 실을 보낼 수 있고, 둘의 전체 궁합도 열려. 별명과 생년월일은 이미 적어 둔 걸 쓸게.
            </p>
          </div>
          <PrimaryLink href="/start">내 사주 펼쳐 보기</PrimaryLink>
        </section>
      )}

      {friends.length > 0 && (
        <section className="flex flex-col" aria-label="이어진 사람들">
          <h2 className="m-0 pb-1 font-display text-lg font-normal tracking-[1px] text-brass">이어진 사람들</h2>
          <ul className="m-0 list-none p-0">
            {friends.map((friend) => (
              <li key={friend.id} className="border-b border-moon/15">
                <Link href={`/friends/${friend.id}`} className="flex flex-col gap-3 py-5 no-underline">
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
                <span className="inline-flex items-center gap-2 self-end text-[13px] text-brass">
                  둘의 궁합 풀이 보기
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <LinkPending className="!size-3 !border" />
                </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
    </main>
  );
}
