import { ConfigService } from '@nestjs/config';
import { getPlatformTransportOptions } from './transportOptions';

const getOptions = (mail: Record<string, unknown>) =>
  getPlatformTransportOptions(new ConfigService({ mail }));

describe('getPlatformTransportOptions', () => {
  it('uses Resend when only its key is configured', () => {
    expect(getOptions({ host: '', resendApiKey: 'test-key' })).toEqual({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: { user: 'resend', pass: 'test-key' },
    });
  });

  it('prefers the configured SMTP host', () => {
    expect(
      getOptions({
        host: 'smtp.acme.com',
        port: 587,
        secure: false,
        username: 'user',
        password: 'pass',
        resendApiKey: 'test-key',
      }),
    ).toEqual({
      host: 'smtp.acme.com',
      port: 587,
      secure: false,
      auth: { user: 'user', pass: 'pass' },
    });
  });

  it('does not authenticate without a username', () => {
    expect(
      getOptions({ host: 'localhost', port: 1025, secure: false }),
    ).toEqual({ host: 'localhost', port: 1025, secure: false });
  });
});
