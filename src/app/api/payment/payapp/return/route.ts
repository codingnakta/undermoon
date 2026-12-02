/**
 * 결제를 마친 사용자가 PayApp에서 돌아오는 주소(returnurl).
 *
 * 여기로 실려 오는 값은 믿지 않는다. 결제가 됐는지는 PayApp의 통보로 바뀐 우리 기록만 본다.
 * (매출전표 화면을 건너뛰게 해 두어서 POST로 돌아온다. 맛보기 화면으로 넘기기만 한다.)
 */
import { NextResponse } from 'next/server';

function back(request: Request) {
  // 303: POST로 왔어도 GET으로 넘어가게 한다
  return NextResponse.redirect(new URL('/report/preview?paid=check', request.url), 303);
}

export const GET = back;
export const POST = back;
