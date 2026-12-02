/**
 * 두 사람의 사주에서 궁합 풀이에 쓸 자료를 뽑는다. 모델은 여기 적힌 것만 근거로 쓴다.
 *
 * 궁합 풀이는 두 사람이 함께 읽는 글이다. 그래서 상대에게 보여도 되는 것만 넣는다.
 *   - 넣는 것: 별명, 일간, 넘치고 부족한 오행, 신강신약, 두 사주 사이의 관계의 "종류"(합·충…)와 자리, 오행 보완
 *   - 넣지 않는 것: 생년월일시, 일간 말고 다른 글자(연·월·일의 지지, 연·월의 천간), 성별
 * 모델에게 주지 않은 글자는 글에 나올 수 없다.
 */
import { ILGAN_EMBLEM } from '@/lib/assets';
import { STRENGTH_MEANING } from '@/lib/report/facts';
import {
  ELEMENT_KO, calculateFriendCompatibility, compatProfile,
  type BranchRelationType, type CompatResult, type Element, type PillarKey, type SajuChart, type StemRelationType,
} from '@/lib/saju';
import { controls, generates } from '@/lib/saju/constants';
import { relationLabel, type Relation } from './one-liner';
import type { ElementGift } from './schema';

const NATURE: Record<Element, string> = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };
const el = (e: Element) => `${ELEMENT_KO[e]}(${NATURE[e]})`;
const els = (list: Element[]) => (list.length ? list.map(el) : ['없음']);

/**
 * 관계 유형별로 3번 섹션이 다룰 것. 기획서 4번의 표에서 가족과 동료는 한 줄이었는데,
 * 사용자 결정(2026-12-02)으로 둘을 나눴다.
 */
export const RELATION_FOCUS: Record<Relation, string> = {
  lover: '애정 표현 방식, 갈등 패턴',
  friend: '케미, 같이 하면 좋은 것',
  family: '거리 조절법, 부딪히는 지점',
  coworker: '일하는 방식의 합, 부딪히는 지점',
};

/** 관계 유형별로 글에 쓸 장면. 다른 사이의 이야기로 넘어가지 않게 한다 */
export const RELATION_SCENE: Record<Relation, string> = {
  lover: '둘이 데이트하고 연락하고 다투고 화해하는 장면. 결혼이나 미래를 단정하지 않는다',
  friend: '같이 놀고 여행 가고 고민을 들어 주는 장면. 연애 감정으로 풀지 않는다',
  family: '한집에서 지내거나 명절·안부 전화·집안일로 마주치는 장면. 누가 부모이고 자식인지는 자료에 없으니 짐작하지 않는다',
  coworker: '회의, 역할 나누기, 마감, 보고와 피드백 같은 일터의 장면. 사적인 감정이나 연애로 풀지 않고, 누가 윗사람인지는 자료에 없으니 짐작하지 않는다',
};

/** 자리가 뜻하는 것 */
const POSITION: Record<Exclude<PillarKey, 'hour'>, string> = {
  year: '연지 (집안과 바탕, 첫인상)',
  month: '월지 (일하는 방식, 바깥에서의 모습)',
  day: '일지 (속마음, 가까이 지낼 때의 생활)',
};

/** 관계의 종류가 뜻하는 것 */
const BRANCH_MEANING: Record<BranchRelationType, string> = {
  육합: '서로 끌어당겨 짝을 이룬다',
  반합: '같은 방향으로 힘을 모은다',
  '같은 지지': '바탕이 닮았다',
  자형: '같은 버릇이 겹쳐 서로를 지치게 할 수 있다',
  해: '은근히 어긋난다',
  형: '서로를 긁는다',
  충: '정면으로 부딪힌다',
};
const STEM_MEANING: Record<StemRelationType, string> = {
  천간합: '서로 손을 맞잡는다',
  생: '한쪽이 다른 쪽을 키운다',
  '같은 오행': '결이 같다',
  극: '한쪽이 다른 쪽을 누른다',
  천간충: '정면으로 맞선다',
};

export interface CompatPerson {
  nickname: string;
  chart: SajuChart;
}

