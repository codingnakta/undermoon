import { createAnthropicProvider } from './anthropic';
import { LLM_CONFIG, type LlmEffort } from './config';
import { LlmError, type LlmProvider } from './types';

/** 설정에 따라 모델 호출부를 만든다. 다른 회사 모델을 붙이려면 여기에 분기를 추가한다 */
export function getLlmProvider(overrides: { model?: string; effort?: LlmEffort } = {}): LlmProvider {
  const model = overrides.model ?? LLM_CONFIG.model;
  const effort = overrides.effort ?? LLM_CONFIG.effort;
  switch (LLM_CONFIG.provider) {
    case 'anthropic':
      return createAnthropicProvider({ model, effort, maxTokens: LLM_CONFIG.maxTokens });
    default:
      throw new LlmError('not_configured', `알 수 없는 LLM_PROVIDER: ${LLM_CONFIG.provider}`);
  }
}

export { LLM_CONFIG, MODEL_PRICES } from './config';
export { addUsage, costUsd, ZERO_USAGE } from './pricing';
export { LlmError } from './types';
export type { LlmProvider, LlmUsage, StructuredRequest, StructuredResult } from './types';
