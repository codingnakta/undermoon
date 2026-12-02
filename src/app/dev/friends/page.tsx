/**
 * 초대, 궁합 맛보기, 친구 목록 화면을 견본 값으로 띄워 보는 개발용 페이지.
 * ENABLE_DEV_PAGES=1일 때만 열린다. 배포 환경에서는 404다.
 *
 *   /dev/friends?view=friends            친구 목록 (&empty=1 이면 빈 목록)
 *   /dev/friends?view=invite             초대 링크 (&known=1 이면 사주가 이미 있는 사람, &status=expired|missing|self)
 *   /dev/friends?view=result&state=...   궁합 맛보기 (guest | needs-login | can-connect | connected, &strands=1..5)
 *   /dev/friends?view=loading            화면이 넘어가는 동안의 대기 화면
 */
import { notFound } from 'next/navigation';
import { FriendsView } from '@/app/friends/FriendsView';
import Loading from '@/app/loading';
import { InviteView } from '@/app/invite/[token]/InviteView';
import type { ResultState } from '@/app/invite/[token]/result/ResultActions';
import { ResultView } from '@/app/invite/[token]/result/ResultView';
import { compatOneLiner, type Relation } from '@/lib/compat/one-liner';
import { dayMasterLabelOf, type FriendItem, type PersonCard } from '@/lib/data/friends';
import { calculateFriendCompatibility, calculateSaju } from '@/lib/saju';

export const dynamic = 'force-dynamic';

const TOKEN = 'sampleTokenForLayout00';

const birth = (year: number, month: number, day: number) =>
  calculateSaju({ year, month, day, hour: null, calendar: 'solar', gender: 'female' });

/** 견본 사람들. 점수와 한 줄 평은 실제 계산식으로 낸다 */
const ME = { nickname: '지안', chart: birth(1997, 9, 21) };
const PEOPLE: Array<{ nickname: string; relation: Relation; chart: ReturnType<typeof birth> }> = [
  { nickname: '서하', relation: 'lover', chart: birth(1996, 3, 14) },
  { nickname: '도윤', relation: 'friend', chart: birth(1998, 11, 2) },
  { nickname: '엄마', relation: 'family', chart: birth(1969, 6, 27) },
  { nickname: '별명이열글자인사람이야', relation: 'friend', chart: birth(1995, 1, 8) },
];

const card = (nickname: string, chart: ReturnType<typeof birth>): PersonCard => ({
  nickname, dayMasterKey: chart.dayMaster.key, dayMasterLabel: dayMasterLabelOf(chart.dayMaster.key),
});

export default async function DevFriendsPage({ searchParams }: {
  searchParams: Promise<{ view?: string; state?: string; empty?: string; known?: string; status?: string; strands?: string }>;
}) {
  if (process.env.ENABLE_DEV_PAGES !== '1') notFound();
  const { view, state, empty, known, status, strands } = await searchParams;

  const friends: FriendItem[] = PEOPLE.map((person, i) => {
    const result = calculateFriendCompatibility(ME.chart, person.chart);
    return {
      ...card(person.nickname, person.chart), id: String(i), relation: person.relation,
      score: result.score, strands: result.strands, oneLiner: compatOneLiner(result, person.relation),
    };
  });
  const sender = card(PEOPLE[0]!.nickname, PEOPLE[0]!.chart);

  if (view === 'loading') return <Loading />;

  if (view === 'invite') {
    return (
      <InviteView
        token={TOKEN}
        card={
          status === 'expired' || status === 'missing'
            ? { status }
            : { status: 'ok', senderId: 'sample', sender, expiresAt: '2026-12-05T03:00:00.000Z' }
        }
        isSelf={status === 'self'}
        hasChart={known === '1'}
      />
    );
  }

  if (view === 'result') {
    const result = calculateFriendCompatibility(PEOPLE[0]!.chart, ME.chart);
    // &strands=1..5 로 가닥 수별 모습을 본다 (점수는 그 구간의 값으로 바꿔 넣는다)
    const forced = [1, 2, 3, 4, 5].includes(Number(strands)) ? (Number(strands) as 1 | 2 | 3 | 4 | 5) : null;
    const shown = forced ? { ...result, strands: forced, score: [52, 63, 72, 84, 96][forced - 1]! } : result;
    const states: ResultState[] = ['guest', 'needs-login', 'can-connect', 'connected'];
    return (
      <ResultView
        token={TOKEN}
        sender={sender}
        me={{ ...card(state === 'guest' || !state ? '나' : ME.nickname, ME.chart) }}
        preview={{
          relation: 'lover', score: shown.score, strands: shown.strands, oneLiner: compatOneLiner(shown, 'lover'),
          guestDayMasterKey: ME.chart.dayMaster.key, guestDayMasterLabel: dayMasterLabelOf(ME.chart.dayMaster.key),
          fromBirthInput: true,
        }}
        state={states.find((s) => s === state) ?? 'guest'}
        loginResult={null}
      />
    );
  }

  return (
    <FriendsView
      me={{ nickname: ME.nickname, dayMasterLabel: dayMasterLabelOf(ME.chart.dayMaster.key) }}
      friends={empty === '1' ? [] : friends}
      pending={empty === '1' ? [] : [{ token: TOKEN, sender: card('하람', birth(1999, 5, 5)) }]}
      invite={empty === '1' ? null : { token: TOKEN, expiresAt: '2026-12-05T03:00:00.000Z' }}
    />
  );
}