function personFacts(person: CompatPerson) {
  // 궁합과 같은 기준(연·월·일 세 기둥)으로 본 오행과 신강신약
  const profile = compatProfile(person.chart);
  const dm = person.chart.dayMaster;
  return {
    별명: person.nickname,
    일간: { 이름: dm.label, 오행: el(dm.element), 음양: dm.yang ? '양' : '음', 문양: ILGAN_EMBLEM[dm.key] },
    넘치는_기운: els(profile.elements.dominant),
    부족한_기운: els(profile.elements.lacking),
    신강신약: { 구분: profile.strength.label, 뜻: STRENGTH_MEANING[profile.strength.level] },
    이로운_오행: els(profile.strength.favorableElements),
    부담되는_오행: els(profile.strength.unfavorableElements),
  };
}

/** "일지 자·축 육합" → "일지 육합". 어느 글자인지는 뺀다 */
const withoutLetters = (label: string | null) => label?.replace(/^(일간|연지|월지|일지|시지) \S+·\S+ /, '$1 ') ?? null;

export function buildCompatFacts(first: CompatPerson, second: CompatPerson, relation: Relation) {
  const result = calculateFriendCompatibility(first.chart, second.chart);
  const a = first.chart.dayMaster;
  const b = second.chart.dayMaster;

  // 일간끼리: 생과 극은 누가 누구를 키우고 누르는지까지 적는다
  const dayMasters = result.dayStem.types.map((type) => {
    if (type === '생') {
      const [giver, receiver] = generates(a.element, b.element) ? [first, second] : [second, first];
      return `생: ${giver.nickname}의 기운이 ${receiver.nickname}의 기운을 키운다`;
    }
    if (type === '극') {
      const [strong, weak] = controls(a.element, b.element) ? [first, second] : [second, first];
      return `극: ${strong.nickname}의 기운이 ${weak.nickname}의 기운을 누른다`;
    }
    return `${type}: ${STEM_MEANING[type]}`;
  });

  const gifts: ElementGift[] = result.complements.map((c) => ({
    from: c.to === 'b' ? 'first' : 'second', element: c.element, reason: c.reason,
  }));
  const name = (who: 'first' | 'second') => (who === 'first' ? first.nickname : second.nickname);

  const facts = {
    관계: relationLabel(relation),
    관계별_풀이가_다룰_것: RELATION_FOCUS[relation],
    관계에_맞는_장면: RELATION_SCENE[relation],
    첫째_사람: personFacts(first),
    둘째_사람: personFacts(second),
    궁합: {
      점수: `${result.score}점 (50~99점 사이)`,
      붉은_실: `다섯 가닥 중 ${result.strands}가닥`,
      일간끼리: dayMasters.length ? dayMasters : ['뚜렷한 관계 없음'],
      자리별_관계: result.branches
        .filter((r) => r.position !== 'hour' && r.types.length > 0)
        .map((r) => ({
          자리: POSITION[r.position as Exclude<PillarKey, 'hour'>],
          관계: r.types.map((t) => `${t}: ${BRANCH_MEANING[t]}`),
          작용: r.points > 0 ? '끌어당기는 쪽' : r.points < 0 ? '부딪히는 쪽' : '중립',
        })),
      서로_채워_주는_것: gifts.map((g) => {
        const receiver = name(g.from === 'first' ? 'second' : 'first');
        return g.reason === 'fills-lacking'
          ? `${name(g.from)} → ${receiver}: ${receiver}에게 없는 ${el(g.element)} 기운을 넉넉히 가지고 있다`
          : `${name(g.from)} → ${receiver}: ${name(g.from)}의 일간 ${el(g.element)} 기운이 ${receiver}에게 이로운 기운이다`;
      }),
      가장_잘_맞는_지점: withoutLetters(result.highlights.best) ?? '뚜렷하지 않음',
      가장_조심할_지점: withoutLetters(result.highlights.caution) ?? '뚜렷하지 않음',
    },
  };
  return { facts, result, gifts };
}

export type CompatFacts = ReturnType<typeof buildCompatFacts>['facts'];
export type { CompatResult };
