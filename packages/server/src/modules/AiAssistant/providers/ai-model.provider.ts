import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export const AI_MODEL = Symbol('AI_MODEL');

export type AiLanguageModel = LanguageModel;

/**
 * Creates the language model of OpenAI, or of the local OpenAI-compatible
 * server, from the AI config.
 *
 * Returns null when no API key or model is configured; the controller/status
 * endpoint treats that as "disabled".
 */
export const aiModelProvider: Provider = {
  provide: AI_MODEL,
  inject: [ConfigService],
  useFactory: (configService: ConfigService): AiLanguageModel | null => {
    const apiKey = configService.get<string>('ai.apiKey');
    const model = configService.get<string>('ai.model');
    if (!apiKey || !model) {
      return null;
    }
    const provider = createOpenAI({
      apiKey,
      baseURL: configService.get<string>('ai.baseUrl') || undefined,
    });
    // The Responses API of LM Studio ignores the JSON schema of structured
    // outputs, its Chat Completions API enforces it.
    return configService.get<boolean>('ai.isLocal')
      ? provider.chat(model)
      : provider(model);
  },
};
