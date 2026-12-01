import type { BranchInfo, Element, StemInfo, TenGod } from './types';

export const ENGINE_VERSION = '1.0.0';

export const ELEMENTS: Element[] = ['wood', 'fire', 'earth', 'metal', 'water'];
export const ELEMENT_KO: Record<Element, string> = {
  wood: '목', fire: '화', earth: '토', metal: '금', water: '수',
};
/** 에셋 파일명에 쓰는 오행 로마자 */
export const ELEMENT_KEY: Record<Element, string> = {
  wood: 'mok', fire: 'hwa', earth: 'to', metal: 'geum', water: 'su',
};

export const STEMS: StemInfo[] = [
  { index: 0, hanja: '甲', ko: '갑', element: 'wood', yang: true },
  { index: 1, hanja: '乙', ko: '을', element: 'wood', yang: false },
  { index: 2, hanja: '丙', ko: '병', element: 'fire', yang: true },
  { index: 3, hanja: '丁', ko: '정', element: 'fire', yang: false },
  { index: 4, hanja: '戊', ko: '무', element: 'earth', yang: true },
  { index: 5, hanja: '己', ko: '기', element: 'earth', yang: false },
  { index: 6, hanja: '庚', ko: '경', element: 'metal', yang: true },
  { index: 7, hanja: '辛', ko: '신', element: 'metal', yang: false },
  { index: 8, hanja: '壬', ko: '임', element: 'water', yang: true },
  { index: 9, hanja: '癸', ko: '계', element: 'water', yang: false },
];

/** 일간 키. public/assets/ilgan/<key>.png 과 일치 */
export const DAY_MASTER_KEYS = [
  'gap-mok', 'eul-mok', 'byeong-hwa', 'jeong-hwa', 'mu-to',
  'gi-to', 'gyeong-geum', 'sin-geum', 'im-su', 'gye-su',
];

export const BRANCHES: BranchInfo[] = [
  { index: 0, hanja: '子', ko: '자', element: 'water', animal: '쥐' },
  { index: 1, hanja: '丑', ko: '축', element: 'earth', animal: '소' },
  { index: 2, hanja: '寅', ko: '인', element: 'wood', animal: '호랑이' },
  { index: 3, hanja: '卯', ko: '묘', element: 'wood', animal: '토끼' },
  { index: 4, hanja: '辰', ko: '진', element: 'earth', animal: '용' },
  { index: 5, hanja: '巳', ko: '사', element: 'fire', animal: '뱀' },
  { index: 6, hanja: '午', ko: '오', element: 'fire', animal: '말' },
  { index: 7, hanja: '未', ko: '미', element: 'earth', animal: '양' },
  { index: 8, hanja: '申', ko: '신', element: 'metal', animal: '원숭이' },
  { index: 9, hanja: '酉', ko: '유', element: 'metal', animal: '닭' },
  { index: 10, hanja: '戌', ko: '술', element: 'earth', animal: '개' },
  { index: 11, hanja: '亥', ko: '해', element: 'water', animal: '돼지' },
];

/** 지지의 본기(정기)에 해당하는 천간 순번. 지지의 십성은 본기로 따진다 */
export const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

export const TEN_GODS: TenGod[] = [
  '비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인',
];

export const TEN_GOD_GROUP: Record<TenGod, '비겁' | '식상' | '재성' | '관성' | '인성'> = {
  비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성',
  정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성',
};

export const elementIndex = (e: Element): number => ELEMENTS.indexOf(e);
/** a가 b를 생한다 (목→화→토→금→수→목) */
export const generates = (a: Element, b: Element): boolean =>
  (elementIndex(a) + 1) % 5 === elementIndex(b);
/** a가 b를 극한다 (목→토→수→화→금→목) */
export const controls = (a: Element, b: Element): boolean =>
  (elementIndex(a) + 2) % 5 === elementIndex(b);

export const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** 천간·지지 순번으로 60갑자 순번을 구한다 */
export const index60Of = (stem: number, branch: number): number => mod(6 * stem - 5 * branch, 60);

export function tenGodOf(dayStem: number, otherStem: number): TenGod {
  const d = STEMS[dayStem]!;
  const o = STEMS[otherStem]!;
  const diff = mod(elementIndex(o.element) - elementIndex(d.element), 5);
  const same = d.yang === o.yang;
  const table: [TenGod, TenGod][] = [
    ['비견', '겁재'],
    ['식신', '상관'],
    ['편재', '정재'],
    ['편관', '정관'],
    ['편인', '정인'],
  ];
  return table[diff]![same ? 0 : 1];
}
