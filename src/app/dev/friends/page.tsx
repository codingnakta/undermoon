/**
 * 초대, 궁합 맛보기, 친구 목록 화면을 견본 값으로 띄워 보는 개발용 페이지.
 * ENABLE_DEV_PAGES=1일 때만 열린다. 배포 환경에서는 404다.
 *
 *   /dev/friends?view=friends            친구 목록 (&empty=1 이면 빈 목록, &nochart=1 이면 사주를 아직 펼치지 않은 사람)
 *   /dev/friends?view=invite             초대 링크 (&known=1 이면 사주가 이미 있는 사람, &status=expired|missing|self)
 *   /dev/friends?view=result&state=...   궁합 맛보기 (needs-login | can-connect | connected, &strands=1..5, &report=1 이면 사주가 있는 사람)
 *   /dev/friends?view=start              초대에서 적은 값이 채워진 정보 입력 폼
 *   /dev/friends?view=compat&access=...  궁합 풀이 (open | needs-me | needs-other | needs-both, &writing=1 이면 쓰는 중, &rel=friend|family|coworker)
 *   /dev/friends?view=loading            화면이 넘어가는 동안의 대기 화면
 */
import { notFound } from 'next/navigation';
import { CompatView } from '@/app/friends/[id]/CompatView';
import { FriendsView } from '@/app/friends/FriendsView';
import Loading from '@/app/loading';
import { StartForm } from '@/app/start/StartForm';
import { InviteView } from '@/app/invite/[token]/InviteView';
import type { ResultState } from '@/app/invite/[token]/result/ResultActions';
import { ResultView } from '@/app/invite/[token]/result/ResultView';
import type { CompatAccess } from '@/lib/compat/access';
import { buildCompatFacts } from '@/lib/compat/facts';
import { compatOneLiner, type Relation } from '@/lib/compat/one-liner';
import type { CompatReportContent } from '@/lib/compat/schema';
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
  { nickname: '별명이열글자인사람이야', relation: 'coworker', chart: birth(1995, 1, 8) },
];

/** 궁합 풀이의 견본 글 (배치 확인용) */
const SAMPLE_COMPAT: Omit<CompatReportContent, 'gifts'> = {
  face: 'smirk',
  opening: '서하, 지안. 어디 보자, 둘이 꽤 재밌는 조합인데?',
  meeting: {
    headline: '칼집 속의 칼과 한낮의 해',
    paragraphs: [
      '서하는 잘 벼린 칼이고 지안은 한낮의 해야. 해는 숨기는 게 없고 칼은 쉽게 뽑히지 않지. 그래서 처음 만났을 때 지안은 서하가 속을 안 보여 준다고 느꼈을 거고, 서하는 지안이 너무 환해서 눈이 부셨을 거야. 불이 쇠를 달구는 사이라 지안 옆에 있으면 서하는 평소보다 말이 많아져. 그게 싫지 않으니까 둘이 여기까지 온 거고.',
      '서하에게는 물의 기운이 넉넉하고 지안에게는 그게 없어. 지안이 달아오를 때 서하가 한마디 툭 던지면 열이 식는 건 그래서야. 반대로 지안의 불은 서하에게 힘이 되는 기운이야. 혼자 있으면 생각만 깊어지는 서하가 지안을 만나면 일단 움직이게 돼. 둘이 같이 있으면 각자 혼자일 때보다 덜 지치는 이유가 여기 있어.',
      '속마음의 자리는 서로 다른 쪽을 보고 있어. 쉬는 날을 보내는 방식이 다르다는 뜻이야. 한 사람은 나가자 하고 한 사람은 쉬자 하는 장면이 익숙할 거야. 대신 바깥에서 일하는 방식은 같은 쪽으로 힘이 모여. 같이 뭔가를 준비하거나 계획할 때는 손발이 잘 맞아.',
    ],
  },
  relation: {
    headline: '말로 하는 사람과 행동으로 하는 사람',
    paragraphs: [
      '지안은 좋으면 좋다고 말하는 사람이야. 서하는 말 대신 챙기는 걸로 보여 주지. 지안이 지나가듯 한 말을 서하는 기억해 뒀다가 한참 뒤에 꺼내. 지안은 그걸 표현이라고 알아봐 주면 되고, 서하는 가끔은 소리 내서 말해 주면 돼. 한마디면 지안은 사흘을 기분 좋게 지내.',
      '부딪힐 때는 속도가 달라. 지안은 그 자리에서 다 말하고 풀고 싶어 하고, 서하는 생각이 정리될 때까지 입을 닫아. 지안에게 그 침묵은 벽처럼 느껴지고, 서하에게 지안의 재촉은 불 앞에 선 것처럼 느껴져. 서하가 "내일 얘기하자"고 시간을 말해 주기만 해도 지안은 기다릴 수 있어.',
      '둘이 같이 해 보면 좋은 건 손으로 뭔가 만드는 일이야. 요리도 좋고 가구 조립도 좋아. 지안이 벌이고 서하가 마무리하는 흐름이 자연스럽게 나와. 다 만들고 나서 지안이 먼저 고맙다고 말하고, 서하가 한마디 받아 주는 것까지가 한 세트야.',
    ],
  },
  caution: {
    headline: '빛은 줄이고, 칼집은 열고',
    paragraphs: [
      '서하가 조심할 건 말없이 혼자 결론 내리는 버릇이야. 서하 안에서는 충분히 고민한 끝이지만 지안에게는 통보처럼 들려. 지안은 결과보다 과정에서 빠진 게 서운한 사람이거든. 결론이 덜 났어도 "이런 생각을 하는 중이야" 하고 중간에 한 번만 보여 줘.',
      '지안이 조심할 건 좋은 뜻으로 밀어붙이는 거야. 지안은 서하를 위해서 한 말인데 서하에게는 등을 떠미는 손처럼 느껴질 때가 있어. 서하는 스스로 정한 속도로 움직여야 제 실력이 나오는 사람이야. 권하는 건 한 번만 하고, 그다음은 서하가 고르게 둬.',
    ],
  },
};

