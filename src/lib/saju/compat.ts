/**
 * 궁합. 두 사람의 사주를 받아 관계와 점수를 낸다.
 *
 * 원칙
 * - 입력이 같으면 결과가 항상 같다 (무작위 요소 없음).
 * - 두 사람의 순서를 바꿔도 점수가 같다.
 * - 산식의 값은 모두 COMPAT_RULES에 모여 있고 docs/saju-engine.md에 설명한다.
 */
import { ELEMENTS, ELEMENT_KO, ENGINE_VERSION } from './constants';
import { analyzeElements, analyzeStrength } from './analysis';
import { branchRelations, stemRelations } from './relations';
import type {
  BranchRelationType, CompatBranchRelation, CompatResult, Element, PillarKey, SajuChart, StemRelationType,
} from './types';

export const COMPAT_RULES = {
  /** 일간끼리의 관계 */
  stem: { 천간합: 14, 생: 6, '같은 오행': 3, 극: -4, 천간충: -8 } as Record<StemRelationType, number>,
  /** 지지끼리의 관계 (같은 자리끼리 비교) */
  branch: { 육합: 10, 반합: 7, '같은 지지': 3, 자형: -3, 해: -4, 형: -5, 충: -10 } as Record<BranchRelationType, number>,
  /** 자리별 비중. 일지(배우자·가까운 관계 자리)가 가장 크다 */
  position: { day: 1, month: 0.5, year: 0.4, hour: 0.3 } as Record<PillarKey, number>,
  /** 상대에게 없는 오행을 내가 2개 이상 가지고 있을 때 (한 방향 최대 2개) */
  fillsLacking: 5,
  fillsLackingMinCount: 2,
  fillsLackingMaxPerPerson: 2,
  /** 상대의 일간 오행이 나에게 이로운 오행일 때 */
  favorableDayMaster: 4,
  /** 점수 = base + 원점수 × scale, 그다음 min~max로 자른다 */
  base: 66,
  scale: 0.9,
  min: 50,
  max: 99,
} as const;

export type ChartForCompat = Pick<SajuChart, 'pillars' | 'elements' | 'strength'>;

/**
 * 궁합용으로 시주를 뺀 모습. 연·월·일주만 남기고 오행 분포와 신강신약을 다시 낸다.
 *
 * 초대받은 사람은 생년월일만 넣고 맛보기를 보기 때문에, 궁합은 언제나 두 사람의
 * 연·월·일 여섯 글자로 본다. 그래야 시간을 아는 사람과 모르는 사람이 섞여도 기준이 같다.
 */
export function compatProfile(chart: Pick<SajuChart, 'pillars'>): ChartForCompat {
  const raw = (p: { stem: { index: number }; branch: { index: number } }) => ({ stem: p.stem.index, branch: p.branch.index });
  const set = { year: raw(chart.pillars.year), month: raw(chart.pillars.month), day: raw(chart.pillars.day), hour: null };
  return {
    pillars: { ...chart.pillars, hour: null },
    elements: analyzeElements(set),
    strength: analyzeStrength(set),
  };
}

/** 서비스에서 쓰는 궁합: 두 사람 모두 시주를 빼고 본다 */
export function calculateFriendCompatibility(
  a: Pick<SajuChart, 'pillars'>, b: Pick<SajuChart, 'pillars'>,
): CompatResult {
  return calculateCompatibility(compatProfile(a), compatProfile(b));
}

export function strandsOf(score: number): CompatResult['strands'] {
  if (score >= 90) return 5;
  if (score >= 80) return 4;
  if (score >= 70) return 3;
  if (score >= 60) return 2;
  return 1;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function calculateCompatibility(a: ChartForCompat, b: ChartForCompat): CompatResult {
  const R = COMPAT_RULES;
  const contributions: Array<{ label: string; points: number }> = [];

  // 1) 일간
  const sa = a.pillars.day.stem;
  const sb = b.pillars.day.stem;
  const stemTypes = stemRelations(sa.index, sb.index);
  const stemPoints = stemTypes.reduce((s, t) => s + R.stem[t], 0);
  if (stemTypes.length) {
    // 요약 문구는 두 사람의 순서와 무관하도록 글자 순번이 앞선 쪽을 먼저 쓴다
    const [x, y] = sa.index <= sb.index ? [sa, sb] : [sb, sa];
    contributions.push({ label: `일간 ${x.ko}·${y.ko} ${stemTypes.join('·')}`, points: stemPoints });
  }

  // 2) 지지 (같은 자리끼리)
  const positions: PillarKey[] = ['year', 'month', 'day', 'hour'];
  const positionKo: Record<PillarKey, string> = { year: '연지', month: '월지', day: '일지', hour: '시지' };
  const branches: CompatBranchRelation[] = [];
  for (const pos of positions) {
    const pa = a.pillars[pos];
    const pb = b.pillars[pos];
    if (!pa || !pb) continue;
    const types = branchRelations(pa.branch.index, pb.branch.index);
    const points = round1(types.reduce((s, t) => s + R.branch[t], 0) * R.position[pos]);
    branches.push({ position: pos, a: pa.branch.ko, b: pb.branch.ko, types, points });
    if (types.length) {
      const [x, y] = pa.branch.index <= pb.branch.index ? [pa.branch, pb.branch] : [pb.branch, pa.branch];
      contributions.push({ label: `${positionKo[pos]} ${x.ko}·${y.ko} ${types.join('·')}`, points });
    }
  }

  // 3) 오행 보완 (양방향)
  const complements: CompatResult['complements'] = [];
  const addComplements = (giver: ChartForCompat, receiver: ChartForCompat, to: 'a' | 'b') => {
    const filled = ELEMENTS
      .filter((e) => receiver.elements.counts[e] === 0 && giver.elements.counts[e] >= R.fillsLackingMinCount)
      .slice(0, R.fillsLackingMaxPerPerson);
    for (const e of filled) {
      complements.push({ to, element: e, reason: 'fills-lacking', points: R.fillsLacking });
      contributions.push({ label: `없는 ${ELEMENT_KO[e]} 기운을 채워 줌`, points: R.fillsLacking });
    }
    const giverEl: Element = giver.pillars.day.stem.element;
    if (receiver.strength.favorableElements.includes(giverEl)) {
      complements.push({ to, element: giverEl, reason: 'favorable-day-master', points: R.favorableDayMaster });
      contributions.push({ label: `일간의 ${ELEMENT_KO[giverEl]} 기운이 상대에게 이로움`, points: R.favorableDayMaster });
    }
  };
  addComplements(a, b, 'b');
  addComplements(b, a, 'a');

  const rawPoints = round1(
    stemPoints +
    branches.reduce((s, r) => s + r.points, 0) +
    complements.reduce((s, c) => s + c.points, 0),
  );
  const score = Math.max(R.min, Math.min(R.max, Math.round(R.base + rawPoints * R.scale)));

  // 순서를 바꿔도 같은 결과가 나오도록 점수 → 이름 순으로 고른다
  const sorted = [...contributions].sort((x, y) => y.points - x.points || x.label.localeCompare(y.label));
  const best = sorted.find((c) => c.points > 0)?.label ?? null;
  const caution = [...sorted].reverse().find((c) => c.points < 0)?.label ?? null;

  return {
    engineVersion: ENGINE_VERSION,
    score,
    strands: strandsOf(score),
    rawPoints,
    dayStem: { a: sa.ko, b: sb.ko, types: stemTypes, points: stemPoints },
    branches,
    complements,
    highlights: { best, caution },
  };
}

