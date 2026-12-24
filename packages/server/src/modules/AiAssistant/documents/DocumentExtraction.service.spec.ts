import {
  BadGatewayException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MockLanguageModelV3 } from 'ai/test';
import { DocumentExtractionService } from './DocumentExtraction.service';

jest.mock('./pdf', () => ({
  convertPdfToParts: async () => [{ type: 'text', text: 'Page 1 of 1: Crown' }],
}));

/** A query builder that resolves to the given result whatever is chained. */
const queryOf = (result: unknown) => {
  const builder: any = new Proxy(
    {},
    {
      get: (_target, name) =>
        name === 'then'
          ? (resolve: (value: unknown) => void) => resolve(result)
          : () => builder,
    },
  );
  return () => ({ query: () => builder }) as any;
};

const OUTPUT = {
  contactName: 'Acme Dental',
  contactEmail: null,
  documentNumber: ' INV-7 ',
  referenceNumber: 'INV-7',
  issueDate: '2026-12-01',
  dueDate: null,
  paymentTermsDays: 30,
  currencyCode: 'usd',
  summary: null,
  subtotal: 50,
  total: 55,
  lines: [
    { description: 'Crown', quantity: 2, rate: 25, amount: 50, accountId: 20 },
  ],
};

const setup = ({
  text = JSON.stringify(OUTPUT),
  mimeType = 'application/pdf',
  enabled = true,
  isLocal = false,
} = {}) => {
  const model = new MockLanguageModelV3({
    doGenerate: async () =>
      ({
        content: [{ type: 'text', text }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: {}, outputTokens: {} },
        warnings: [],
      }) as any,
  });
  const config = {
    'ai.enabled': true,
    'ai.isLocal': isLocal,
    'ai.documentExtractionEnabled': enabled,
    'ai.requestTimeoutMs': 1000,
    'ai.reasoningEffort': 'low',
  };
  const service = new DocumentExtractionService(
    { get: (key: string) => config[key] } as any,
    { getTenantMetadata: async () => ({ name: 'Clinic' }) } as any,
    { getAttachment: async () => ({ body: Buffer.from('%PDF') }) } as any,
    model,
    queryOf({ key: 'key', mimeType, size: 4 }),
    queryOf([
      { id: 10, code: '5101', name: 'Lab fees' },
      { id: 20, code: '6000', name: 'Supplies' },
    ]),
    queryOf([{ id: 3, displayName: 'Acme Dental' }]),
    queryOf([]),
    queryOf([{ description: 'Bridge', costAccountId: 10 }]),
  );
  return { service, model };
};

describe('DocumentExtractionService', () => {
  it('returns the form values with the matched vendor and its account', async () => {
    const { service, model } = setup();

    await expect(service.extract('key', 'Bill')).resolves.toEqual({
      contactId: 3,
      contactName: 'Acme Dental',
      documentNumber: 'INV-7',
      referenceNumber: null,
      issueDate: '2026-12-01',
      dueDate: '2026-12-31',
      currencyCode: 'USD',
      total: 55,
      lines: [{ description: 'Crown', quantity: 2, rate: 25, accountId: 10 }],
    });
    const { prompt } = model.doGenerateCalls[0];
    expect(JSON.stringify(prompt)).toContain('application/pdf');
    expect(JSON.stringify(prompt)).toContain('10: 5101 Lab fees');
  });

  it('sends the converted PDF and the schema to a local model', async () => {
    const { service, model } = setup({ isLocal: true });
    await service.extract('key', 'Bill');

    const prompt = JSON.stringify(model.doGenerateCalls[0].prompt);
    expect(prompt).toContain('Page 1 of 1: Crown');
    expect(prompt).toContain('paymentTermsDays');
    expect(prompt).not.toContain('application/pdf');
    expect(
      model.doGenerateCalls[0].providerOptions.openai.reasoningEffort,
    ).toBe('none');
  });

  it('does not call the model if it is disabled or the file is unreadable', async () => {
    const disabled = setup({ enabled: false });
    await expect(disabled.service.extract('key', 'Bill')).rejects.toThrow(
      ServiceUnavailableException,
    );
    const word = setup({ mimeType: 'application/msword' });
    await expect(word.service.extract('key', 'Bill')).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(disabled.model.doGenerateCalls).toHaveLength(0);
    expect(word.model.doGenerateCalls).toHaveLength(0);
  });

  it('fails if the model returns an invalid output', async () => {
    const { service } = setup({ text: '{}' });
    await expect(service.extract('key', 'Bill')).rejects.toThrow(
      BadGatewayException,
    );
  });
});
