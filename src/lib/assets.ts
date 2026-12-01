/**
 * 그림 에셋 경로. 파일은 public/assets/ 아래에 있고 이름 규칙은 기획서 8번을 따른다.
 * 월하 그림은 변형하거나 합성하지 않고 준비된 컷만 쓴다.
 */
import type { Element } from '@/lib/saju/types';

export type WolhaFace = 'smirk' | 'serious' | 'surprised' | 'worried' | 'warm';
export type WolhaPose = 'greet' | 'thread' | 'letter';

export const ASSETS = {
  keyvisual: '/assets/wolha/keyvisual.png',
  face: (tag: WolhaFace) => `/assets/wolha/face-${tag}.png`,
  pose: (name: WolhaPose) => `/assets/wolha/pose-${name}.png`,
  /** key는 사주 결과의 dayMaster.key (예: byeong-hwa) */
  ilgan: (key: string) => `/assets/ilgan/${key}.png`,
  ohaeng: (el: Element) =>
    `/assets/ohaeng/${{ wood: 'mok', fire: 'hwa', earth: 'to', metal: 'geum', water: 'su' }[el]}.png`,
  seal: '/assets/letter/seal.png',
  paper: '/assets/letter/paper.png',
  shareSolo: '/assets/frame/share-solo.png',
  sharePair: '/assets/frame/share-pair.png',
} as const;

/** 일간 문양이 무엇을 그린 것인지 (대체 텍스트와 캡션용) */
export const ILGAN_EMBLEM: Record<string, string> = {
  'gap-mok': '곧게 뻗은 소나무',
  'eul-mok': '꽃이 핀 가지',
  'byeong-hwa': '해',
  'jeong-hwa': '놋촛대의 촛불',
  'mu-to': '봉우리 세 개인 산',
  'gi-to': '새싹 돋은 밭',
  'gyeong-geum': '환도',
  'sin-geum': '옥 노리개',
  'im-su': '물결무늬',
  'gye-su': '연잎과 빗방울',
};
