import { describe, expect, it } from 'vitest';
import { calculateSaju } from '@/lib/saju';
import { buildFacts, RARITY_PHRASE } from '@/lib/report/facts';
import { checkChapter, hasWrittenTone, TONE_PROBLEM } from '@/lib/report/guard';
import { SAMPLE_CHAPTERS } from '@/lib/report/sample';
import { buildContextBlock, buildInstruction, CHAPTER_INSTRUCTIONS, shapeFor, WOLHA_SYSTEM_PROMPT } from '@/lib/report/prompt';
import { CHAPTERS, FREE_CHAPTER_NOS } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';

const good: ChapterContent = {
  face: 'smirk',
  opening: '어디 보자, 지안.',
  headline: '한낮의 해. 숨기는 법을 모르는 사람.',
  paragraphs: ['너는 방에 들어서면 온도가 바뀌는 사람이야.', '가을 한복판에 뜬 해라서 조금 서늘하지.', '다섯 기운을 고르게 갖췄어.'],
  keywords: ['환한', '솔직한', '뜨거운', '금방 식는'],
};
/** 검사 규칙 자체를 보기 위한 분량 기준: 문단 3개, 키워드 4개 */
const shape = { paragraphs: [3, 3] as [number, number], keywords: [4, 4] as [number, number] };
const shortShape = { paragraphs: [2, 2] as [number, number], keywords: [0, 0] as [number, number] };
const withText = (text: string): ChapterContent => ({ ...good, paragraphs: [text, good.paragraphs[1]!, good.paragraphs[2]!] });

describe('표현 규칙 검사', () => {
  it('규칙을 지킨 글은 통과한다', () => {
    expect(checkChapter(good, shape)).toEqual({ ok: true, problems: [] });
  });

  it('"~다"로 끝나는 서술체로 쓴 글은 말투 문제로 걸린다', () => {
    const written: ChapterContent = {
      ...good,
      paragraphs: ['너는 놋촛대 위의 촛불이다. 작은 불빛이지만 방 하나를 밝힌다.', '가을에 태어난 불이라 조금 서늘하다.', '다섯 기운을 고르게 갖췄다.'],
    };
    expect(checkChapter(written, shape).problems).toEqual([TONE_PROBLEM]);
  });

  it('견본 글은 모두 말하는 어미로 쓰여 있다', () => {
    for (const chapter of Object.values(SAMPLE_CHAPTERS)) {
      expect(hasWrittenTone([chapter.opening, ...chapter.paragraphs]), chapter.headline).toBe(false);
    }
  });

  it.each([
    ['내년에 그 사람과 헤어진다.', '이별'],
    ['사업은 결국 망한다.', '불운'],
    ['마흔에 큰 병이 온다.', '건강'],
    ['올가을에 교통사고를 조심해.', '사고'],
    ['내년 봄에 임신하게 될 거야.', '임신'],
    ['2027년에 큰돈을 번다.', '돈'],
    ['지금 코인을 사 둬.', '투자'],
    ['일찍 죽을 수도 있어.', '죽음'],
    ['너 정말 대단해 ✨', '이모지'],
  ])('금지 표현을 잡아낸다: %s', (text, keyword) => {
    const result = checkChapter(withText(text), shape);
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toContain(keyword);
  });

  it('조언으로 쓴 문장은 막지 않는다', () => {
    for (const text of [
      '돈은 들어오는 것보다 새는 구멍을 먼저 막는 게 좋아.',
      '몸이 보내는 신호를 무시하지 말고 쉬어 가.',
      '마음이 식었다고 느껴질 때는 먼저 말을 꺼내 봐.',
      '무리해서 일을 벌이기보다 하던 것을 다듬는 게 나아.',
    ]) {
      expect(checkChapter(withText(text), shape).ok).toBe(true);
    }
  });

  it('분량 기준: 문단 수와 키워드 수', () => {
    expect(checkChapter({ ...good, paragraphs: good.paragraphs.slice(0, 2) }, shape).ok).toBe(false);
    expect(checkChapter({ ...good, keywords: ['환한'] }, shape).ok).toBe(false);
    expect(checkChapter({ ...good, keywords: [] }, shortShape).ok).toBe(false); // 문단이 3개라 기준(2개)에 안 맞음
    expect(checkChapter({ ...good, paragraphs: good.paragraphs.slice(0, 2), keywords: [] }, shortShape).ok).toBe(true);
    expect(checkChapter({ ...good, headline: '가'.repeat(41) }, shape).ok).toBe(false);
    expect(checkChapter({ ...good, opening: '  ' }, shape).ok).toBe(false);
  });

  it('마크다운 기호로 시작하는 줄을 잡아낸다', () => {
    expect(checkChapter(withText('첫 줄\n- 둘째 줄'), shape).ok).toBe(false);
    expect(checkChapter(withText('# 제목처럼'), shape).ok).toBe(false);
  });
});

