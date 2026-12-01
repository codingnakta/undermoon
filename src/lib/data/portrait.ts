/**
 * 인연의 초상을 만들고 저장하고 보여 주는 곳.
 *
 * 그림은 비공개 저장소에 두고, 본인 확인을 마친 서버가 잠깐 유효한 주소를 만들어 준다.
 * 한 번 만든 그림은 다시 만들지 않는다.
 */
import 'server-only';

import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getImageProvider } from '@/lib/image';
import {
  buildPortraitPrompt, describePortrait, pickPortraits, PORTRAIT_KINDS,
  type PortraitKind, type PreferredGender,
} from '@/lib/portrait/spec';
import type { SajuChart } from '@/lib/saju';
import { getAdminSupabase } from '@/lib/supabase/server';

const BUCKET = 'portraits';
/** 그림 주소가 유효한 시간(초). 화면을 다시 열면 새로 받는다 */
const SIGNED_URL_SECONDS = 60 * 60;
/** "그리는 중" 표시가 이보다 오래되면 실패한 것으로 보고 다시 그린다 */
const STALE_PENDING_MS = 3 * 60 * 1000;

export interface PortraitView {
  kind: PortraitKind;
  title: string;
  /** 예: "나무를 닮은 사람" */
  nature: string;
  /** 그림 주소. 아직 그리지 않았으면 null */
  url: string | null;
}

async function signedUrl(path: string): Promise<string | null> {
  const { data } = await getAdminSupabase().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return data?.signedUrl ?? null;
}

/** 화면에 보여 줄 초상 두 장. 유형과 설명은 사주에서 바로 정해지고, 그림 주소는 저장된 것이 있을 때만 붙는다 */
export async function loadPortraitViews(
  supabase: SupabaseClient, reportId: string, chart: SajuChart, preferred: PreferredGender,
): Promise<Record<PortraitKind, PortraitView>> {
  const specs = pickPortraits(chart, preferred);
  // 본인 권한으로 읽는다 (결제 전이면 접근 규칙에 막혀 빈 결과가 온다)
  const { data } = await supabase
    .from('report_portraits')
    .select('kind, status, storage_path')
    .eq('report_id', reportId)
    .eq('status', 'ready');
  const paths = new Map((data ?? []).map((row) => [row.kind as PortraitKind, row.storage_path as string | null]));

  const views = {} as Record<PortraitKind, PortraitView>;
  for (const kind of PORTRAIT_KINDS) {
    const d = describePortrait(specs[kind]);
    const path = paths.get(kind);
    let url: string | null = null;
    if (path) {
      try {
        url = await signedUrl(path);
      } catch {
        url = null;
      }
    }
    views[kind] = { kind, title: d.title, nature: d.nature, url };
  }
  return views;
}

export type PortraitOutcome =
  | { ok: true; url: string }
  | { ok: false; reason: 'in-progress' | 'failed' };

/**
 * 초상 한 장을 만든다. 이미 있으면 그것을 돌려준다.
 * 같은 그림을 두 번 그리지 않도록, 그리기 전에 "그리는 중" 행을 먼저 넣는다.
 */
export async function createPortrait(
  input: { userId: string; reportId: string; chart: SajuChart; preferred: PreferredGender; kind: PortraitKind },
): Promise<PortraitOutcome> {
  const admin = getAdminSupabase();
  const { userId, reportId, kind } = input;
  const spec = pickPortraits(input.chart, input.preferred)[kind];

  const existing = await admin
    .from('report_portraits')
    .select('status, storage_path, updated_at')
    .eq('report_id', reportId)
    .eq('kind', kind)
    .maybeSingle();

  if (existing.data?.status === 'ready' && existing.data.storage_path) {
    const url = await signedUrl(existing.data.storage_path as string);
    return url ? { ok: true, url } : { ok: false, reason: 'failed' };
  }
  if (existing.data?.status === 'pending') {
    const age = Date.now() - Date.parse(existing.data.updated_at as string);
    if (age < STALE_PENDING_MS) return { ok: false, reason: 'in-progress' };
    await admin.from('report_portraits').update({ updated_at: new Date().toISOString() }).eq('report_id', reportId).eq('kind', kind);
  } else {
    const claim = await admin.from('report_portraits').insert({ report_id: reportId, kind, status: 'pending', spec });
    // 그사이 다른 요청이 먼저 넣었으면 그쪽에 맡긴다
    if (claim.error) return { ok: false, reason: claim.error.code === '23505' ? 'in-progress' : 'failed' };
  }

  try {
    const provider = getImageProvider();
    const image = await provider.generate({
      prompt: buildPortraitPrompt(spec),
      // 계정 ID 그대로가 아니라 알아볼 수 없게 바꾼 값을 보낸다
      safetyId: createHash('sha256').update(userId).digest('hex').slice(0, 32),
    });
    const extension = image.mimeType === 'image/png' ? 'png' : image.mimeType === 'image/webp' ? 'webp' : 'jpg';
    const path = `${userId}/${kind}.${extension}`;
    const upload = await admin.storage.from(BUCKET).upload(path, image.bytes, { contentType: image.mimeType, upsert: true });
    if (upload.error) throw new Error(`저장 실패: ${upload.error.message}`);

    await admin
      .from('report_portraits')
      .update({ status: 'ready', storage_path: path, model: image.model, updated_at: new Date().toISOString() })
      .eq('report_id', reportId)
      .eq('kind', kind);
    console.log(`[portrait] ${kind} 생성: ${Math.round(image.durationMs / 100) / 10}초, $${image.costUsd?.toFixed(4) ?? '?'}`);

    const url = await signedUrl(path);
    return url ? { ok: true, url } : { ok: false, reason: 'failed' };
  } catch (error) {
    // 실패하면 "그리는 중" 표시를 지워서 다시 시도할 수 있게 한다
    await admin.from('report_portraits').delete().eq('report_id', reportId).eq('kind', kind).eq('status', 'pending');
    throw error;
  }
}
