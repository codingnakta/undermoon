/**
 * PayApp에 알려 줄 우리 사이트 주소. APP_ORIGIN이 있으면 그것을, 없으면 요청이 들어온 주소를 쓴다.
 * 통보를 받으려면 밖에서 접속할 수 있는 https 주소여야 한다.
 */
export function siteOrigin(request: Request, env: Record<string, string | undefined> = process.env): string | null {
  const configured = env.APP_ORIGIN?.trim().replace(/\/+$/, '');
  try {
    const url = new URL(configured || request.url);
    if (url.protocol !== 'https:') return null;
    if (url.hostname === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
