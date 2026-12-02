/**
 * 공유 카드에 올릴 글자를 정해진 칸 안에 맞춘다.
 *
 * 그림을 합성하는 쪽(서버)에는 글자 폭을 재는 수단이 없어서, 글자 종류별 폭을 넉넉하게 어림해
 * 줄을 직접 나누고 글자 크기를 고른다. 어림이 실제보다 크므로 칸 밖으로 넘치지 않는다.
 * 가장 작은 크기로도 다 들어가지 않으면 끝을 줄임표로 자른다.
 */

/** 글자 하나의 폭 (글자 크기 = 1). 실제 글꼴보다 조금 넓게 잡은 값 */
export function charWidthEm(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (ch === ' ') return 0.32;
  if (code < 0x80) {
    if (/[.,:;'"!|il]/.test(ch)) return 0.36;
    if (/[A-Z@%&MWmw]/.test(ch)) return 0.9;
    return 0.64;
  }
  // 한글, 한자, 전각 문장부호, 그 밖의 글자는 모두 한 칸으로 본다
  return 1.02;
}

export const textWidthEm = (text: string): number => Array.from(text).reduce((sum, ch) => sum + charWidthEm(ch), 0);

/** 낱말 단위로 줄을 나눈다. 낱말 하나가 한 줄보다 길면 글자 단위로 자른다 */
export function breakLines(text: string, maxEm: number): string[] {
  const lines: string[] = [];
  let line = '';
  const push = () => {
    if (line) lines.push(line);
    line = '';
  };
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (textWidthEm(candidate) <= maxEm) {
      line = candidate;
      continue;
    }
    push();
    if (textWidthEm(word) <= maxEm) {
      line = word;
      continue;
    }
    for (const ch of Array.from(word)) {
      if (textWidthEm(line + ch) > maxEm) push();
      line += ch;
    }
  }
  push();
  return lines;
}

export interface FitOptions {
  /** 칸의 폭과 높이 (px) */
  maxWidth: number;
  maxHeight: number;
  maxLines: number;
  /** 시도할 글자 크기. 큰 것부터 */
  sizes: number[];
  /** 줄 높이 (글자 크기의 배수) */
  lineHeight?: number;
}

export interface FittedText {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  /** 글을 자르지 않고 다 넣었는지 */
  complete: boolean;
}

export function fitText(text: string, options: FitOptions): FittedText {
  const lineHeight = options.lineHeight ?? 1.35;
  const linesThatFit = (size: number) => Math.min(options.maxLines, Math.floor(options.maxHeight / (size * lineHeight)));

  for (const fontSize of options.sizes) {
    const lines = breakLines(text, options.maxWidth / fontSize);
    if (lines.length <= linesThatFit(fontSize)) return { fontSize, lineHeight, lines, complete: true };
  }

  // 가장 작은 크기로도 넘치면 들어가는 줄까지만 두고 끝을 줄임표로 바꾼다
  const fontSize = options.sizes[options.sizes.length - 1]!;
  const maxEm = options.maxWidth / fontSize;
  const kept = breakLines(text, maxEm).slice(0, Math.max(1, linesThatFit(fontSize)));
  let last = Array.from(kept[kept.length - 1] ?? '');
  while (last.length > 0 && textWidthEm(`${last.join('')}…`) > maxEm) last = last.slice(0, -1);
  kept[kept.length - 1] = `${last.join('').trimEnd()}…`;
  return { fontSize, lineHeight, lines: kept, complete: false };
}
