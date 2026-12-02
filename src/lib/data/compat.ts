/**
 * 궁합 풀이를 읽고 만드는 곳.
 *
 * 열람 조건(두 사람 모두 결제 + 친구로 이어짐)은 여기서 서버가 확인한다. "상대가 결제했는가"는
 * 사용자 권한으로는 알 수 없는 값이라, 궁합 풀이 테이블은 브라우저에서 읽지 못하고 서버만 읽고 쓴다.
 * 두 사람의 사주는 서버 안에서만 쓰고, 화면으로는 글과 "서로 채워 주는 기운"만 보낸다.
 */
import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { compatAccess, type CompatAccess } from '@/lib/compat/access';
import { buildCompatFacts } from '@/lib/compat/facts';
import { generateCompat } from '@/lib/compat/generate';
import { bestKind, compatOneLiner, type Relation } from '@/lib/compat/one-liner';
import type { CompatReportContent } from '@/lib/compat/schema';
import { costUsd, getLlmProvider } from '@/lib/llm';
import type { SajuChart } from '@/lib/saju';
import { getAdminSupabase } from '@/lib/supabase/server';
import { personCard, type PersonCard } from './friends';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 쓰는 중 표시가 이보다 오래됐으면 멈춘 것으로 보고 다시 쓴다 */
const STALE_PENDING_MS = 3 * 60 * 1000;

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  relation: Relation;
  status: string;
  score: number;
  strands: 1 | 2 | 3 | 4 | 5;
  result: { highlights: { best: string | null; caution: string | null } };
  addressee_day_master: string | null;
}

const FRIENDSHIP_COLUMNS = 'id, requester_id, addressee_id, relation, status, score, strands, result, addressee_day_master';

async function paid(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin.from('payments').select('id').eq('user_id', userId).eq('status', 'paid').limit(1);
  return (data?.length ?? 0) > 0;
}

export interface CompatPageData {
  friendshipId: string;
  relation: Relation;
  score: number;
  strands: 1 | 2 | 3 | 4 | 5;
  oneLiner: string;
  /** 실을 보낸 사람 */
  first: PersonCard;
  /** 실을 받은 사람 */
  second: PersonCard;
  /** 지금 보는 사람이 둘 중 누구인지 */
  viewer: 'first' | 'second';
  access: CompatAccess;
  /** 보는 사람이 자기 사주를 펼쳤는지 (어디로 안내할지 정할 때 쓴다) */
  viewerHasReport: boolean;
  /** 이미 쓴 궁합 풀이. 열람 조건이 안 되면 항상 null */
  report: CompatReportContent | null;
}

/**
 * 궁합 풀이 화면에 필요한 것. 친구 관계는 본인 권한으로 읽으므로 당사자가 아니면 null이다.
 */
export async function loadCompatPage(
  supabase: SupabaseClient, user: { id: string; isAnonymous: boolean }, friendshipId: string,
): Promise<CompatPageData | null> {
  if (!UUID.test(friendshipId)) return null;
  const { data } = await supabase.from('friendships').select(FRIENDSHIP_COLUMNS).eq('id', friendshipId).maybeSingle();
  const row = data as FriendshipRow | null;
  if (!row) return null;

  const viewer = row.requester_id === user.id ? 'first' : 'second';
  const otherId = viewer === 'first' ? row.addressee_id : row.requester_id;
  const admin = getAdminSupabase();
  const [first, second, mePaid, otherPaid, myReport] = await Promise.all([
    personCard(row.requester_id),
    personCard(row.addressee_id, row.addressee_day_master),
    user.isAnonymous ? Promise.resolve(false) : paid(admin, user.id),
    paid(admin, otherId),
    supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle(),
  ]);
  if (!first || !second) return null;

  const access = compatAccess({ isParty: true, status: row.status, mePaid, otherPaid });
  let report: CompatReportContent | null = null;
  if (access === 'open') {
    const saved = await admin.from('compat_reports').select('status, content').eq('friendship_id', row.id).maybeSingle();
    if (saved.data?.status === 'done') report = saved.data.content as CompatReportContent;
  }

  return {
    friendshipId: row.id, relation: row.relation, score: row.score, strands: row.strands,
    oneLiner: compatOneLiner({ strands: row.strands, highlights: row.result.highlights }, row.relation),
    first, second, viewer, access, viewerHasReport: Boolean(myReport.data), report,
  };
}

/** 궁합 공유 카드에 올릴 것: 두 사람의 별명과 일간, 점수, 가닥 수, 한 줄 평 */
export interface PairCardSource {
  first: PersonCard;
  second: PersonCard;
  score: number;
  strands: 1 | 2 | 3 | 4 | 5;
  oneLiner: string;
}

/** 친구 관계는 본인 권한으로 읽으므로 당사자가 아니면 null이다 */
export async function loadPairCard(supabase: SupabaseClient, friendshipId: string): Promise<PairCardSource | null> {
  if (!UUID.test(friendshipId)) return null;
  const { data } = await supabase.from('friendships').select(FRIENDSHIP_COLUMNS).eq('id', friendshipId).maybeSingle();
  const row = data as FriendshipRow | null;
  if (!row || row.status !== 'accepted') return null;
  const [first, second] = await Promise.all([
    personCard(row.requester_id),
    personCard(row.addressee_id, row.addressee_day_master),
  ]);
  if (!first || !second) return null;
  return {
    first, second, score: row.score, strands: row.strands,
    oneLiner: compatOneLiner({ strands: row.strands, highlights: row.result.highlights }, row.relation),
  };
}

