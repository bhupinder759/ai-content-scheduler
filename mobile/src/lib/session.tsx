import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { api, getRefreshToken, restore, setTokens, type Tokens } from './api';

interface Session {
  isLoading: boolean;
  isSignedIn: boolean;
  signIn: (path: '/auth/login' | '/auth/register', body: object) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const queries = useQueryClient();
  const [state, setState] = useState<'loading' | 'in' | 'out'>('loading');

  useEffect(() => {
    const signedOut = () => {
      queries.clear(); // the next user must not see this user's data
      setState('out');
    };
    restore(signedOut).then((signedIn) => setState(signedIn ? 'in' : 'out'));
  }, [queries]);

  return (
    <SessionContext
      value={{
        isLoading: state === 'loading',
        isSignedIn: state === 'in',
        signIn: async (path, body) => {
          await setTokens(await api<Tokens>('POST', path, body));
          setState('in');
        },
        signOut: async () => {
          const refreshToken = getRefreshToken();
          // Do not wait: logging out on the phone must work even when the server cannot be reached.
          void api('POST', '/auth/logout', { refreshToken }).catch(() => {});
          await setTokens(null);
          queries.clear();
          setState('out');
        },
      }}>
      {children}
    </SessionContext>
  );
}
