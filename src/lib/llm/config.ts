/**
 * 어떤 모델을 쓸지에 대한 설정. 환경 변수만 바꿔 교체할 수 있다.
 *
 * - LLM_PROVIDER: 지금은 'anthropic'만 있다
 * - LLM_MODEL: 모델 ID
 * - LLM_EFFORT: 생각의 깊이 (low | medium | high). 높을수록 느리고 비싸다
 * - ANTHROPIC_API_KEY: 서버에서만 읽는다
 */
export type LlmEffort = 'low' | 'medium' | 'high';

export const LLM_CONFIG = {
  provider: process.env.LLM_PROVIDER ?? 'anthropic',
  model: process.env.LLM_MODEL ?? 'claude-opus-5-5',
  effort: (process.env.LLM_EFFORT ?? 'medium') as LlmEffort,
  maxTokens: 16000,
} as const;

/** 100만 토큰당 달러. 원가 계산용 (2026-11 기준) */
export const MODEL_PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

/** 캐시에 쓰는 토큰은 입력 단가의 1.25배 */
export const CACHE_WRITE_MULTIPLIER = 1.25;
