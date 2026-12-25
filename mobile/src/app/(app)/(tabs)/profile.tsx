import { router } from 'expo-router';
import { useState } from 'react';
import { LoadProblem } from '@/components/LoadProblem';
import { Button, Card, ErrorText, Field, Heading, Muted, Placeholder, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useBusiness, useMe } from '@/lib/queries';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';

export default function Profile() {
  const me = useMe();
  const business = useBusiness().data;
  const { signOut } = useSession();
  if (!me.data) return me.error ? <LoadProblem error={me.error} onRetry={me.refetch} /> : <Placeholder />;

  return (
    <Screen>
      <ProfileForm user={me.data} />
      {business && (
        <Card>
          <Heading>{business.name}</Heading>
          <Muted>
            {business.category} in {business.location}
          </Muted>
          <Muted>Services: {business.services.join(', ')}</Muted>
          {business.keywords.length > 0 && <Muted>Keywords: {business.keywords.join(', ')}</Muted>}
          <Button title="Edit business" kind="light" onPress={() => router.push('/business')} />
        </Card>
      )}
      <Button title="Log out" kind="danger" icon="log-out-outline" onPress={signOut} />
    </Screen>
  );
}

function ProfileForm({ user }: { user: User }) {
  const [name, setName] = useState(user.name);
  const [timezone, setTimezone] = useState(user.timezone);
  const save = useAction(() => api('PATCH', '/me', { name, timezone: timezone.trim() }));
  const changed = name !== user.name || timezone !== user.timezone;

  return (
    <>
      <Muted>{user.email}</Muted>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field
        label="Time zone"
        value={timezone}
        onChangeText={setTimezone}
        autoCapitalize="none"
        hint="Used for new schedules. Example: Asia/Kolkata"
      />
      <ErrorText error={save.error} />
      {changed && <Button title="Save" loading={save.isPending} onPress={() => save.mutate()} />}
    </>
  );
}
