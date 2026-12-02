/**
 * 초대 링크, 궁합 맛보기, 친구 관계.
 *
 * 궁합 계산은 서버에서만 한다. 두 사람의 사주를 화면으로 보내지 않고, 결과(점수, 가닥 수, 한 줄 평)만 보낸다.
 * 상대에게 보여 주는 것은 별명과 일간뿐이다.
 */
import 'server-only';

import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { INVITE_MAX_GUESTS, INVITE_TTL_DAYS } from '@/config/app';
import { bestKind, compatOneLiner, type Relation } from '@/lib/compat/one-liner';
import { DAY_MASTER_KEYS, ELEMENT_KO, STEMS, calculateFriendCompatibility, calculateSaju, SajuInputError, type CompatResult, type SajuChart } from '@/lib/saju';
import { getAdminSupabase } from '@/lib/supabase/server';

export interface PersonCard {
  nickname: string;
  /** 일간 키 (그림 파일 이름) */
  dayMasterKey: string;
  /** 예: 병화 */
  dayMasterLabel: string;
}

/** 일간 키에서 "병화" 같은 이름을 만든다 */
export function dayMasterLabelOf(key: string): string {
  const stem = STEMS[DAY_MASTER_KEYS.indexOf(key)];
  return stem ? stem.ko + ELEMENT_KO[stem.element] : '';
}

async function personCard(userId: string): Promise<PersonCard | null> {
  const admin = getAdminSupabase();
  const [profile, chart] = await Promise.all([
    admin.from('profiles').select('nickname').eq('id', userId).maybeSingle(),
    admin.from('saju_charts').select('day_master').eq('user_id', userId).maybeSingle(),
  ]);
  if (!profile.data || !chart.data) return null;
  const key = chart.data.day_master as string;
  return { nickname: profile.data.nickname as string, dayMasterKey: key, dayMasterLabel: dayMasterLabelOf(key) };
}

// --- 초대 링크 ---------------------------------------------------------------

/** 초대 링크를 만든다. 아직 유효한 링크가 있으면 그것을 돌려준다 (한 사람에 유효한 링크 하나) */
export async function createInvite(userId: string): Promise<{ token: string; expiresAt: string }> {
  const admin = getAdminSupabase();
  const existing = await admin
    .from('invites')
    .select('token, expires_at')
    .eq('sender_id', userId)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing.data) return { token: existing.data.token as string, expiresAt: existing.data.expires_at as string };

  const token = randomBytes(16).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000).toISOString();
  const inserted = await admin.from('invites').insert({ token, sender_id: userId, expires_at: expiresAt });
  if (inserted.error) throw new Error(`초대 링크 생성 실패: ${inserted.error.message}`);
  return { token, expiresAt };
}

export type InviteCard =
  | { status: 'ok'; senderId: string; sender: PersonCard; expiresAt: string }
  | { status: 'expired' | 'missing' };

/**
 * 초대 링크로 들어온 사람에게 보여 줄 것: 보낸 사람의 별명과 일간.
 * 링크를 만든 것 자체가 이 둘을 받는 사람에게 보여 줘도 된다는 동의다.
 */
export async function loadInviteCard(token: string): Promise<InviteCard> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return { status: 'missing' };
  const admin = getAdminSupabase();
  const { data } = await admin.from('invites').select('sender_id, expires_at').eq('token', token).maybeSingle();
  if (!data) return { status: 'missing' };
  if (Date.parse(data.expires_at as string) < Date.now()) return { status: 'expired' };
  const sender = await personCard(data.sender_id as string);
  if (!sender) return { status: 'missing' };
  return { status: 'ok', senderId: data.sender_id as string, sender, expiresAt: data.expires_at as string };
}

// --- 궁합 맛보기 -------------------------------------------------------------

export interface GuestBirth {
  calendar: 'solar' | 'lunar';
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
}

export interface CompatPreview {
  relation: Relation;
  score: number;
  strands: 1 | 2 | 3 | 4 | 5;
  oneLiner: string;
  guestDayMasterKey: string;
  guestDayMasterLabel: string;
  /** 사주를 펼치기 전에 넣은 생년월일로 잰 맛보기인지. 사주가 생기면 그것으로 다시 잰다 */
  fromBirthInput: boolean;
}

async function fullChart(admin: SupabaseClient, userId: string): Promise<SajuChart | null> {
  const { data } = await admin.from('saju_charts').select('chart').eq('user_id', userId).maybeSingle();
  return (data?.chart as SajuChart | undefined) ?? null;
}

/**
 * DB에 남기는 궁합 결과. 당사자가 직접 읽을 수 있는 칸이라 한 줄 평에 필요한 것만 남긴다.
 * 계산 결과 전체에는 두 사람의 글자와 지지 관계가 들어 있어, 그대로 두면 상대의 사주를 짐작할 수 있다.
 * 그래서 "가장 점수를 올린 요소"도 어느 글자인지는 빼고 종류(육합, 천간합…)만 남긴다.
 */
