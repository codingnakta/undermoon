import { describe, expect, it } from 'vitest';
import { compatAccess } from '@/lib/compat/access';
import { buildCompatFacts, RELATION_FOCUS } from '@/lib/compat/facts';
import { checkCompat } from '@/lib/compat/generate';
import { RELATIONS } from '@/lib/compat/one-liner';
import { buildCompatContext, buildCompatInstruction } from '@/lib/compat/prompt';
import type { CompatContent } from '@/lib/compat/schema';
import { acceptOnLastAttempt, TONE_PROBLEM, WRITTEN_TONE_LIMIT, writtenToneShare } from '@/lib/report/guard';
import { BRANCHES, calculateFriendCompatibility, calculateSaju } from '@/lib/saju';

const chart = (year: number, month: number, day: number, hour: number | null = null) =>
  calculateSaju({ year, month, day, hour, minute: hour === null ? null : 30, calendar: 'solar', gender: 'female' });

const seoha = { nickname: '서하', chart: chart(1996, 3, 14, 9) };
const jian = { nickname: '지안', chart: chart(1997, 9, 21, 7) };

describe('궁합 풀이의 열람 조건 (7단계 완료 기준)', () => {
  const base = { isParty: true, status: 'accepted', mePaid: true, otherPaid: true };

  it('둘 다 결제하고 이어진 경우에만 전체가 열린다', () => {
    expect(compatAccess(base)).toBe('open');
  });

  it('한쪽이라도 결제하지 않았으면 열리지 않는다', () => {
    expect(compatAccess({ ...base, mePaid: false })).toBe('needs-me');
    expect(compatAccess({ ...base, otherPaid: false })).toBe('needs-other');
    expect(compatAccess({ ...base, mePaid: false, otherPaid: false })).toBe('needs-both');
  });

  it('이어지지 않았거나 당사자가 아니면 둘 다 결제했어도 열리지 않는다', () => {
    expect(compatAccess({ ...base, status: 'pending' })).toBe('not-connected');
    expect(compatAccess({ ...base, status: 'declined' })).toBe('not-connected');
    expect(compatAccess({ ...base, isParty: false })).toBe('not-connected');
  });

  it('가능한 모든 조합에서 열리는 경우는 하나뿐이다', () => {
    let opened = 0;
    for (const isParty of [true, false]) {
      for (const status of ['accepted', 'pending', 'declined']) {
        for (const mePaid of [true, false]) {
          for (const otherPaid of [true, false]) {
            if (compatAccess({ isParty, status, mePaid, otherPaid }) === 'open') opened++;
          }
        }
      }
    }
    expect(opened).toBe(1);
  });
});

describe('궁합 풀이에 쓰는 자료', () => {
  it('점수는 서비스의 궁합 계산과 같고, 관계 유형에 따라 다룰 것이 달라진다', () => {
    for (const { key } of RELATIONS) {
      const { facts, result } = buildCompatFacts(seoha, jian, key);
      expect(result.score).toBe(calculateFriendCompatibility(seoha.chart, jian.chart).score);
      expect(facts.관계별_풀이가_다룰_것).toBe(RELATION_FOCUS[key]);
    }
  });

  it('생년월일과 일간 말고 다른 글자는 자료에 들어가지 않는다', () => {
    const pairs = [[seoha, jian], [{ nickname: '도윤', chart: chart(1998, 11, 2) }, { nickname: '엄마', chart: chart(1969, 6, 27, 23) }]] as const;
    for (const [a, b] of pairs) {
      const text = JSON.stringify(buildCompatFacts(a, b, 'friend').facts);
      // 태어난 해
      for (const person of [a, b]) expect(text).not.toContain(String(person.chart.input.year));
      // 지지 글자가 "자·축"처럼 짝으로 적힌 곳이 없다
      const branches = BRANCHES.map((x) => x.ko).join('');
      expect(text).not.toMatch(new RegExp(`[${branches}]·[${branches}]`));
      // 띠(동물)도 없다
      for (const x of BRANCHES) expect(text).not.toContain(`${x.animal}띠`);
      expect(text).not.toMatch(/연주|월주|시주|성별/);
    }
  });

  it('태어난 시간을 알든 모르든 같은 자료가 나온다', () => {
    const withHour = buildCompatFacts(seoha, jian, 'lover').facts;
    const withoutHour = buildCompatFacts(
      { nickname: '서하', chart: chart(1996, 3, 14) }, { nickname: '지안', chart: chart(1997, 9, 21) }, 'lover',
    ).facts;
    expect(withoutHour).toEqual(withHour);
  });

  it('서로 채워 주는 기운의 방향이 자료와 그림에서 같다', () => {
    const { facts, gifts } = buildCompatFacts(seoha, jian, 'lover');
    expect(facts.궁합.서로_채워_주는_것).toHaveLength(gifts.length);
    gifts.forEach((gift, i) => {
      const giver = gift.from === 'first' ? '서하' : '지안';
      expect(facts.궁합.서로_채워_주는_것[i]!.startsWith(`${giver} →`)).toBe(true);
    });
  });

  it('지시문에 두 별명과 관계가 들어가고, 자료는 따로 묶여 들어간다', () => {
    const { facts } = buildCompatFacts(seoha, jian, 'family');
    const instruction = buildCompatInstruction(facts);
    expect(instruction).toContain('"서하"(첫째 사람)');
    expect(instruction).toContain('"지안"(둘째 사람)');
    expect(instruction).toContain('거리 조절법, 부딪히는 지점');
    const coworker = buildCompatInstruction(buildCompatFacts(seoha, jian, 'coworker').facts);
    expect(coworker).toContain('일하는 방식의 합, 부딪히는 지점');
    expect(coworker).toContain('일터의 장면');
    expect(instruction).not.toContain('일터의 장면');
    expect(buildCompatContext(facts)).toContain('<궁합_자료>');
    expect(buildCompatInstruction(facts, '문단이 너무 김')).toContain('문단이 너무 김');
  });
});

