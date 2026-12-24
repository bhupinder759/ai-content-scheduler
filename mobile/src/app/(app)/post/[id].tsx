import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { DateTimeField } from '@/components/DateTimeField';
import { Button, ErrorText, Muted, Row, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { wallClock } from '@/lib/format';
import { useAction, useMe } from '@/lib/queries';

export default function ChangeTime() {
  const { id, runAt } = useLocalSearchParams<{ id: string; runAt: string }>();
  const zone = useMe().data?.timezone;
  const [[currentDate, currentTime]] = useState(() => wallClock(new Date(runAt), zone));
  const [date, setDate] = useState(currentDate);
  const [time, setTime] = useState(currentTime);
  const move = useAction(() => api('PATCH', `/posts/${id}`, { date, time }));

  return (
    <Screen>
      <Row>
        <DateTimeField label="New date" mode="date" value={date} onChange={setDate} />
        <DateTimeField label="New time" mode="time" value={time} onChange={setTime} />
      </Row>
      {zone && <Muted>Times are in {zone}.</Muted>}
      <ErrorText error={move.error} />
      <Button
        title="Save new time"
        loading={move.isPending}
        onPress={() => move.mutate(undefined, { onSuccess: () => router.dismissTo('/calendar?status=scheduled') })}
      />
    </Screen>
  );
}
