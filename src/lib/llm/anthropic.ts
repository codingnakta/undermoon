/**
 * Claude API 호출부. 이 파일 밖에서는 Anthropic SDK를 직접 쓰지 않는다.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { LlmEffort } from './config';
import { LlmError, type LlmProvider, type StructuredRequest, type StructuredResult } from './types';

export interface AnthropicProviderOptions {
  model: string;
  effort: LlmEffort;
  maxTokens: number;
  apiKey?: string;
}

export function createAnthropicProvider(options: AnthropicProviderOptions): LlmProvider {
  let client: Anthropic | null = null;
  const getClient = () => {
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new LlmError('not_configured', 'ANTHROPIC_API_KEY가 설정되어 있지 않습니다.');
    client ??= new Anthropic({ apiKey });
    return client;
  };

  return {
    name: 'anthropic',
    model: options.model,

    async generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResult<T>> {
      const started = Date.now();
      try {
        const response = await getClient().beta.messages.parse({
          model: options.model,
          max_tokens: request.maxTokens ?? options.maxTokens,
          // 안전 분류기가 요청을 거절하면 서버가 정해 둔 대체 모델로 같은 요청을 한 번 더 시도한다
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          thinking: { type: 'adaptive' },
          output_config: { effort: options.effort, format: betaZodOutputFormat(request.schema) },
          // 공통 지시와 사주 자료를 앞에 두고 캐시한다. 챕터별 지시만 호출마다 달라진다
          system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: request.context, cache_control: { type: 'ephemeral' } },
                { type: 'text', text: request.instruction },
              ],
            },
          ],
        });

        if (response.stop_reason === 'refusal') {
          throw new LlmError('refused', '모델이 이 요청에 답하지 않았습니다.');
        }
        if (response.stop_reason === 'max_tokens') {
          throw new LlmError('truncated', '응답이 길이 제한에 걸려 잘렸습니다.');
        }
        if (response.parsed_output === null || response.parsed_output === undefined) {
          throw new LlmError('invalid_output', '응답이 정해진 형식과 맞지 않습니다.');
        }

        return {
          data: response.parsed_output as T,
          model: response.model,
          durationMs: Date.now() - started,
          usage: {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
            cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
            cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
          },
        };
      } catch (error) {
        if (error instanceof LlmError) throw error;
        if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
          throw new LlmError('auth', 'API 키가 올바르지 않거나 권한이 없습니다.', { cause: error });
        }
        if (error instanceof Anthropic.RateLimitError) {
          throw new LlmError('rate_limit', '요청이 많아 잠시 뒤에 다시 시도해야 합니다.', { cause: error });
        }
        if (error instanceof Anthropic.APIError) {
          throw new LlmError('unavailable', `모델 호출에 실패했습니다 (${error.status ?? '연결 오류'}).`, { cause: error });
        }
        throw error;
      }
    },
  };
}
