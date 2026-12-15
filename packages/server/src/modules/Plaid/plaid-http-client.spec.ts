import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { Logger } from '@nestjs/common';
import { Configuration, PlaidApi } from 'plaid';
import { createPlaidHttpClient } from './plaid-http-client';

describe('createPlaidHttpClient', () => {
  let server: Server;

  beforeEach(async () => {
    server = createServer((_req, res) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error_type: 'INVALID_INPUT',
          error_code: 'INVALID_API_KEYS',
          error_message: 'invalid client_id or secret provided',
          request_id: 'req-1',
        }),
      );
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await new Promise((done) => server.close(done));
  });

  it('logs the Plaid error without credentials and rethrows it', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { port } = server.address() as AddressInfo;
    const client = new PlaidApi(
      new Configuration({
        basePath: `http://127.0.0.1:${port}`,
        baseOptions: { headers: { 'PLAID-SECRET': 'top-secret' } },
      }),
      undefined,
      createPlaidHttpClient() as any,
    );

    await expect(
      client.accountsGet({ access_token: 'access-token' }),
    ).rejects.toMatchObject({ response: { status: 400 } });

    const message = log.mock.calls[0][0];
    expect(message).toContain('/accounts/get failed');
    expect(message).toContain('INVALID_INPUT/INVALID_API_KEYS');
    expect(message).not.toContain('top-secret');
    expect(message).not.toContain('access-token');
  });
});
