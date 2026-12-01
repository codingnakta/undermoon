/**
 * 천간·지지 사이의 합, 충, 형, 해 판정. 사주 내부 관계와 궁합 계산에 함께 쓴다.
 */
import { STEMS, controls, generates, mod } from './constants';
import type { BranchRelationType, StemRelationType } from './types';

const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const pairs = (list: Array<[number, number]>) => new Set(list.map(([a, b]) => pairKey(a, b)));

/** 육합: 자축 인해 묘술 진유 사신 오미 */
const SIX_HARMONY = pairs([[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]]);
/** 형: 인사 사신 인신 / 축술 술미 축미 / 자묘 */
const PUNISHMENT = pairs([[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]]);
/** 자형: 진진 오오 유유 해해 */
const SELF_PUNISHMENT = new Set([4, 6, 9, 11]);
/** 해: 자미 축오 인사 묘진 신해 유술 */
const HARM = pairs([[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]]);

export function branchRelations(a: number, b: number): BranchRelationType[] {
  const out: BranchRelationType[] = [];
  const key = pairKey(a, b);
  if (a === b) {
    out.push(SELF_PUNISHMENT.has(a) ? '자형' : '같은 지지');
    return out;
  }
  if (SIX_HARMONY.has(key)) out.push('육합');
  // 삼합(신자진·해묘미·인오술·사유축) 중 두 글자가 만나면 반합
  if (mod(a - b, 4) === 0) out.push('반합');
  if (mod(a - b, 12) === 6) out.push('충');
  if (PUNISHMENT.has(key)) out.push('형');
  if (HARM.has(key)) out.push('해');
  return out;
}

export function stemRelations(a: number, b: number): StemRelationType[] {
  const sa = STEMS[a]!;
  const sb = STEMS[b]!;
  // 천간합: 갑기 을경 병신 정임 무계 (다섯 칸 차이)
  if (mod(a - b, 10) === 5) return ['천간합'];
  // 천간충: 갑경 을신 병임 정계 (같은 음양끼리 금↔목, 수↔화)
  const clash = pairs([[0, 6], [1, 7], [2, 8], [3, 9]]);
  if (clash.has(pairKey(a, b))) return ['천간충'];
  if (sa.element === sb.element) return ['같은 오행'];
  if (generates(sa.element, sb.element) || generates(sb.element, sa.element)) return ['생'];
  if (controls(sa.element, sb.element) || controls(sb.element, sa.element)) return ['극'];
  return [];
}
