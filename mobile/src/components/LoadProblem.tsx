import { useState } from 'react';
import { ApiError, getServer, setServer } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Button, ErrorText, Field, Screen } from './ui';

/** Shown when a signed-in user's data cannot be loaded. The server may have moved, so its address can be changed here. */
export function LoadProblem({ error, onRetry }: { error: Error; onRetry: () => Promise<unknown> }) {
  const { signOut } = useSession();
  const [address, setAddress] = useState(getServer());
  const [isTrying, setIsTrying] = useState(false);
  const isUnreachable = error instanceof ApiError && error.status === 0;

  const retry = async () => {
    setIsTrying(true);
    if (isUnreachable) await setServer(address);
    await onRetry();
    setIsTrying(false);
  };

  return (
    <Screen>
      <ErrorText error={error} />
      {isUnreachable && (
        <Field
          label="Server address"
          value={address}
          onChangeText={setAddress}
          autoCapitalize="none"
          keyboardType="url"
          hint="Example: http://192.168.1.5:4000"
        />
      )}
      <Button title="Try again" loading={isTrying} disabled={!address.trim()} onPress={retry} />
      <Button title="Log out" kind="light" onPress={signOut} />
    </Screen>
  );
}
