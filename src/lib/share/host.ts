/**
 * 카드 아래에 적는 서비스 주소. NEXT_PUBLIC_APP_HOST가 있으면 그것을, 없으면 요청이 들어온 주소를 쓴다.
 * 요청 헤더의 값을 그대로 그림에 넣지 않도록 도메인 모양인지 확인한다.
 */
export function cardHost(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_HOST?.trim();
  const host = configured || new URL(request.url).host;
  return /^[a-z0-9.-]{1,60}(:\d{2,5})?$/i.test(host) ? host.replace(/^www\./, '') : '';
}
