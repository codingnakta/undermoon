/**
 * 결제 전 화면의 유도 문구. 각 장이 무엇을 말해 줄지 한 줄씩 귀띔한다.
 *
 * 모델을 부르지 않는다. 코드가 계산한 값(일간, 넘치고 부족한 기운, 초상이 닮을 오행, 지금 지나는 대운,
 * 내년의 힘줄 달과 쉬어갈 달의 수)과 본인이 적은 질문만 끼워 넣는 정해진 문장이다.
 * 풀이의 결론을 미리 말하지 않고, 없는 사실을 지어내거나 조급하게 만드는 말(마감, 남은 수량)을 쓰지 않는다.
 */
import { ILGAN_EMBLEM } from '@/lib/assets';
import type { ChartDetailView, ChartView } from '@/lib/chart-view';
import { ELEMENT_PERSONA } from '@/lib/portrait/spec';
import type { Element } from '@/lib/saju/types';

const KO: Record<Element, string> = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const NATURE: Record<Element, string> = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };
const names = (list: Element[]) => list.map((e) => `${KO[e]}(${NATURE[e]})`).join('·');

/** 장 번호 → 그 장의 귀띔 한 줄 */
export type Teasers = Partial<Record<number, string>>;

export function buildTeasers(input: {
  chart: Pick<ChartView, 'dayMaster'>;
  detail: Pick<ChartDetailView, 'elements' | 'lucky' | 'daeun' | 'yearly'>;
  questions: string[];
}): Teasers {
  const { chart, detail } = input;
  const dm = chart.dayMaster;
  const emblem = ILGAN_EMBLEM[dm.key];
  const { dominant, lacking } = detail.elements;
  const teasers: Teasers = {};

  teasers[1] = `${dm.label}${emblem ? `, ${emblem}의 사람` : ''}. 남들이 보는 너와 너만 아는 너가 어디서 갈리는지 짚어 줄게.`;

  // dominant는 글자 수가 가장 많은 오행, lacking은 가장 적은 오행이다. 하나도 없는 오행은 따로 센다
  const counts = detail.elements.counts;
  const absent = (Object.keys(counts) as Element[]).filter((e) => counts[e] === 0);
  const even = dominant.length === 5 || dominant.every((e) => lacking.includes(e));
  if (even) {
    teasers[2] = '다섯 기운이 고르게 놓인 사주야. 고르게 갖춘 사람이 챙길 건 따로 있어.';
  } else if (absent.length) {
    teasers[2] = `네 안에는 ${names(dominant)}의 기운이 가장 많고, ${names(absent)}의 기운은 하나도 없어. 그게 네 하루에서 어떤 버릇으로 나오는지 알려 줄게.`;
  } else {
    teasers[2] = `네 안에는 ${names(dominant)}의 기운이 가장 많고, ${names(lacking)}의 기운이 가장 적어. 그게 네 하루에서 어떤 버릇으로 나오는지 알려 줄게.`;
  }

  // 연인의 초상은 행운의 색과 같은 오행(이로운 오행 가운데 가장 부족한 것)을 닮는다
  teasers[4] = `붉은 실 끝에 있는 사람은 ${ELEMENT_PERSONA[detail.lucky.element].nature}이야. 어떤 얼굴인지 그려서 걸어 둘게.`;

  const now = detail.daeun.cycles.find((c) => c.current);
  teasers[6] = now
    ? `지금 너는 ${now.ko} 대운을 지나는 중이야. ${now.endYear}년까지 이어지는 이 십 년이 어떤 길인지 봐 줄게.`
    : '네 십 년 단위의 큰 흐름을 처음부터 훑어 줄게.';

  const push = detail.yearly.months.filter((m) => m.level === 'push').length;
  const rest = detail.yearly.months.filter((m) => m.level === 'rest').length;
  const year = detail.yearly.year;
  if (push && rest) teasers[7] = `${year}년에는 힘줄 달이 ${push}번, 쉬어갈 달이 ${rest}번 있어. 어느 달인지 짚어 줄게.`;
  else if (push) teasers[7] = `${year}년에는 힘줄 달이 ${push}번 있어. 어느 달인지 짚어 줄게.`;
  else if (rest) teasers[7] = `${year}년에는 쉬어갈 달이 ${rest}번 있어. 어느 달인지 짚어 줄게.`;
  else teasers[7] = `${year}년은 큰 굴곡 없이 고르게 흐르는 해야. 그 안에서 챙길 달을 짚어 줄게.`;

  const question = input.questions.map((q) => q.trim()).find(Boolean);
  if (question) teasers[8] = `네가 물은 「${question}」, 사주에서 찾은 답을 돌려 말하지 않고 해 줄게.`;

  return teasers;
}
