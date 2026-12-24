import { registerAs } from '@nestjs/config';

const REASONING_EFFORTS = [
  'none',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
];

const parseInteger = (value: string | undefined, fallback: number): number => {
  const parsed = parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseReasoningEffort = (value: string | undefined): string => {
  return value && REASONING_EFFORTS.includes(value) ? value : 'low';
};

const LOCAL_BASE_URL = 'http://localhost:1234/v1';

/**
 * Retrieves the provider connection. The local OpenAI-compatible server (LM
 * Studio) wins over OpenAI once `LOCAL_API_KEY` is set. The settings of the two
 * are never mixed, so the local key and data cannot end up at OpenAI.
 */
const getConnection = () => {
  const localApiKey = process.env.LOCAL_API_KEY?.trim();

  if (localApiKey) {
    return {
      isLocal: true,
      apiKey: localApiKey,
      baseUrl: process.env.LOCAL_API_BASE_URL?.trim() || LOCAL_BASE_URL,
      model: process.env.LOCAL_API_MODEL?.trim() || undefined,
    };
  }
  return {
    isLocal: false,
    apiKey: process.env.OPENAI_API_KEY?.trim() || undefined,
    baseUrl: process.env.OPENAI_BASE_URL?.trim() || undefined,
    model: process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna',
  };
};

export default registerAs('ai', () => {
  const { isLocal, apiKey, baseUrl, model } = getConnection();

  return {
    enabled:
      process.env.AI_ASSISTANT_ENABLED !== 'false' &&
      Boolean(apiKey) &&
      Boolean(model),
    documentExtractionEnabled:
      process.env.AI_DOCUMENT_EXTRACTION_ENABLED !== 'false',
    isLocal,
    apiKey,
    baseUrl,
    model,
    reasoningEffort: parseReasoningEffort(
      process.env.AI_REASONING_EFFORT?.trim().toLowerCase(),
    ),
    maxSteps: parseInteger(process.env.AI_MAX_STEPS, 6),
    maxOutputTokens: parseInteger(process.env.AI_MAX_OUTPUT_TOKENS, 1500),
    requestTimeoutMs: parseInteger(process.env.AI_REQUEST_TIMEOUT_MS, 60000),
  };
});
