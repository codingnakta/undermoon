/**
 * 인연의 초상: 누구를 그릴지 사주에서 정한다.
 *
 * 리포트 4장(사랑)의 "붉은 실 끝의 사람"과 5장(사람)의 "곁에 둘 벗" 두 장이다.
 * 유형, 성별, 머리 모양, 옷, 배경은 모두 코드가 사주에서 뽑는다. 같은 사주는 항상 같은 지시가 나오고,
 * 사용자가 쓴 글(별명, 질문)은 그림 지시에 들어가지 않는다.
 */
import { ELEMENTS, ELEMENT_KO } from '@/lib/saju/constants';
import type { Element, SajuChart } from '@/lib/saju/types';

export type PortraitKind = 'lover' | 'friend';
export type PortraitGender = 'male' | 'female';
/** 정보 입력에서 고르는 "끌리는 쪽" */
export type PreferredGender = PortraitGender | 'any';

export const PORTRAIT_KINDS: PortraitKind[] = ['lover', 'friend'];

export const PORTRAIT_TITLE: Record<PortraitKind, string> = {
  lover: '붉은 실 끝의 사람',
  friend: '곁에 둘 벗',
};

interface ElementPersona {
  /** 화면과 글에 쓰는 말 */
  nature: string;
  trait: string;
  /** 그림 지시에 쓰는 말 (영어) */
  look: string;
  outfits: string[];
  settings: string[];
}

export const ELEMENT_PERSONA: Record<Element, ElementPersona> = {
  wood: {
    nature: '나무를 닮은 사람',
    trait: '곧고 산뜻하며 꾸준히 자라는 사람',
    look: 'a fresh, upright and gentle presence with clear eyes',
    outfits: ['a light linen shirt in soft olive green', 'a sage-green knit cardigan over a white tee', 'a cream cotton shirt with rolled sleeves'],
    settings: ['a sunlit forest path with soft green bokeh', 'a plant-filled cafe beside a window', 'a quiet glass greenhouse'],
  },
  fire: {
    nature: '불을 닮은 사람',
    trait: '환하고 표현이 풍부한 사람',
    look: 'a bright, expressive face with an easy radiant smile',
    outfits: ['a coral-toned casual shirt', 'a warm terracotta sweater', 'a beige coat with a soft red scarf'],
    settings: ['a city street at golden hour with warm glowing lights', 'a rooftop at sunset', 'a cozy room lit by warm lamps'],
  },
  earth: {
    nature: '흙을 닮은 사람',
    trait: '듬직하고 편안한 사람',
    look: 'a calm, dependable, warm and grounded presence',
    outfits: ['a beige wool knit sweater', 'a camel-brown chore jacket', 'an oatmeal cardigan over a plain tee'],
    settings: ['a living room with wooden furniture in afternoon light', 'a quiet pottery studio', 'a traditional Korean hanok courtyard with earthen walls'],
  },
  metal: {
    nature: '쇠를 닮은 사람',
    trait: '단정하고 선이 분명한 사람',
    look: 'neat, composed, clear-cut features and a poised expression',
    outfits: ['a crisp white shirt', 'a light grey tailored blazer over a white tee', 'a minimalist ivory knit'],
    settings: ['a bright minimalist studio with a pale wall', 'a modern gallery space', 'a clean city terrace on an overcast day'],
  },
  water: {
    nature: '물을 닮은 사람',
    trait: '조용하고 속이 깊은 사람',
    look: 'a quiet, thoughtful gaze with calm depth',
    outfits: ['a navy wool coat', 'a black turtleneck', 'a deep indigo shirt'],
    settings: ['a window seat on a rainy evening', 'a riverside at blue hour', 'a dim bookshop with soft light'],
  },
};

const HAIR: Record<PortraitGender, string[]> = {
  male: [
    'short neat black hair with a natural side part',
    'soft medium-length dark hair with a loose fringe',
    'short textured dark brown hair',
    'slightly wavy black hair swept back',
  ],
  female: [
    'long straight black hair',
    'shoulder-length dark brown hair with soft waves',
    'a low loose ponytail with wispy fringe',
    'a short sleek bob',
  ],
};

/**
 * 나이대. 남자든 여자든 20대 중반~30대 초반으로만 그린다 (사용자 결정, 2026-12-02).
 * 전에는 "late twenties / early thirties"만 적었는데 주름이 있는 얼굴이 나온 적이 있어서,
 * 지시문에 젊은 얼굴이라는 것을 따로 못박는다 (YOUTHFUL).
 */
const AGES = ['mid-twenties', 'late twenties', 'early thirties'];
const YOUTHFUL =
  'They look youthful, between 25 and 32 years old: smooth healthy skin, no wrinkles, no age lines, no gray hair, and they do not look middle-aged.';

const MOOD: Record<PortraitKind, string> = {
  lover: 'Looking toward the camera with a soft, affectionate half-smile. Intimate, cinematic mood',
  friend: 'Laughing naturally as if mid-conversation, relaxed and candid. Friendly everyday mood',
};

