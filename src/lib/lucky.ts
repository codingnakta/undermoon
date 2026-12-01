/**
 * 행운의 색과 물건. 사주에서 가장 채워 주면 좋은 오행(이로운 오행 가운데 가장 부족한 것)으로 정한다.
 * 모델이 지어내지 않도록 색과 물건의 목록을 코드로 고정한다.
 */
import { matchElements } from '@/lib/portrait/spec';
import type { Element, SajuChart } from '@/lib/saju/types';

export interface LuckyColor {
  name: string;
  hex: string;
}

export interface LuckyItem {
  /** 그림 파일 이름 (public/assets/lucky/<key>.png) */
  key: string;
  name: string;
}

export const LUCKY: Record<Element, { colors: [LuckyColor, LuckyColor]; items: [LuckyItem, LuckyItem] }> = {
  wood: {
    colors: [{ name: '쪽빛', hex: '#3E6A9A' }, { name: '연두', hex: '#8DB36A' }],
    items: [{ key: 'mok-1', name: '난초 화분' }, { key: 'mok-2', name: '얼레빗' }],
  },
  fire: {
    colors: [{ name: '다홍', hex: '#D9482B' }, { name: '꼭두서니빛', hex: '#B5342B' }],
    items: [{ key: 'hwa-1', name: '청사초롱' }, { key: 'hwa-2', name: '붉은 복주머니' }],
  },
  earth: {
    colors: [{ name: '치자빛', hex: '#E2A93B' }, { name: '황토빛', hex: '#B98A4E' }],
    items: [{ key: 'to-1', name: '달항아리' }, { key: 'to-2', name: '분청 찻잔' }],
  },
  metal: {
    colors: [{ name: '소색', hex: '#EFE8D8' }, { name: '은회색', hex: '#B9B9B4' }],
    items: [{ key: 'geum-1', name: '놋방울' }, { key: 'geum-2', name: '은비녀' }],
  },
  water: {
    colors: [{ name: '먹빛', hex: '#2F3136' }, { name: '감색', hex: '#22335A' }],
    items: [{ key: 'su-1', name: '벼루와 먹' }, { key: 'su-2', name: '표주박' }],
  },
};

/** 물건 그림(public/assets/lucky/)이 준비됐는지. 준비되기 전에는 이름만 보여 준다 */
export const LUCKY_ITEM_IMAGES_READY = false;

export interface LuckyPick {
  element: Element;
  colors: [LuckyColor, LuckyColor];
  items: [LuckyItem, LuckyItem];
}

export function pickLucky(chart: Pick<SajuChart, 'elements' | 'strength'>): LuckyPick {
  const [element] = matchElements(chart);
  return { element, ...LUCKY[element] };
}
