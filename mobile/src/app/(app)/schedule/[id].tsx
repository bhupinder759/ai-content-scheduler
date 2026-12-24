import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { DateTimeField } from '@/components/DateTimeField';
import { Button, Chip, Chips, ErrorText, Field, Muted, Row, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { wallClock } from '@/lib/format';
import { useAction, useMe } from '@/lib/queries';

const REPEATS = [
  { value: 'once', label: 'Once' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'custom', label: 'Custom' },
] as const;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_MS = 24 * 60 * 60 * 1000;

export default function Schedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const zone = useMe().data?.timezone;
  const [repeat, setRepeat] = useState<(typeof REPEATS)[number]['value']>('once');
  const [[startDate, startTime]] = useState(() => wallClock(new Date(Date.now() + 5 * 60 * 1000), zone));
  const [date, setDate] = useState(startDate);
  const [time, setTime] = useState(startTime);
  const [count, setCount] = useState('7');
  const [weekdays, setWeekdays] = useState([1, 3, 5]);
  const [until, setUntil] = useState(() => wallClock(new Date(Date.now() + 14 * DAY_MS), zone)[0]);

  const schedule = useAction(() => {
    const extra = repeat === 'custom' ? { weekdays, until } : repeat === 'once' ? {} : { count: Number(count) };
    return api('POST', `/content/${id}/schedule`, { repeat, date, time, ...extra });
  });

  const toggle = (day: number) =>
    setWeekdays((days) => (days.includes(day) ? days.filter((other) => other !== day) : [...days, day]));

  return (
    <Screen>
      <Chips label="Repeat" options={REPEATS} value={repeat} onChange={setRepeat} />
      <Row>
        <DateTimeField label={repeat === 'once' ? 'Date' : 'First date'} mode="date" value={date} onChange={setDate} />
        <DateTimeField label="Time" mode="time" value={time} onChange={setTime} />
      </Row>
      {(repeat === 'daily' || repeat === 'weekly') && (
        <Field
          label={repeat === 'daily' ? 'Number of days' : 'Number of weeks'}
          value={count}
          onChangeText={setCount}
          keyboardType="number-pad"
          hint="60 at most"
        />
      )}
      {repeat === 'custom' && (
        <>
          <Row>
            {WEEKDAYS.map((name, index) => (
              <Chip key={name} title={name} selected={weekdays.includes(index + 1)} onPress={() => toggle(index + 1)} />
            ))}
          </Row>
          <DateTimeField label="Last date" mode="date" value={until} onChange={setUntil} />
        </>
      )}
      {zone && <Muted>Times are in {zone}.</Muted>}
      <ErrorText error={schedule.error} />
      <Button
        title="Schedule"
        icon="calendar"
        loading={schedule.isPending}
        disabled={repeat === 'custom' && weekdays.length === 0}
        onPress={() => schedule.mutate(undefined, { onSuccess: () => router.dismissTo('/calendar?status=scheduled') })}
      />
    </Screen>
  );
}