type StoredResult = Pick<CompatResult, 'engineVersion' | 'highlights'>;
const toStored = (result: CompatResult): StoredResult => ({
  engineVersion: result.engineVersion,
  highlights: { best: bestKind(result.highlights.best), caution: null },
});

export type CreatePreviewResult =
  | { ok: true }
  | { ok: false; reason: 'invite' | 'self' | 'birth' | 'failed'; message: string };

/**
 * 초대받은 사람의 궁합 맛보기를 계산해 저장한다.
 * 자기 사주가 이미 있는 사람이면 그것으로, 없으면 넣은 생년월일(시간 없이)로 계산한다.
 */
export async function createPreview(input: {
  token: string; guestId: string; relation: Relation; birth: GuestBirth | null;
}): Promise<CreatePreviewResult> {
  const card = await loadInviteCard(input.token);
  if (card.status !== 'ok') return { ok: false, reason: 'invite', message: '이 실은 더 이상 이어지지 않아. 새 링크를 받아 줘.' };
  if (card.senderId === input.guestId) return { ok: false, reason: 'self', message: '네가 보낸 실이야. 다른 사람에게 보내 줘.' };

  const admin = getAdminSupabase();
  const senderChart = await fullChart(admin, card.senderId);
  if (!senderChart) return { ok: false, reason: 'invite', message: '이 실은 더 이상 이어지지 않아.' };

  const [mine, others] = await Promise.all([
    admin
      .from('invite_previews')
      .select('birth_calendar, birth_year, birth_month, birth_day, birth_is_leap_month')
      .eq('invite_token', input.token)
      .eq('guest_id', input.guestId)
      .maybeSingle(),
    admin.from('invite_previews').select('id', { count: 'exact', head: true }).eq('invite_token', input.token),
  ]);
  if (!mine.data && (others.count ?? 0) >= INVITE_MAX_GUESTS) {
    return { ok: false, reason: 'invite', message: '이 실은 이미 많은 사람이 받아 봤어. 새 링크를 받아 줘.' };
  }

  let guestChart = await fullChart(admin, input.guestId);
  let birth: GuestBirth | null = null;
  if (!guestChart) {
    // 한 번 넣은 생년월일은 바꾸지 못한다. 다시 재도 처음 넣은 날짜로 잰다 (사이만 다시 고를 수 있다)
    const first = mine.data?.birth_year
      ? {
          calendar: mine.data.birth_calendar as GuestBirth['calendar'], year: mine.data.birth_year as number,
          month: mine.data.birth_month as number, day: mine.data.birth_day as number,
          isLeapMonth: Boolean(mine.data.birth_is_leap_month),
        }
      : null;
    input = { ...input, birth: first ?? input.birth };
    if (!input.birth) return { ok: false, reason: 'birth', message: '생년월일을 적어 줘.' };
    try {
      // 궁합은 연·월·일주로만 본다. 성별은 계산에 쓰이지 않아 아무 값이나 넣는다
      guestChart = calculateSaju({
        year: Number(input.birth.year), month: Number(input.birth.month), day: Number(input.birth.day),
        hour: null, calendar: input.birth.calendar === 'lunar' ? 'lunar' : 'solar',
        isLeapMonth: input.birth.calendar === 'lunar' && Boolean(input.birth.isLeapMonth), gender: 'female',
      });
    } catch (e) {
      if (e instanceof SajuInputError) return { ok: false, reason: 'birth', message: '달력에 없는 날짜야. 생년월일을 다시 봐 줘.' };
      throw e;
    }
    if (Date.parse(guestChart.time.utc) > Date.now()) return { ok: false, reason: 'birth', message: '아직 오지 않은 날짜야.' };
    birth = input.birth;
  }

  const result = calculateFriendCompatibility(senderChart, guestChart);
  const saved = await admin.from('invite_previews').upsert(
    {
      invite_token: input.token, guest_id: input.guestId, relation: input.relation,
      birth_calendar: birth?.calendar ?? null, birth_year: birth?.year ?? null, birth_month: birth?.month ?? null,
      birth_day: birth?.day ?? null, birth_is_leap_month: birth ? Boolean(birth.isLeapMonth) : null,
      guest_day_master: guestChart.dayMaster.key, score: result.score, strands: result.strands, result: toStored(result),
    },
    { onConflict: 'invite_token,guest_id' },
  );
  if (saved.error) return { ok: false, reason: 'failed', message: '실을 재다가 막혔어. 잠시 뒤에 다시 해 줘.' };
  return { ok: true };
}

