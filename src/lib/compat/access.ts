/**
 * 궁합 풀이 전체를 볼 수 있는지 (기획서 2번의 열람 권한 규칙).
 * 두 사람이 모두 자기 풀이를 결제했고, 친구로 이어져 있어야 열린다. 한쪽이라도 빠지면 맛보기까지만 보인다.
 */
export type CompatAccess =
  /** 전체가 열린다 */
  | 'open'
  /** 이 관계의 당사자가 아니거나, 아직 이어지지 않았다 */
  | 'not-connected'
  /** 내가 아직 내 풀이를 열지 않았다 */
  | 'needs-me'
  /** 상대가 아직 자기 풀이를 열지 않았다 */
  | 'needs-other'
  /** 둘 다 아직 열지 않았다 */
  | 'needs-both';

export function compatAccess(input: {
  /** 보는 사람이 이 관계의 두 당사자 중 하나인가 */
  isParty: boolean;
  /** 친구 관계의 상태 */
  status: string;
  /** 보는 사람이 구글 로그인을 하고 자기 풀이를 결제했는가 */
  mePaid: boolean;
  otherPaid: boolean;
}): CompatAccess {
  if (!input.isParty || input.status !== 'accepted') return 'not-connected';
  if (input.mePaid && input.otherPaid) return 'open';
  if (!input.mePaid && !input.otherPaid) return 'needs-both';
  return input.mePaid ? 'needs-other' : 'needs-me';
}