export interface PortraitSpec {
  kind: PortraitKind;
  element: Element;
  gender: PortraitGender;
  age: string;
  hair: string;
  outfit: string;
  setting: string;
}

/** 사주와 그림 종류에서 정해지는 고정 난수. 같은 사주면 언제나 같은 값이다 */
function seededPicker(chart: Pick<SajuChart, 'pillars'>, kind: PortraitKind) {
  const p = chart.pillars;
  let state = (p.year.index60 * 216000 + p.month.index60 * 3600 + p.day.index60 * 60 + (p.hour?.index60 ?? 60)) >>> 0;
  state = (state ^ (kind === 'lover' ? 0x9e3779b9 : 0x85ebca6b)) >>> 0;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return <T>(list: T[]): T => list[Math.floor(next() * list.length)]!;
}

/**
 * 사주의 음양으로 성별을 정한다.
 * 양의 글자가 많으면 음의 기운(여성), 음의 글자가 많으면 양의 기운(남성)이 균형을 맞춘다.
 * 같으면 일간의 반대 기운으로 한다.
 */
export function genderByYinYang(chart: Pick<SajuChart, 'pillars'>): PortraitGender {
  let yang = 0;
  let yin = 0;
  for (const pillar of [chart.pillars.year, chart.pillars.month, chart.pillars.day, chart.pillars.hour]) {
    if (!pillar) continue;
    if (pillar.stem.yang) yang++; else yin++;
    // 지지는 자·인·진·오·신·술이 양
    if (pillar.branch.index % 2 === 0) yang++; else yin++;
  }
  if (yang !== yin) return yang > yin ? 'female' : 'male';
  return chart.pillars.day.stem.yang ? 'female' : 'male';
}

/**
 * 이로운 오행을 사주에 적게 들어 있는 순서로 늘어놓는다.
 * 가장 부족한 것이 연인, 그다음이 벗의 오행이다 (이로운 오행은 언제나 둘 이상이다).
 */
export function matchElements(chart: Pick<SajuChart, 'elements' | 'strength'>): [Element, Element] {
  const sorted = [...chart.strength.favorableElements].sort(
    (a, b) => chart.elements.counts[a] - chart.elements.counts[b] || ELEMENTS.indexOf(a) - ELEMENTS.indexOf(b),
  );
  return [sorted[0]!, sorted[1] ?? sorted[0]!];
}

type ChartForPortrait = Pick<SajuChart, 'pillars' | 'elements' | 'strength'>;

export function pickPortraits(chart: ChartForPortrait, preferred: PreferredGender): Record<PortraitKind, PortraitSpec> {
  const [loverElement, friendElement] = matchElements(chart);
  const byYinYang = genderByYinYang(chart);

  const build = (kind: PortraitKind, element: Element, gender: PortraitGender): PortraitSpec => {
    const pick = seededPicker(chart, kind);
    const persona = ELEMENT_PERSONA[element];
    return {
      kind, element, gender,
      age: pick(AGES),
      hair: pick(HAIR[gender]),
      outfit: pick(persona.outfits),
      setting: pick(persona.settings),
    };
  };

  return {
    // 연인: 고른 "끌리는 쪽". 상관없음이면 사주의 음양으로 정한다
    lover: build('lover', loverElement, preferred === 'any' ? byYinYang : preferred),
    // 벗: 성별을 가리지 않고 사주의 음양으로 정한다
    friend: build('friend', friendElement, byYinYang),
  };
}

/** 그림 서비스에 보내는 지시. 고정된 틀에 위에서 고른 값만 끼워 넣는다 */
export function buildPortraitPrompt(spec: PortraitSpec): string {
  const persona = ELEMENT_PERSONA[spec.element];
  const person = spec.gender === 'male' ? 'man' : 'woman';
  return [
    `Photorealistic portrait photograph of a fictional Korean ${person} in their ${spec.age}, with ${persona.look}.`,
    `Hair: ${spec.hair}. Wearing ${spec.outfit}.`,
    `Setting: ${spec.setting}.`,
    `${MOOD[spec.kind]}.`,
    YOUTHFUL,
    'Upper body, three-quarter view, fresh natural skin, soft natural light, shallow depth of field, 85mm lens.',
    'The person is clearly an adult, fully clothed in everyday modern clothing.',
    'This is an invented person who does not resemble any real individual or celebrity.',
    'No text, no watermark, no logo, no border.',
  ].join(' ');
}

/** 화면과 글에 쓰는 설명 */
export function describePortrait(spec: PortraitSpec) {
  const persona = ELEMENT_PERSONA[spec.element];
  return {
    title: PORTRAIT_TITLE[spec.kind],
    nature: persona.nature,
    trait: persona.trait,
    element: ELEMENT_KO[spec.element],
    gender: spec.gender === 'male' ? '남자' : '여자',
  };
}
