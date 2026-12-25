import type { ConfigService } from '@nestjs/config';

/** Resend accepts mail over SMTP with the API key as the password. */
export const getResendTransportOptions = (apiKey: string) => ({
  host: 'smtp.resend.com',
  port: 465,
  secure: true,
  auth: { user: 'resend', pass: apiKey },
});

/**
 * Options of the platform mail. An explicit SMTP host wins, otherwise Resend is
 * used if it has a key.
 */
export const getPlatformTransportOptions = (config: ConfigService) => {
  const host = config.get<string>('mail.host');
  const apiKey = config.get<string>('mail.resendApiKey');
  if (!host && apiKey) return getResendTransportOptions(apiKey);

  const username = config.get<string>('mail.username');
  const password = config.get<string>('mail.password');

  return {
    host,
    port: config.get<number>('mail.port'),
    secure: config.get<boolean>('mail.secure'), // true for 465, false for other ports
    // Only pass `auth` when credentials are configured, so no-auth SMTP
    // relays (e.g. internal Postfix/SES) are not forced to authenticate.
    ...(username ? { auth: { user: username, pass: password } } : {}),
  };
};
