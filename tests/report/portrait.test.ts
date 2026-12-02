import { describe, expect, it } from 'vitest';
import { LUCKY, pickLucky } from '@/lib/lucky';
import {
  buildPortraitPrompt, describePortrait, ELEMENT_PERSONA, genderByYinYang, matchElements, pickPortraits,
} from '@/lib/portrait/spec';
import { calculateSaju, ELEMENTS } from '@/lib/saju';
import { seededRandom } from '../saju/oracle';

const sample = calculateSaju({ year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' });

function randomChart(rnd: () => number) {
  return calculateSaju({
    year: 1970 + Math.floor(rnd() * 40), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28),
    hour: rnd() < 0.2 ? null : Math.floor(rnd() * 24), minute: 0, calendar: 'solar', gender: rnd() < 0.5 ? 'male' : 'female',
  });
}

describe('인연의 초상: 누구를 그릴지', () => {
  it('연인은 이로운 오행 가운데 가장 부족한 것, 벗은 그다음 것이다', () => {
    // 병화 신약: 이로운 오행은 목(1글자)과 화(2글자)
    expect(sample.strength.favorableElements.sort()).toEqual(['fire', 'wood']);
    expect(matchElements(sample)).toEqual(['wood', 'fire']);
    const p = pickPortraits(sample, 'male');
    expect(p.lover.element).toBe('wood');
    expect(p.friend.element).toBe('fire');
  });

  it('연인의 성별은 고른 "끌리는 쪽"을 따른다', () => {
    expect(pickPortraits(sample, 'male').lover.gender).toBe('male');
    expect(pickPortraits(sample, 'female').lover.gender).toBe('female');
  });

  it('벗의 성별과, "상관없음"일 때 연인의 성별은 사주의 음양으로 정한다', () => {
    // 丁丑 己酉 丙寅 壬辰: 양은 丙·寅·壬·辰 넷, 음은 丁·丑·己·酉 넷 → 같으면 일간(丙, 양)의 반대인 여성
    expect(genderByYinYang(sample)).toBe('female');
    expect(pickPortraits(sample, 'male').friend.gender).toBe('female');
    expect(pickPortraits(sample, 'any').lover.gender).toBe('female');
  });

  it('같은 사주는 언제나 같은 그림 지시가 나온다', () => {
    const again = calculateSaju({ year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' });
    expect(pickPortraits(again, 'male')).toEqual(pickPortraits(sample, 'male'));
    expect(buildPortraitPrompt(pickPortraits(again, 'male').lover)).toBe(buildPortraitPrompt(pickPortraits(sample, 'male').lover));
  });

  it('무작위 500건: 두 사람의 오행이 다르고, 고른 값은 모두 정해진 목록 안에 있다', () => {
    const rnd = seededRandom(77);
    const prompts = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const chart = randomChart(rnd);
      const preferred = (['male', 'female', 'any'] as const)[i % 3]!;
      const p = pickPortraits(chart, preferred);
      expect(chart.strength.favorableElements).toContain(p.lover.element);
      expect(chart.strength.favorableElements).toContain(p.friend.element);
      expect(p.lover.element).not.toBe(p.friend.element);
      if (preferred !== 'any') expect(p.lover.gender).toBe(preferred);
      for (const spec of [p.lover, p.friend]) {
        expect(ELEMENT_PERSONA[spec.element].outfits).toContain(spec.outfit);
        expect(ELEMENT_PERSONA[spec.element].settings).toContain(spec.setting);
        prompts.add(buildPortraitPrompt(spec));
      }
    }
    // 사람마다 다른 그림이 나오도록 지시가 충분히 다양하다
    expect(prompts.size).toBeGreaterThan(150);
  });

  it('그림 지시에는 안전 문구가 들어가고, 성별에 맞는 낱말을 쓴다', () => {
    const p = pickPortraits(sample, 'male');
    const lover = buildPortraitPrompt(p.lover);
    expect(lover).toContain('fictional Korean man');
    expect(buildPortraitPrompt(p.friend)).toContain('fictional Korean woman');
    for (const phrase of ['clearly an adult', 'fully clothed', 'does not resemble any real individual or celebrity', 'No text']) {
      expect(lover).toContain(phrase);
    }
  });

  it('사용자가 쓴 글은 그림 지시에 들어갈 길이 없다 (사주에서 뽑은 값만 받는다)', () => {
    // pickPortraits와 buildPortraitPrompt는 별명·질문을 인자로 받지 않는다
    expect(pickPortraits.length).toBe(2);
    expect(buildPortraitPrompt.length).toBe(1);
    const prompt = buildPortraitPrompt(pickPortraits(sample, 'male').lover);
    expect(prompt).not.toMatch(/[가-힣]/);
  });

  it('화면과 글에 쓰는 설명', () => {
    const d = describePortrait(pickPortraits(sample, 'male').lover);
    expect(d).toEqual({ title: '붉은 실 끝의 사람', nature: '나무를 닮은 사람', trait: '곧고 산뜻하며 꾸준히 자라는 사람', element: '목', gender: '남자' });
  });
});

describe('행운의 색과 물건', () => {
  it('가장 채워 주면 좋은 오행의 색 두 가지와 물건 두 가지를 고른다', () => {
    const lucky = pickLucky(sample);
    expect(lucky.element).toBe('wood');
    expect(lucky.colors.map((c) => c.name)).toEqual(['쪽빛', '연두']);
    expect(lucky.items.map((i) => i.name)).toEqual(['난초 화분', '얼레빗']);
  });

  it('다섯 오행 모두 색과 물건이 두 가지씩 있고, 그림 파일 이름이 겹치지 않는다', () => {
    const keys = new Set<string>();
    for (const element of ELEMENTS) {
      expect(LUCKY[element].colors).toHaveLength(2);
      expect(LUCKY[element].items).toHaveLength(2);
      for (const c of LUCKY[element].colors) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
      for (const item of LUCKY[element].items) keys.add(item.key);
    }
    expect(keys.size).toBe(10);
  });
  it('남자든 여자든 20대 중반~30대 초반의 젊은 얼굴로 그리라고 적는다', () => {
    for (const preferred of ['male', 'female'] as const) {
      const p = pickPortraits(sample, preferred);
      for (const spec of [p.lover, p.friend]) {
        const prompt = buildPortraitPrompt(spec);
        expect(prompt).toMatch(/in their (mid-twenties|late twenties|early thirties)/);
        expect(prompt).toContain('between 25 and 32 years old');
        expect(prompt).toContain('no wrinkles');
        // 성인이라는 안전 문구는 그대로 있다
        expect(prompt).toContain('clearly an adult');
      }
    }
  });
});
