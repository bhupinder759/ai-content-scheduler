import { router } from 'expo-router';
import { useState } from 'react';
import { Button, ErrorText, Field, Muted, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { toList } from '@/lib/format';
import { useAction, useBusiness } from '@/lib/queries';

export default function BusinessForm() {
  const saved = useBusiness().data;
  const [name, setName] = useState(saved?.name ?? '');
  const [category, setCategory] = useState(saved?.category ?? '');
  const [services, setServices] = useState(saved?.services.join(', ') ?? '');
  const [location, setLocation] = useState(saved?.location ?? '');
  const [keywords, setKeywords] = useState(saved?.keywords.join(', ') ?? '');

  const save = useAction(() =>
    api('PUT', '/business', { name, category, location, services: toList(services), keywords: toList(keywords) }),
  );
  const complete = name.trim() && category.trim() && location.trim() && toList(services).length > 0;

  return (
    <Screen>
      <Muted>The AI uses these details to write posts that fit your business.</Muted>
      <Field label="Business name" value={name} onChangeText={setName} />
      <Field label="Business category" value={category} onChangeText={setCategory} placeholder="Bakery" />
      <Field label="Services" value={services} onChangeText={setServices} placeholder="Bread, Cakes" hint="Separate with commas" />
      <Field label="Location" value={location} onChangeText={setLocation} placeholder="Vashi, Navi Mumbai" />
      <Field label="Keywords (optional)" value={keywords} onChangeText={setKeywords} placeholder="fresh, eggless" hint="Separate with commas" />
      <ErrorText error={save.error} />
      <Button
        title="Save"
        loading={save.isPending}
        disabled={!complete}
        onPress={() => save.mutate(undefined, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/')) })}
      />
    </Screen>
  );
}
