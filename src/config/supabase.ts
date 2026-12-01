/**
 * Supabase 연결 설정.
 *
 * 프로젝트 주소와 공개 키는 브라우저에 노출되어도 되는 값이다 (접근 제한은 DB의 RLS가 맡는다).
 * 환경 변수가 없으면 아래 기본값을 쓴다.
 *
 * 비밀 키(SUPABASE_SECRET_KEY)는 서버에서만 읽고, 저장소에 넣지 않는다.
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://idelmbskocywdqofzsdr.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_drNuKOaSjPQsYtB0L17hQw_6ZennjPt';
