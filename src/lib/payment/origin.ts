/**
 * PayApp에 알려 줄 우리 사이트 주소. 결제 통보를 받을 주소와 사용자가 돌아올 주소를 만든다.
 *
 * 통보는 PayApp 서버가 밖에서 부르는 것이라, 누구나 접속할 수 있는 대표 주소여야 한다.
 * 그래서 사용자가 지금 접속한 주소를 그대로 쓰지 않는다: 배포마다 따로 생기는 주소(…-xxxx-팀이름.vercel.app)는
 * Vercel 로그인이 걸려 있어서 PayApp의 통보가 막힌다 (2026-12-02에 결제완료 통보가 오지 않은 원인으로 본 것).
 *
 * 순서: APP_ORIGIN(직접 정한 주소) → Vercel이 알려 주는 프로젝트의 대표 주소 → 요청이 들어온 주소.
 */
export function siteOrigin(request: Request, env: Record<string, string | undefined> = process.env): string | null {
  const configured = env.APP_ORIGIN?.trim().replace(/\/+$/, '');
  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  try {
    const url = new URL(configured || (production ? `https://${production}` : request.url));
    if (url.protocol !== 'https:') return null;
    if (url.hostname === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