describe('궁합 풀이의 표현 규칙 검사', () => {
  const names = { first: '서하', second: '지안' };
  const good: CompatContent = {
    face: 'smirk',
    opening: '서하, 지안. 둘이 꽤 재밌는 조합인데?',
    meeting: { headline: '칼집 속의 칼과 한낮의 해', paragraphs: ['하나', '둘', '셋'] },
    relation: { headline: '말로 하는 사람과 행동으로 하는 사람', paragraphs: ['하나', '둘', '셋'] },
    caution: { headline: '빛은 줄이고 칼집은 열고', paragraphs: ['서하가 조심할 건 이거야.', '지안이 조심할 건 저거야.'] },
  };

  it('형식에 맞는 글은 통과한다', () => {
    expect(checkCompat(good, names)).toEqual({ ok: true, problems: [] });
  });

  it('문단 수가 다르면 걸린다', () => {
    const bad = { ...good, caution: { ...good.caution, paragraphs: ['서하가 조심할 것'] } };
    expect(checkCompat(bad, names).ok).toBe(false);
  });

  it('조심할 것이 각자의 별명을 부르지 않으면 걸린다', () => {
    const bad = { ...good, caution: { ...good.caution, paragraphs: ['한 사람은 이걸 조심해.', '지안이 조심할 건 저거야.'] } };
    expect(checkCompat(bad, names).problems.join()).toContain('첫째 사람');
  });

  it('"~다"로 끝나는 서술체로 쓰면 걸린다', () => {
    const written = [
      '서하는 놋촛대 위의 촛불이고, 지안은 곧게 뻗은 소나무다. 나무가 불을 키우는 관계라서 불빛이 또렷해진다. 그래서 첫 느낌부터 기운이 난다고 느끼기 쉽다.',
      '집안을 뜻하는 자리에서는 둘이 정면으로 부딪힌다. 다투고 나서도 결국 다시 마주 앉게 된다. 속은 같은 편이라는 걸 기억해 두면 된다.',
      '둘이 같이 해 보면 좋은 건 손으로 만드는 일이다.',
    ];
    const bad = { ...good, meeting: { ...good.meeting, paragraphs: written } };
    expect(checkCompat(bad, names).problems).toEqual([TONE_PROBLEM]);
    // 말투만 어긋난 글은 마지막 시도에서 받아들이고, 다른 문제가 섞이면 받아들이지 않는다
    expect(acceptOnLastAttempt(checkCompat(bad, names))).toBe(true);
    const worse = { ...bad, relation: { ...good.relation, paragraphs: ['하나', '둘은 결혼한다.', '셋'] } };
    expect(acceptOnLastAttempt(checkCompat(worse, names))).toBe(false);
  });

  it('말하는 어미로 쓴 글은 서술체로 보지 않는다', () => {
    const spoken = [
      '서하는 잘 벼린 칼이고 지안은 한낮의 해야. 해는 숨기는 게 없고 칼은 쉽게 뽑히지 않지. 불이 쇠를 달구는 사이라 지안 옆에 있으면 서하는 말이 많아지거든.',
      '오래 본 사이는 다 그렇단다. 내가 장담한다. 그러니 걱정은 접어 둬.',
    ];
    expect(writtenToneShare(spoken)).toBeLessThan(WRITTEN_TONE_LIMIT);
    expect(writtenToneShare([])).toBe(0);
  });

  it('관계의 끝이나 결혼을 단정하면 걸린다', () => {
    for (const sentence of ['둘은 오래 못 간다.', '결국 헤어진다.', '둘은 결혼한다.']) {
      const bad = { ...good, relation: { ...good.relation, paragraphs: ['하나', sentence, '셋'] } };
      expect(checkCompat(bad, names).ok, sentence).toBe(false);
    }
  });

  it('한자나 이모지가 섞이면 걸린다', () => {
    const bad = { ...good, meeting: { ...good.meeting, paragraphs: ['丙火와 庚金', '둘', '셋'] } };
    expect(checkCompat(bad, names).ok).toBe(false);
  });
});
