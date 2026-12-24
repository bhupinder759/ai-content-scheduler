import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Chips, ErrorText, Field, Muted, Placeholder, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useOptions } from '@/lib/queries';
import type { Content } from '@/lib/types';

const asOptions = (names: string[]) => names.map((name) => ({ value: name, label: name }));

export default function Create() {
  const options = useOptions();
  const [category, setCategory] = useState('Educational');
  const [style, setStyle] = useState('Professional');
  const [topic, setTopic] = useState('');

  const generate = useAction(() => api<Content>('POST', '/content/generate', { category, style, topic }));

  if (!options.data) return <Placeholder error={options.error} onRetry={() => options.refetch()} />;
  return (
    <Screen>
      <Chips label="Category" options={asOptions(options.data.categories)} value={category} onChange={setCategory} />
      <Chips label="Writing style" options={asOptions(options.data.styles)} value={style} onChange={setStyle} />
      <Field
        label="What is the post about?"
        value={topic}
        onChangeText={setTopic}
        multiline
        maxLength={300}
        placeholder="For example: how to keep bread fresh in the monsoon"
      />
      <ErrorText error={generate.error} />
      <Button
        title={generate.isPending ? 'Writing your post...' : 'Generate content'}
        icon="color-wand"
        loading={generate.isPending}
        disabled={topic.trim().length < 3}
        onPress={() =>
          generate.mutate(undefined, {
            onSuccess: (content) => {
              setTopic('');
              router.push(`/content/${content.id}`);
            },
          })
        }
      />
      {generate.isPending && <Muted>This can take up to a minute.</Muted>}
      <Button title="Open my content" kind="light" icon="albums-outline" onPress={() => router.push('/library')} />
    </Screen>
  );
}