/** 내가 본 맛보기. 본인 권한으로 읽는다 */
export async function loadPreview(supabase: SupabaseClient, token: string, guestId: string): Promise<CompatPreview | null> {
  const { data } = await supabase
    .from('invite_previews')
    .select('relation, score, strands, result, guest_day_master, birth_year')
    .eq('invite_token', token)
    .eq('guest_id', guestId)
    .maybeSingle();
  if (!data) return null;
  const relation = data.relation as Relation;
  const strands = data.strands as CompatPreview['strands'];
  return {
    relation, strands,
    score: data.score as number,
    oneLiner: compatOneLiner({ strands, highlights: (data.result as StoredResult).highlights }, relation),
    guestDayMasterKey: data.guest_day_master as string,
    guestDayMasterLabel: dayMasterLabelOf(data.guest_day_master as string),
    fromBirthInput: data.birth_year !== null,
  };
}

// --- 친구 연결 ---------------------------------------------------------------

export type ConnectResult =
  | { ok: true }
  | { ok: false; reason: 'invite' | 'self' | 'needs-chart' | 'failed'; message: string };

/**
 * "붉은 실 잇기". 링크를 보낸 것이 요청이고, 받은 사람이 누르면 바로 이어진다.
 * 두 사람 모두 자기 사주가 있어야 한다. 점수는 저장된 두 사주로 다시 계산해 남긴다.
 */
export async function connectFriend(input: { token: string; userId: string }): Promise<ConnectResult> {
  const card = await loadInviteCard(input.token);
  if (card.status !== 'ok') return { ok: false, reason: 'invite', message: '이 실은 더 이상 이어지지 않아. 새 링크를 받아 줘.' };
  if (card.senderId === input.userId) return { ok: false, reason: 'self', message: '네가 보낸 실이야.' };

  const admin = getAdminSupabase();
  const [senderChart, myChart, preview] = await Promise.all([
    fullChart(admin, card.senderId),
    fullChart(admin, input.userId),
    admin.from('invite_previews').select('relation').eq('invite_token', input.token).eq('guest_id', input.userId).maybeSingle(),
  ]);
  if (!senderChart) return { ok: false, reason: 'invite', message: '이 실은 더 이상 이어지지 않아.' };
  if (!myChart) return { ok: false, reason: 'needs-chart', message: '먼저 네 사주를 펼쳐 줘.' };

  const result = calculateFriendCompatibility(senderChart, myChart);
  const relation = ((preview.data?.relation as Relation | undefined) ?? 'friend');
  const inserted = await admin.from('friendships').insert({
    requester_id: card.senderId, addressee_id: input.userId, relation,
    status: 'accepted', score: result.score, strands: result.strands, result: toStored(result),
  });
  // 이미 이어진 사이면 그대로 둔다
  if (inserted.error && inserted.error.code !== '23505') {
    return { ok: false, reason: 'failed', message: '실을 잇다가 막혔어. 잠시 뒤에 다시 해 줘.' };
  }
  return { ok: true };
}

export async function isConnected(supabase: SupabaseClient, userId: string, otherId: string): Promise<boolean> {
  const { data } = await supabase
    .from('friendships')
    .select('id')
    .or(`and(requester_id.eq.${userId},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${userId})`)
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export interface FriendItem extends PersonCard {
  id: string;
  relation: Relation;
  score: number;
  strands: 1 | 2 | 3 | 4 | 5;
  oneLiner: string;
}

/** 내 친구 목록. 관계는 본인 권한으로 읽고, 상대의 별명과 일간만 서버가 덧붙인다 */
export async function listFriends(supabase: SupabaseClient, userId: string): Promise<FriendItem[]> {
  const { data } = await supabase
    .from('friendships')
    .select('id, requester_id, addressee_id, relation, score, strands, result, created_at')
    .eq('status', 'accepted')
    .order('created_at', { ascending: false });

  const items: FriendItem[] = [];
  for (const row of data ?? []) {
    const otherId = (row.requester_id === userId ? row.addressee_id : row.requester_id) as string;
    const card = await personCard(otherId);
    if (!card) continue;
    const relation = row.relation as Relation;
    const strands = row.strands as FriendItem['strands'];
    items.push({
      ...card, id: row.id as string, relation, strands, score: row.score as number,
      oneLiner: compatOneLiner({ strands, highlights: (row.result as StoredResult).highlights }, relation),
    });
  }
  return items;
}

/** 맛보기는 봤지만 아직 잇지 않은 초대. 로그인한 뒤 다시 찾아가게 해 준다 */
export async function listPendingInvites(supabase: SupabaseClient, userId: string): Promise<Array<{ token: string; sender: PersonCard }>> {
  const { data } = await supabase.from('invite_previews').select('invite_token').eq('guest_id', userId).order('created_at', { ascending: false });
  const pending: Array<{ token: string; sender: PersonCard }> = [];
  for (const row of data ?? []) {
    const card = await loadInviteCard(row.invite_token as string);
    if (card.status !== 'ok') continue;
    if (await isConnected(supabase, userId, card.senderId)) continue;
    pending.push({ token: row.invite_token as string, sender: card.sender });
  }
  return pending;
}
