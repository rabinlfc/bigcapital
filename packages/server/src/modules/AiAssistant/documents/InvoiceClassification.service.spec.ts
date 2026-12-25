import {
  BadGatewayException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { APICallError } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';
import { InvoiceClassificationService } from './InvoiceClassification.service';

const setup = (respond: () => string, config = {}) => {
  const model = new MockLanguageModelV3({
    doGenerate: async () =>
      ({
        content: [{ type: 'text', text: respond() }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: {}, outputTokens: {} },
        warnings: [],
      }) as any,
  });
  const values = { 'ai.enabled': true, 'ai.isLocal': true, ...config };
  const service = new InvoiceClassificationService(
    { get: (key: string) => values[key] } as any,
    model,
  );
  jest.spyOn((service as any).logger, 'error').mockImplementation();
  jest.spyOn((service as any).logger, 'warn').mockImplementation();

  return { service, model };
};
const image = {
  body: new Uint8Array([1, 2, 3]),
  mimeType: 'image/png',
  name: 'scan.png',
  subject: 'Your bill',
};
const callError = (statusCode?: number) => () => {
  throw new APICallError({
    message: 'failed',
    url: '',
    requestBodyValues: {},
    statusCode,
  });
};

describe('InvoiceClassificationService', () => {
  it('tells the invoices from the other documents', async () => {
    const invoice = setup(() => '{"documentType":"invoice"}');
    const receipt = setup(() => '{"documentType":"receipt"}');

    await expect(invoice.service.isInvoice(image)).resolves.toBe(true);
    await expect(receipt.service.isInvoice(image)).resolves.toBe(false);
    expect(JSON.stringify(invoice.model.doGenerateCalls[0].prompt)).toContain(
      'Your bill',
    );
  });

  it('never sends the files to a model that is not local', async () => {
    const { service, model } = setup(() => '', { 'ai.isLocal': false });

    expect(service.isEnabled()).toBe(false);
    await expect(service.isInvoice(image)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(model.doGenerateCalls).toHaveLength(0);
  });

  it('tells a file it cannot read from a model it cannot use', async () => {
    const read = (respond: () => string, file = image) =>
      setup(respond).service.isInvoice(file);

    for (const respond of [() => 'not json', callError(400)]) {
      await expect(read(respond)).rejects.toThrow(UnprocessableEntityException);
    }
    await expect(
      read(() => '', { ...image, mimeType: 'application/pdf' }),
    ).rejects.toThrow(UnprocessableEntityException);

    for (const respond of [callError(), callError(401), callError(500)]) {
      await expect(read(respond)).rejects.toThrow(BadGatewayException);
    }
  });
});