export type CompatReportOutcome =
  | { ok: true; content: CompatReportContent }
  | { ok: false; reason: 'not-found' | 'locked' | 'in-progress' | 'failed' };

/**
 * 궁합 풀이를 만든다. 이미 있으면 그것을 돌려준다 (다시 열어도 같은 내용).
 * 두 사람이 동시에 열어도 한 번만 쓰도록, 먼저 온 요청이 "쓰는 중" 표시를 남긴다.
 */
export async function createCompatReport(
  user: { id: string; isAnonymous: boolean }, friendshipId: string,
): Promise<CompatReportOutcome> {
  if (!UUID.test(friendshipId)) return { ok: false, reason: 'not-found' };
  const admin = getAdminSupabase();
  const { data } = await admin.from('friendships').select(FRIENDSHIP_COLUMNS).eq('id', friendshipId).maybeSingle();
  const row = data as FriendshipRow | null;
  const isParty = Boolean(row) && (row!.requester_id === user.id || row!.addressee_id === user.id);
  if (!row || !isParty) return { ok: false, reason: 'not-found' };

  const otherId = row.requester_id === user.id ? row.addressee_id : row.requester_id;
  const [mePaid, otherPaid] = await Promise.all([
    user.isAnonymous ? Promise.resolve(false) : paid(admin, user.id),
    paid(admin, otherId),
  ]);
  if (compatAccess({ isParty, status: row.status, mePaid, otherPaid }) !== 'open') return { ok: false, reason: 'locked' };

  const existing = await admin.from('compat_reports').select('status, content, updated_at').eq('friendship_id', row.id).maybeSingle();
  if (existing.data?.status === 'done') return { ok: true, content: existing.data.content as CompatReportContent };
  if (existing.data?.status === 'pending') {
    const age = Date.now() - Date.parse(existing.data.updated_at as string);
    if (age < STALE_PENDING_MS) return { ok: false, reason: 'in-progress' };
    await admin.from('compat_reports').update({ updated_at: new Date().toISOString() }).eq('friendship_id', row.id);
  } else {
    const claim = await admin.from('compat_reports').insert({ friendship_id: row.id, status: 'pending' });
    // 그사이 다른 요청(상대의 화면)이 먼저 시작했으면 그쪽에 맡긴다
    if (claim.error) return { ok: false, reason: claim.error.code === '23505' ? 'in-progress' : 'failed' };
  }

  try {
    const [charts, profiles] = await Promise.all([
      admin.from('saju_charts').select('user_id, chart').in('user_id', [row.requester_id, row.addressee_id]),
      admin.from('profiles').select('id, nickname').in('id', [row.requester_id, row.addressee_id]),
    ]);
    const chartOf = (id: string) => charts.data?.find((c) => c.user_id === id)?.chart as SajuChart | undefined;
    const nameOf = (id: string) => profiles.data?.find((p) => p.id === id)?.nickname as string | undefined;
    const firstChart = chartOf(row.requester_id);
    const secondChart = chartOf(row.addressee_id);
    const firstName = nameOf(row.requester_id);
    const secondName = nameOf(row.addressee_id);
    // 둘 다 결제했다면 사주와 별명이 있다. 없으면 자료가 어긋난 것이다
    if (!firstChart || !secondChart || !firstName || !secondName) throw new Error('두 사람의 사주나 별명을 찾지 못함');

    const { facts, result, gifts } = buildCompatFacts(
      { nickname: firstName, chart: firstChart }, { nickname: secondName, chart: secondChart }, row.relation,
    );
    const generated = await generateCompat(getLlmProvider(), facts);
    const content: CompatReportContent = { ...generated.content, gifts };

    await admin
      .from('compat_reports')
      .update({
        status: 'done', content, score: result.score, model: generated.model, engine_version: result.engineVersion,
        updated_at: new Date().toISOString(),
      })
      .eq('friendship_id', row.id);
    // 풀이의 근거가 된 점수와 목록의 점수가 어긋나지 않게 맞춰 둔다
    await admin
      .from('friendships')
      .update({
        score: result.score, strands: result.strands,
        result: { engineVersion: result.engineVersion, highlights: { best: bestKind(result.highlights.best), caution: null } },
      })
      .eq('id', row.id);

    const cost = costUsd(generated.model, generated.usage);
    console.log(
      `[compat] 궁합 풀이 생성: ${Math.round(generated.durationMs / 100) / 10}초, 시도 ${generated.attempts}번, $${cost?.toFixed(4) ?? '?'}`,
    );
    return { ok: true, content };
  } catch (error) {
    // 실패하면 "쓰는 중" 표시를 지워서 다시 시도할 수 있게 한다
    await admin.from('compat_reports').delete().eq('friendship_id', row.id).eq('status', 'pending');
    throw error;
  }
}
