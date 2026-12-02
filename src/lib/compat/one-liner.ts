/**
 * 궁합 맛보기의 한 줄 평.
 *
 * 가입하지 않은 사람도 보는 화면이라 모델을 부르지 않고, 점수 구간과 관계 유형으로 정해진 문장을 쓴다.
 * 같은 두 사람은 언제나 같은 문장을 본다. 표현 규칙(단정하지 않는다, 깎아내리지 않는다)을 지킨 문장만 둔다.
 */
import type { CompatResult } from '@/lib/saju';

export type Relation = 'lover' | 'friend' | 'family' | 'coworker';

export const RELATIONS: Array<{ key: Relation; label: string }> = [
  { key: 'lover', label: '연인 · 썸' },
  { key: 'friend', label: '친구' },
  { key: 'family', label: '가족' },
  { key: 'coworker', label: '동료' },
];

export const relationLabel = (key: Relation): string => RELATIONS.find((r) => r.key === key)?.label ?? '친구';

/** 실 가닥 수(1~5)별 첫 문장 */
const BY_STRANDS: Record<Relation, Record<CompatResult['strands'], string>> = {
  lover: {
    5: '실이 굵게 꼬였네. 한번 묶이면 쉽게 풀릴 사이가 아니야.',
    4: '서로 끌어당기는 힘이 분명해. 손만 놓지 않으면 오래 가.',
    3: '닮은 데와 다른 데가 반반이야. 그 다른 데가 설렘이 되기도 해.',
    2: '결이 꽤 달라. 그래서 서로한테 배울 게 많은 사이야.',
    1: '실이 가늘어. 대신 조심히 다루면 오히려 단단해져.',
  },
  friend: {
    5: '말하지 않아도 통하는 사이야. 이런 실은 흔치 않아.',
    4: '같이 있으면 일이 잘 풀리는 조합이야. 오래 곁에 둬.',
    3: '편할 땐 편하고 티격태격할 땐 하는, 딱 친구다운 사이야.',
    2: '보는 방향이 달라. 그래서 서로의 빈 데를 채워 줄 수 있어.',
    1: '자주 부딪힐 수 있는 실이야. 거리를 조금 두면 오래 가.',
  },
  family: {
    5: '곁에 두면 든든한 사이야. 서로 기댈 줄 알아.',
    4: '말을 길게 안 해도 마음이 닿는 사이야. 자주 얼굴을 봐.',
    3: '잘 맞는 날과 안 맞는 날이 번갈아 와. 기대를 조금만 낮추면 편해져.',
    2: '아끼는 방식이 서로 달라. 그 다름을 알아 두면 서운할 일이 줄어.',
    1: '가까울수록 부딪히는 실이야. 한 발 떨어져서 봐 주는 게 약이야.',
  },
  coworker: {
    5: '손발이 척척 맞는 사이야. 같이 맡으면 일이 빨리 끝나.',
    4: '맡은 자리가 잘 나뉘는 조합이야. 같이 일하기 좋아.',
    3: '일은 무난하게 굴러가는 사이야. 중요한 건 말로 한 번 더 맞춰 둬.',
    2: '일하는 방식이 달라서 답답할 때가 있어. 역할을 나누면 수월해.',
    1: '방식이 자주 엇갈리는 실이야. 기준을 글로 적어 두면 덜 부딪혀.',
  },
};

/** 가장 점수를 올린 요소에 따라 덧붙이는 문장. 위에서부터 먼저 맞는 것을 쓴다 */
const BY_BEST: Array<[pattern: string, sentence: string]> = [
  ['천간합', '일간끼리 손을 맞잡은 모양이라 처음부터 편했을 거야.'],
  ['육합', '뿌리가 서로 맞물려 있어.'],
  ['반합', '같은 쪽을 바라보는 기운이 있어.'],
  ['채워 줌', '한쪽에 없는 기운을 다른 쪽이 들고 있어.'],
  ['이로움', '곁에 있는 것만으로 힘이 되는 기운이야.'],
  ['생', '한쪽이 다른 쪽을 키워 주는 사이야.'],
  ['같은 오행', '닮은 구석이 많아서 말이 잘 통해.'],
];

/**
 * 가장 점수를 올린 요소의 종류만 남긴다 (예: "일지 자·축 육합" → "육합").
 * 저장하는 값에 어느 글자끼리의 관계인지를 남기지 않기 위한 것. 한 줄 평은 종류만 있으면 같은 문장이 나온다.
 */
export function bestKind(best: string | null): string | null {
  return BY_BEST.find(([pattern]) => (best ?? '').includes(pattern))?.[0] ?? null;
}

export function compatOneLiner(result: Pick<CompatResult, 'strands' | 'highlights'>, relation: Relation): string {
  const first = BY_STRANDS[relation][result.strands];
  const best = result.highlights.best ?? '';
  const second = BY_BEST.find(([pattern]) => best.includes(pattern))?.[1];
  return second ? `${first} ${second}` : first;
}
