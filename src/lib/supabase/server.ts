import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config/supabase';

/**
 * 요청을 보낸 사용자의 권한으로 동작하는 클라이언트. DB의 행 단위 접근 제한이 그대로 적용된다.
 * 사용자의 데이터를 읽을 때는 항상 이쪽을 쓴다.
 */
export async function getServerSupabase(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 갱신은 proxy.ts가 맡는다.
        }
      },
    },
  });
}

/** 로그인한 사용자. 토큰을 Supabase에 다시 확인받는다 (쿠키 값만 믿지 않는다) */
export async function getCurrentUser(): Promise<{ supabase: SupabaseClient; user: User | null }> {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user ?? null };
}

export class AdminNotConfiguredError extends Error {
  constructor() {
    super('SUPABASE_SECRET_KEY가 설정되어 있지 않습니다.');
    this.name = 'AdminNotConfiguredError';
  }
}

let admin: SupabaseClient | null = null;

/**
 * 접근 제한을 건너뛰는 서버 전용 클라이언트. 사용자가 직접 쓰면 안 되는 테이블
 * (사주 계산 결과, 리포트, 결제)에 쓸 때만 쓴다. 브라우저로 나가는 코드에서 부르지 않는다.
 */
export function getAdminSupabase(): SupabaseClient {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new AdminNotConfiguredError();
  admin ??= createClient(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}
