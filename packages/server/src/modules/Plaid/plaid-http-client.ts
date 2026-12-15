import { Logger } from '@nestjs/common';
import axios, { AxiosError, AxiosInstance } from 'axios';

const logger = new Logger('PlaidClient');

/**
 * Logs the reason Plaid rejected a request, then rethrows the error.
 * The request itself is never logged, since it carries the API keys and tokens.
 * @param {AxiosError<any>} error
 */
export const logPlaidError = (error: AxiosError<any>): Promise<never> => {
  const data = error.response?.data;

  if (data?.error_code) {
    logger.error(
      `${error.config?.url} failed: ${data.error_type}/${data.error_code}: ` +
        `${data.error_message} (request_id: ${data.request_id})`,
    );
  }
  return Promise.reject(error);
};

/**
 * Creates the HTTP client used by the Plaid SDK.
 * @returns {AxiosInstance}
 */
export const createPlaidHttpClient = (): AxiosInstance => {
  const client = axios.create();
  client.interceptors.response.use((response) => response, logPlaidError);
  return client;
};
