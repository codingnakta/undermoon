/**
 * 공유 카드를 견본 값으로 그려 보는 개발용 주소. ENABLE_DEV_PAGES=1일 때만 열린다.
 *
 *   /dev/share?kind=solo            개인용
 *   /dev/share?kind=pair            궁합용
 *   &case=long                      가장 긴 별명과 한 줄 평 (칸 밖으로 넘치지 않는지 확인)
 *   &dm=im-su&dm2=gye-su            일간 바꾸기
 */
import { dayMasterLabelOf } from '@/lib/data/friends';
import { renderPairCard, renderSoloCard } from '@/lib/share/card';
import { cardHost } from '@/lib/share/host';

export async function GET(request: Request) {
  if (process.env.ENABLE_DEV_PAGES !== '1') return new Response('Not found', { status: 404 });
  const params = new URL(request.url).searchParams;
  const long = params.get('case') === 'long';
  const dm = params.get('dm') ?? 'byeong-hwa';
  const dm2 = params.get('dm2') ?? 'gyeong-geum';
  const host = cardHost(request);

  if (params.get('kind') === 'pair') {
    return renderPairCard({
      first: { nickname: long ? '별명이열글자인사람' : '서하', dayMasterKey: dm2, dayMasterLabel: dayMasterLabelOf(dm2) },
      second: { nickname: long ? 'WWWWWWWWWW' : '지안', dayMasterKey: dm, dayMasterLabel: dayMasterLabelOf(dm) },
      score: long ? 99 : 68,
      strands: long ? 5 : 2,
      oneLiner: long
        ? '편할 땐 편하고 티격태격할 땐 하는, 딱 친구다운 사이야. 일간끼리 손을 맞잡은 모양이라 처음부터 편했을 거야.'
        : '결이 꽤 달라. 그래서 서로한테 배울 게 많은 사이야. 같은 쪽을 바라보는 기운이 있어.',
      host,
    });
  }
  return renderSoloCard({
    nickname: long ? '별명이열글자인사람' : '지안',
    dayMasterKey: dm,
    dayMasterLabel: dayMasterLabelOf(dm),
    oneLiner: long ? '한낮의 해. 숨기는 법을 모르고 어디서든 제일 먼저 눈에 띄는 사람이라서 그늘도 길다.' : '한낮의 해. 숨기는 법을 모르는 사람.',
    host,
  });
}
