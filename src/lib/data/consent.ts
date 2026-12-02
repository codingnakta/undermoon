/**
 * 약관과 개인정보 수집·이용에 동의한 기록. 서버만 쓴다.
 */
import 'server-only';

import { LEGAL_VERSION } from '@/config/app';
import { getAdminSupabase } from '@/lib/supabase/server';

/** 동의한 시각과 그때의 문서 버전을 남긴다. 다시 동의하면 새 시각으로 바꾼다 */
export async function recordConsent(userId: string): Promise<boolean> {
  const saved = await getAdminSupabase()
    .from('consents')
    .upsert({ user_id: userId, version: LEGAL_VERSION, agreed_at: new Date().toISOString() });
  if (saved.error) console.error(`[consent] 동의 기록을 남기지 못함: ${saved.error.message}`);
  return !saved.error;
}