describe('모델에 넘기는 자료', () => {
  const chart = calculateSaju({ year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' });
  const facts = buildFacts(chart, { nickname: '지안', questions: ['올해 이직해도 될까?'], preferredGender: 'male', today: { year: 2026, month: 12 } });

  it('계산 결과를 그대로 옮긴다', () => {
    expect(facts.일간).toEqual({ 이름: '병화', 한자: '丙', 음양: '양', 문양: '해' });
    expect(facts.기둥.일주.천간십성).toBe('일간(나)');
    expect(facts.기둥.월주.지지).toContain('유(酉)');
    expect(facts.태어난_계절).toBe('한가을');
    expect(facts.오행_글자_수).toEqual({ 목: 1, 화: 2, 토: 3, 금: 1, 수: 1 });
    expect(facts.희귀도.글에_쓸_표현).toBe(RARITY_PHRASE[chart.rarity.grade]);
    expect(facts.세운.월별_흐름).toHaveLength(12);
    expect(facts.사용자가_적은_질문).toEqual(['올해 이직해도 될까?']);
  });

  it('초상 속 두 사람과 행운의 색·물건이 자료에 들어간다 (모델이 지어내지 않도록)', () => {
    expect(facts.끌리는_쪽).toBe('남자');
    expect(facts.인연의_초상.연인.성별).toBe('남자');
    expect(['남자', '여자']).toContain(facts.인연의_초상.벗.성별);
    expect(facts.인연의_초상.연인.닮은_오행).not.toBe(facts.인연의_초상.벗.닮은_오행);
    expect(facts.행운.색).toHaveLength(2);
    expect(facts.행운.물건).toHaveLength(2);
    // 가장 채워 주면 좋은 오행으로 정한다
    expect(facts.행운.닮은_오행).toBe(facts.인연의_초상.연인.닮은_오행);
  });

  it('생년월일시 원본은 넘기지 않는다', () => {
    const text = buildContextBlock(facts);
    expect(text).not.toContain('1997');
    expect(text).not.toMatch(/9월 21일|07:40|7시 40분/);
  });

  it('시간을 모르면 시주가 "모름"으로 들어간다', () => {
    const c = calculateSaju({ year: 1997, month: 9, day: 21, hour: null, calendar: 'solar', gender: 'female' });
    const f = buildFacts(c, { nickname: '지안', questions: [], preferredGender: 'any', today: { year: 2026, month: 12 } });
    expect(f.기둥.시주).toBe('모름');
    expect(f.태어난_시간을_아는가).toBe(false);
  });

  it('같은 사주는 언제나 같은 자료가 된다 (캐시와 재현성)', () => {
    const again = buildFacts(chart, { nickname: '지안', questions: ['올해 이직해도 될까?'], preferredGender: 'male', today: { year: 2026, month: 12 } });
    expect(buildContextBlock(again)).toBe(buildContextBlock(facts));
  });
});

describe('프롬프트', () => {
  it('기획서의 표현 규칙이 시스템 프롬프트에 들어 있다', () => {
    for (const phrase of ['불운을 단정하지 않는다', '건강, 죽음, 사고, 임신', '투자를 권하지 않는다', '지어내지 않는다', '깎아내리지 않는다', '반말']) {
      expect(WOLHA_SYSTEM_PROMPT).toContain(phrase);
    }
  });

  it('열 개 챕터 모두 지시가 있고, 8장은 질문 수만큼 문단을 쓴다', () => {
    for (let no = 0; no <= 9; no++) expect(buildInstruction(no)).toContain(`[${no}장`);
    // 8장은 질문 하나에 문단 두 개
    expect(buildInstruction(8, { questionCount: 2 })).toContain('paragraphs는 정확히 4개');
    expect(shapeFor(8, 2).paragraphs).toEqual([4, 4]);
    expect(shapeFor(8, 1).paragraphs).toEqual([2, 2]);
    expect(shapeFor(8, 0).paragraphs).toEqual([2, 2]);
    expect(shapeFor(3, 2)).toEqual(CHAPTER_INSTRUCTIONS[3]!.shape);
    expect(buildInstruction(9)).toContain('장난기를 빼고');
  });

  it('고칠 점을 지시에 덧붙이고, 없는 장은 거절한다', () => {
    expect(buildInstruction(1, { retryNote: '문단 수가 3개가 아님' })).toContain('고칠 점: 문단 수가 3개가 아님');
    expect(() => buildInstruction(99)).toThrow();
  });

  it('챕터는 열 개이고 무료로 쓰는 장은 없다', () => {
    expect(CHAPTERS).toHaveLength(10);
    expect(CHAPTERS.filter((c) => c.free)).toEqual([]);
    expect(FREE_CHAPTER_NOS).toEqual([]);
    expect(CHAPTERS[7]!.title).toBe('2027년');
  });
});