const card = (nickname: string, chart: ReturnType<typeof birth>): PersonCard => ({
  nickname, dayMasterKey: chart.dayMaster.key, dayMasterLabel: dayMasterLabelOf(chart.dayMaster.key),
});

export default async function DevFriendsPage({ searchParams }: {
  searchParams: Promise<{
    view?: string; state?: string; empty?: string; known?: string; status?: string; strands?: string; report?: string; nochart?: string;
    access?: string; writing?: string; rel?: string;
  }>;
}) {
  if (process.env.ENABLE_DEV_PAGES !== '1') notFound();
  const { view, state, empty, known, status, strands, report, nochart, access, writing, rel } = await searchParams;

  const friends: FriendItem[] = PEOPLE.map((person, i) => {
    const result = calculateFriendCompatibility(ME.chart, person.chart);
    return {
      ...card(person.nickname, person.chart), id: String(i), relation: person.relation,
      score: result.score, strands: result.strands, oneLiner: compatOneLiner(result, person.relation),
    };
  });
  const sender = card(PEOPLE[0]!.nickname, PEOPLE[0]!.chart);

  if (view === 'loading') return <Loading />;

  if (view === 'compat') {
    const relation: Relation = rel === 'friend' || rel === 'family' || rel === 'coworker' ? rel : 'lover';
    // 견본 글과 맞도록, 서로 주고받는 기운이 있는 경금 일간의 날짜를 쓴다
    const other = { nickname: '서하', chart: birth(1994, 1, 14) };
    // 점수와 "서로 채워 주는 기운"은 실제 계산식으로 낸다. 글만 견본이다
    const { result, gifts } = buildCompatFacts(
      { nickname: other.nickname, chart: other.chart }, { nickname: ME.nickname, chart: ME.chart }, relation,
    );
    const accesses: CompatAccess[] = ['open', 'needs-me', 'needs-other', 'needs-both'];
    const shownAccess = accesses.find((a) => a === access) ?? 'open';
    const sample: CompatReportContent = { ...SAMPLE_COMPAT, gifts };
    return (
      <CompatView
        generate={false}
        shareSrc="/dev/share?kind=pair"
        data={{
          friendshipId: 'sample', relation, score: result.score, strands: result.strands,
          oneLiner: compatOneLiner(result, relation),
          first: card(other.nickname, other.chart), second: card(ME.nickname, ME.chart), viewer: 'second',
          access: shownAccess, viewerHasReport: true,
          report: shownAccess === 'open' && writing !== '1' ? sample : null,
        }}
      />
    );
  }

  if (view === 'start') {
    return (
      <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
        <StartForm prefill={{ nickname: '도윤', birth: { calendar: 'lunar', year: 1998, month: 7, day: 21, isLeapMonth: false } }} />
      </main>
    );
  }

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
        needsBirth={known !== '1'}
        needsNickname={known !== '1'}
      />
    );
  }

  if (view === 'result') {
    const result = calculateFriendCompatibility(PEOPLE[0]!.chart, ME.chart);
    // &strands=1..5 로 가닥 수별 모습을 본다 (점수는 그 구간의 값으로 바꿔 넣는다)
    const forced = [1, 2, 3, 4, 5].includes(Number(strands)) ? (Number(strands) as 1 | 2 | 3 | 4 | 5) : null;
    const shown = forced ? { ...result, strands: forced, score: [52, 63, 72, 84, 96][forced - 1]! } : result;
    const states: ResultState[] = ['needs-login', 'can-connect', 'connected'];
    return (
      <ResultView
        token={TOKEN}
        sender={sender}
        me={card(ME.nickname, ME.chart)}
        preview={{
          relation: 'lover', score: shown.score, strands: shown.strands, oneLiner: compatOneLiner(shown, 'lover'),
          guestDayMasterKey: ME.chart.dayMaster.key, guestDayMasterLabel: dayMasterLabelOf(ME.chart.dayMaster.key),
          guestNickname: ME.nickname, fromBirthInput: true,
        }}
        state={states.find((s) => s === state) ?? 'needs-login'}
        hasReport={report === '1'}
        loginResult={null}
      />
    );
  }

  return (
    <FriendsView
      me={{ nickname: ME.nickname, dayMasterLabel: nochart === '1' ? null : dayMasterLabelOf(ME.chart.dayMaster.key) }}
      friends={empty === '1' ? [] : nochart === '1' ? friends.slice(0, 1) : friends}
      pending={empty === '1' || nochart === '1' ? [] : [{ token: TOKEN, sender: card('하람', birth(1999, 5, 5)) }]}
      invite={empty === '1' ? null : { token: TOKEN, expiresAt: '2026-12-05T03:00:00.000Z' }}
    />
  );
}
