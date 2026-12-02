/**
 * 그림 에셋 경로. 파일은 public/assets/ 아래에 있고 이름 규칙은 기획서 8번을 따른다.
 * 월하 그림은 변형하거나 합성하지 않고 준비된 컷만 쓴다.
 */
import type { Element } from '@/lib/saju/types';

export type WolhaFace = 'smirk' | 'serious' | 'surprised' | 'worried' | 'warm';
export type WolhaPose = 'greet' | 'thread' | 'letter';

export const ASSETS = {
  keyvisual: '/assets/wolha/keyvisual.png',
  /** 키비주얼을 움직이게 만든 영상 (같은 구도, 소리 없음, 짧은 반복). 파일을 넣은 뒤 KEYVISUAL_VIDEO_READY를 켠다 */
  keyvisualVideo: '/assets/wolha/keyvisual.mp4',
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

/**
 * 키비주얼 영상(public/assets/wolha/keyvisual.mp4)이 준비됐는지. 꺼져 있으면 랜딩은 그림만 보여 준다.
 * 지금 영상은 2026-12-02에 Higgsfield에서 키비주얼 그림을 처음·끝 장면으로 넣어 만든 6초 반복 영상이다 (워터마크 없음).
 */
export const KEYVISUAL_VIDEO_READY = true;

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
