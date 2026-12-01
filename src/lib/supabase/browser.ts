'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config/supabase';

let client: SupabaseClient | null = null;

/** 브라우저용. 로그인 상태는 쿠키에 담긴다 */
export function getBrowserSupabase(): SupabaseClient {
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}

/**
 * 로그인 상태가 없으면 익명 계정을 만든다. 가입 없이 무료 맛보기를 보기 위한 것.
 * 나중에 구글 로그인을 하면 이 계정이 그대로 정식 계정이 된다.
 */
export async function ensureSession(): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = getBrowserSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session) return { ok: true };
  const { error } = await supabase.auth.signInAnonymously();
  if (error) return { ok: false, message: '지금은 시작할 수 없어. 잠시 뒤에 다시 와 줘.' };
  return { ok: true };
}
