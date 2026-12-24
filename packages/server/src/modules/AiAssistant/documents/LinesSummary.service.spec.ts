import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MockLanguageModelV3 } from 'ai/test';
import { LinesSummaryService } from './LinesSummary.service';

const setup = (text: string, enabled = true) => {
  const model = new MockLanguageModelV3({
    doGenerate: async () =>
      ({
        content: [{ type: 'text', text }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: {}, outputTokens: {} },
        warnings: [],
      }) as any,
  });
  const config = { 'ai.enabled': enabled, 'ai.requestTimeoutMs': 1000 };
  const service = new LinesSummaryService(
    { get: (key: string) => config[key] } as any,
    model,
  );
  return { service, model };
};

describe('LinesSummaryService', () => {
  it('returns the phrase without its quotes and period', async () => {
    const { service, model } = setup('"Paper towels\n and tissues."');

    await expect(service.summarize(['Towels', 'Tissues'])).resolves.toBe(
      'Paper towels and tissues',
    );
    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).toContain(
      '- Towels\\n- Tissues',
    );
  });

  it('fails if it is disabled or the model returns nothing', async () => {
    await expect(setup('A', false).service.summarize(['B'])).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(setup(' ').service.summarize(['B'])).rejects.toThrow(
      BadGatewayException,
    );
  });
});
