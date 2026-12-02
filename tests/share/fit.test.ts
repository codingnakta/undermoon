import { describe, expect, it } from 'vitest';
import { NICKNAME_MAX_LENGTH } from '@/config/app';
import { RELATIONS, compatOneLiner } from '@/lib/compat/one-liner';
import { NICKNAME_FIT, PAIR_LAYOUT, PAIR_LINE_FIT, SOLO_LINE_FIT, fitPairTitle } from '@/lib/share/card';
import { breakLines, fitText, textWidthEm, type FitOptions, type FittedText } from '@/lib/share/fit';

/** 맞춘 결과가 칸 안에 들어가는지 (어림한 폭 기준) */
function expectInside(fitted: FittedText, box: Pick<FitOptions, 'maxWidth' | 'maxHeight'>) {
  for (const line of fitted.lines) expect(textWidthEm(line) * fitted.fontSize, line).toBeLessThanOrEqual(box.maxWidth);
  expect(fitted.lines.length * fitted.fontSize * fitted.lineHeight).toBeLessThanOrEqual(box.maxHeight);
}

describe('공유 카드의 글자 맞추기 (8단계 완료 기준: 글자가 틀 밖으로 넘치지 않는다)', () => {
  it('낱말 단위로 줄을 나누고, 한 줄보다 긴 낱말은 글자 단위로 자른다', () => {
    expect(breakLines('한낮의 해. 숨기는 법을 모르는 사람.', 8)).toEqual(['한낮의 해.', '숨기는 법을', '모르는 사람.']);
    expect(breakLines('가나다라마바사아자차', 4.2)).toEqual(['가나다라', '마바사아', '자차']);
  });

  it('짧은 글은 가장 큰 크기로, 긴 글은 줄이거나 줄을 늘려 넣는다', () => {
    const short = fitText('한낮의 해.', SOLO_LINE_FIT);
    expect(short.fontSize).toBe(SOLO_LINE_FIT.sizes[0]);
    expect(short.lines).toHaveLength(1);
    const long = fitText('한낮의 해. 숨기는 법을 모르고 어디서든 제일 먼저 눈에 띄는 사람이라서 그늘도 길다.', SOLO_LINE_FIT);
    expect(long.complete).toBe(true);
    expectInside(long, SOLO_LINE_FIT);
  });

  it('개인용: 1장의 한 줄은 검사 기준(40자)까지 어떤 글이든 칸 안에 다 들어간다', () => {
    const samples = [
      '가'.repeat(40),
      '한 글 자 씩 띄 어 쓴 글 도 넘 치 지 않 는 다 가 나 다 라 마',
      'The quick brown fox jumps over the lazy',
      '놋촛대의 촛불. 작은 불빛으로 방 하나를 다 데우는 사람이야 정말로.',
    ];
    for (const text of samples) {
      const fitted = fitText(text, SOLO_LINE_FIT);
      expect(fitted.complete, text).toBe(true);
      expectInside(fitted, SOLO_LINE_FIT);
    }
  });

  it('궁합용: 모든 관계와 가닥 수, 덧붙는 문장의 조합이 칸 안에 다 들어간다', () => {
    const bests = [null, '천간합', '육합', '반합', '채워 줌', '이로움', '생', '같은 오행'];
    for (const { key } of RELATIONS) {
      for (const strands of [1, 2, 3, 4, 5] as const) {
        for (const best of bests) {
          const text = compatOneLiner({ strands, highlights: { best, caution: null } }, key);
          const fitted = fitText(text, PAIR_LINE_FIT);
          expect(fitted.complete, text).toBe(true);
          expectInside(fitted, PAIR_LINE_FIT);
        }
      }
    }
  });

  it('별명은 가장 긴 것(한글 열 글자, 폭이 넓은 영문 열 글자)도 칸 안에 들어간다', () => {
    for (const name of ['가'.repeat(NICKNAME_MAX_LENGTH), 'W'.repeat(NICKNAME_MAX_LENGTH), 'a b c d e']) {
      const solo = fitText(name, NICKNAME_FIT);
      expect(solo.complete).toBe(true);
      expectInside(solo, NICKNAME_FIT);
    }
    const pairs: Array<[string, string]> = [
      ['서하', '지안'], ['가'.repeat(10), '나'.repeat(10)], ['W'.repeat(10), 'M'.repeat(10)], ['가'.repeat(10), 'a'],
    ];
    for (const [a, b] of pairs) {
      const title = fitPairTitle(a, b);
      expect(title.complete, `${a} / ${b}`).toBe(true);
      // 제목 아래에 일간 줄(약 56px)이 더 놓인다
      expectInside(title, { maxWidth: PAIR_LAYOUT.title.width, maxHeight: PAIR_LAYOUT.title.height - 56 });
    }
  });

  it('도저히 안 들어가는 글은 줄임표로 자르고, 그래도 칸을 넘지 않는다', () => {
    const fitted = fitText('가'.repeat(400), PAIR_LINE_FIT);
    expect(fitted.complete).toBe(false);
    expect(fitted.lines.at(-1)!.endsWith('…')).toBe(true);
    expectInside(fitted, PAIR_LINE_FIT);
  });
});
