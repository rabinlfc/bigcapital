import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchGmailAddress } from './gmailApi';

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

// Asks for a new token a little before Google rejects the current one.
const EXPIRY_MARGIN_MS = 60_000;

export const GOOGLE_CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
).trim();

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}

interface GoogleOAuth {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    include_granted_scopes: boolean;
    prompt: string;
    login_hint?: string;
    callback: (response: TokenResponse) => void;
    error_callback: (error: { type: string }) => void;
  }): { requestAccessToken(): void };
  hasGrantedAllScopes(response: TokenResponse, scope: string): boolean;
}

const getGoogleOAuth = (): GoogleOAuth | undefined =>
  (window as { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google
    ?.accounts?.oauth2;

export type GmailConnectionErrorCode =
  | 'cancelled'
  | 'popup_blocked'
  | 'denied'
  | 'other_account';

export class GmailConnectionError extends Error {
  constructor(readonly code: GmailConnectionErrorCode) {
    super(code);
  }
}

export interface GmailSession {
  token: string;
  account: string;
  expiresAt: number;
}

let scriptPromise: Promise<void> | undefined;

const loadScript = (): Promise<void> => {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scriptPromise = undefined;
      reject(new Error('The Google script could not be loaded.'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
};

/** Opens the Google popup, has to be called right in a click handler. */
const requestToken = (account?: string) =>
  new Promise<{ token: string; expiresAt: number }>((resolve, reject) => {
    const oauth = getGoogleOAuth();
    if (!oauth) {
      reject(new Error('The Google script is not loaded.'));
      return;
    }
    oauth
      .initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
        include_granted_scopes: false,
        prompt: account ? '' : 'select_account',
        login_hint: account,
        callback: (response) => {
          // The user can continue without giving the access to the emails.
          if (
            !response.access_token ||
            !oauth.hasGrantedAllScopes(response, SCOPE)
          ) {
            reject(new GmailConnectionError('denied'));
            return;
          }
          resolve({
            token: response.access_token,
            expiresAt: Date.now() + Number(response.expires_in) * 1000,
          });
        },
        error_callback: ({ type }) =>
          reject(
            new GmailConnectionError(
              type === 'popup_failed_to_open' ? 'popup_blocked' : 'cancelled',
            ),
          ),
      })
      .requestAccessToken();
  });

/**
 * Connects Gmail right from the browser. The token can only read the emails,
 * lasts an hour, and is kept in the memory of this page only.
 */
export function useGmailConnection() {
  const [session, setSession] = useState<GmailSession | null>(null);
  const sessionRef = useRef<GmailSession | null>(null);
  const [scriptStatus, setScriptStatus] = useState<
    'loading' | 'ready' | 'failed'
  >('loading');

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let isMounted = true;

    // Loaded ahead, browsers block a popup that opens late after the click.
    loadScript().then(
      () => isMounted && setScriptStatus('ready'),
      () => isMounted && setScriptStatus('failed'),
    );
    return () => {
      isMounted = false;
    };
  }, []);

  const updateSession = useCallback((next: GmailSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  /**
   * Retrieves the current session, or signs in again if it has expired or is of
   * another account than the given one.
   */
  const connect = useCallback(
    async (account?: string): Promise<GmailSession> => {
      const current = sessionRef.current;
      if (
        current &&
        current.expiresAt - EXPIRY_MARGIN_MS > Date.now() &&
        (!account || current.account === account)
      ) {
        return current;
      }
      const token = await requestToken(account ?? current?.account);
      const next = { ...token, account: await fetchGmailAddress(token.token) };
      updateSession(next);

      if (account && next.account !== account) {
        throw new GmailConnectionError('other_account');
      }
      return next;
    },
    [updateSession],
  );

  /** Forgets a token that Gmail has rejected, but keeps the account. */
  const expire = useCallback(() => {
    if (sessionRef.current) {
      updateSession({ ...sessionRef.current, expiresAt: 0 });
    }
  }, [updateSession]);

  /**
   * Forgets the token only. Revoking it would also disconnect the other apps
   * that use the same Google project.
   */
  const disconnect = useCallback(() => updateSession(null), [updateSession]);

  return { session, scriptStatus, connect, expire, disconnect };
}
