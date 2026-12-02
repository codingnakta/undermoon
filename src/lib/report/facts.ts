/**
 * 계산된 사주를 모델에게 넘길 자료로 정리한다.
 * 모델은 여기 적힌 것만 근거로 글을 쓴다. 한 사용자의 모든 챕터가 같은 자료를 쓴다.
 */
import { ILGAN_EMBLEM } from '@/lib/assets';
import { pickLucky } from '@/lib/lucky';
import { describePortrait, pickPortraits, type PreferredGender } from '@/lib/portrait/spec';
import { ELEMENT_KO, currentDaeun, type Element, type Pillar, type SajuChart } from '@/lib/saju';

/** 희귀도 등급을 글에 쓸 수 있는 말로. 수치는 여기 적힌 것만 쓴다 */
export const RARITY_PHRASE: Record<SajuChart['rarity']['grade'], string> = {
  1: '백 명 중 한 명도 드문 오행 구성',
  2: '스무 명 중 한 명꼴인 오행 구성',
  3: '열 명 중 한두 명꼴인 오행 구성',
  4: '흔하지 않은 편인 오행 구성',
  5: '다섯 기운을 비교적 고르게 갖춘, 가장 흔한 축에 드는 오행 구성',
};

/** 신강/신약을 글로 옮길 때의 뜻. 내부 점수는 모델에게 주지 않는다 */
export const STRENGTH_MEANING: Record<SajuChart['strength']['level'], string> = {
  'very-weak': '일간의 힘이 많이 약하다. 주변 기운에 쉽게 휩쓸리고 지치기 쉽다',
  weak: '일간의 힘이 약한 편이다. 도와주는 기운이 있을 때 제 실력이 나온다',
  balanced: '일간의 힘이 넘치지도 모자라지도 않는다',
  strong: '일간의 힘이 센 편이다. 제 뜻대로 밀고 나가는 힘이 있다',
  'very-strong': '일간의 힘이 매우 세다. 기운을 밖으로 풀어낼 곳이 필요하다',
};

const SEASON_BY_MONTH_BRANCH: Record<string, string> = {
  인: '초봄', 묘: '한봄', 진: '늦봄',
  사: '초여름', 오: '한여름', 미: '늦여름',
  신: '초가을', 유: '한가을', 술: '늦가을',
  해: '초겨울', 자: '한겨울', 축: '늦겨울',
};

const elements = (list: Element[]) => list.map((e) => ELEMENT_KO[e]);

function pillarFact(p: Pillar, isDay = false) {
  return {
    천간: `${p.stem.ko}(${p.stem.hanja}) · ${ELEMENT_KO[p.stem.element]} · ${p.stem.yang ? '양' : '음'}`,
    천간십성: isDay ? '일간(나)' : p.stemTenGod,
    지지: `${p.branch.ko}(${p.branch.hanja}) · ${ELEMENT_KO[p.branch.element]} · ${p.branch.animal}`,
    지지십성: p.branchTenGod,
  };
}

export interface FactsContext {
  nickname: string;
  questions: string[];
  /** 끌리는 쪽 (정보 입력에서 고른 값) */
  preferredGender: PreferredGender;
  /** "지금 지나는 대운"을 정하는 기준 날짜 */
  today: { year: number; month: number };
}

export function buildFacts(chart: SajuChart, ctx: FactsContext) {
  const dm = chart.dayMaster;
  const now = currentDaeun(chart, ctx.today.year, ctx.today.month);
  const portraits = pickPortraits(chart, ctx.preferredGender);
  const lover = describePortrait(portraits.lover);
  const friend = describePortrait(portraits.friend);
  const lucky = pickLucky(chart);
  const countsKo = Object.fromEntries(
    (Object.keys(chart.elements.counts) as Element[]).map((e) => [ELEMENT_KO[e], chart.elements.counts[e]]),
  );

  return {
    별명: ctx.nickname,
    성별: chart.input.gender === 'male' ? '남자' : '여자',
    태어난_시간을_아는가: chart.time.hourKnown,
    글자_수: chart.time.hourKnown ? '여덟 글자' : '여섯 글자 (시주 없음)',
    사용자가_적은_질문: ctx.questions,
    끌리는_쪽: { male: '남자', female: '여자', any: '상관없음' }[ctx.preferredGender],
    // 화면에 초상으로 걸리는 두 사람. 오행과 성별은 코드가 사주에서 정했다
    인연의_초상: {
      연인: { 성별: lover.gender, 닮은_오행: lover.element, 결: lover.trait },
      벗: { 성별: friend.gender, 닮은_오행: friend.element, 결: friend.trait },
    },
    일간: {
      이름: dm.label,
      한자: dm.hanja,
      음양: dm.yang ? '양' : '음',
      문양: ILGAN_EMBLEM[dm.key],
    },
    기둥: {
      연주: pillarFact(chart.pillars.year),
      월주: pillarFact(chart.pillars.month),
      일주: pillarFact(chart.pillars.day, true),
      시주: chart.pillars.hour ? pillarFact(chart.pillars.hour) : '모름',
    },
    태어난_계절: SEASON_BY_MONTH_BRANCH[chart.pillars.month.branch.ko],
    오행_글자_수: countsKo,
    넘치는_기운: elements(chart.elements.dominant),
    부족한_기운: elements(chart.elements.lacking),
    신강신약: { 구분: chart.strength.label, 뜻: STRENGTH_MEANING[chart.strength.level] },
    이로운_오행: elements(chart.strength.favorableElements),
    부담되는_오행: elements(chart.strength.unfavorableElements),
    // 화면에 따로 놓이는 것. 코드가 이로운 오행에서 골랐다
    행운: {
      닮은_오행: ELEMENT_KO[lucky.element],
      색: lucky.colors.map((c) => c.name),
      물건: lucky.items.map((i) => i.name),
    },
    십성_묶음_글자_수: chart.tenGods.groups,
    사주_안의_합충: chart.natalRelations.map((r) => `${r.a}-${r.b} ${r.kind === 'stem' ? '천간' : '지지'} ${r.types.join('·')}`),
    희귀도: { 등급: `${chart.rarity.grade}등급 (1이 가장 드묾)`, 글에_쓸_표현: RARITY_PHRASE[chart.rarity.grade] },
    대운: {
      방향: chart.daeun.forward ? '순행' : '역행',
      시작_나이: `만 ${chart.daeun.startAge}세${chart.daeun.approximate ? ' (시간을 몰라 대략)' : ''}`,
      지금_지나는_대운: now ? `${now.pillar.ko} (${now.startYear}~${now.endYear}년)` : '아직 첫 대운 전',
      목록: chart.daeun.cycles.slice(0, 8).map((d) => ({
        간지: `${d.pillar.ko}(${d.pillar.hanja})`,
        십성: `${d.pillar.stemTenGod}·${d.pillar.branchTenGod}`,
        기간: `${d.startYear}~${d.endYear}년, 만 ${Math.floor(d.startAge)}세부터`,
      })),
    },
    세운: {
      연도: chart.yearly.year,
      간지: `${chart.yearly.pillar.ko}(${chart.yearly.pillar.hanja})`,
      십성: `${chart.yearly.pillar.stemTenGod}·${chart.yearly.pillar.branchTenGod}`,
      월별_흐름: chart.yearly.months.map((m) => ({
        달: m.label,
        기간: `${m.startDate}~${m.endDate}`,
        간지: m.pillar.ko,
        구분: m.level === 'push' ? '힘줄 달' : m.level === 'rest' ? '쉬어갈 달' : '평이한 달',
      })),
    },
  };
}

export type ChartFacts = ReturnType<typeof buildFacts>;
