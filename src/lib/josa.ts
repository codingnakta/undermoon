/**
 * 별명 뒤에 붙는 조사. 마지막 글자의 받침에 따라 고른다.
 * 한글이 아닌 글자로 끝나면(영문, 숫자) 받침이 없는 쪽으로 둔다.
 */
export type JosaPair = '이/가' | '은/는' | '을/를' | '와/과';

function hasFinalConsonant(word: string): boolean {
  const code = word.trim().charCodeAt(word.trim().length - 1);
  if (Number.isNaN(code) || code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

/** josa('지안', '이/가') → '지안이', josa('하루', '이/가') → '하루가' */
export function josa(word: string, pair: JosaPair): string {
  const [withFinal, withoutFinal] = pair === '와/과' ? ['과', '와'] : (pair.split('/') as [string, string]);
  return word + (hasFinalConsonant(word) ? withFinal : withoutFinal);
}
