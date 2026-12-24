import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, ErrorText, Field, Heading, Muted, Placeholder, Row, Screen, StatusBadge } from '@/components/ui';
import { api, imageUrl } from '@/lib/api';
import { confirm, saveImage } from '@/lib/device';
import { toList } from '@/lib/format';
import { useAction, useContent } from '@/lib/queries';
import type { Content } from '@/lib/types';

export default function ContentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useContent(id);
  const remove = useAction(() => api('DELETE', `/content/${id}`));
  const content = query.data;
  if (!content) return <Placeholder error={query.error} onRetry={() => query.refetch()} />;

  const confirmRemove = async () => {
    if (await confirm('Delete this content?', 'Posts that are still waiting are removed too.', 'Delete')) {
      remove.mutate(undefined, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/')) });
    }
  };

  return (
    <Screen>
      <StatusBadge status={content.status} />
      <TextSection content={content} />
      <ImageSection key={content.imagePrompt} content={content} />
      <Button title="Schedule" icon="calendar" onPress={() => router.push(`/schedule/${id}`)} />
      <ErrorText error={remove.error} />
      <Button title="Delete content" kind="danger" loading={remove.isPending} onPress={confirmRemove} />
    </Screen>
  );
}

function TextSection({ content }: { content: Content }) {
  const [editing, setEditing] = useState(false);
  const regenerate = useAction(() => api('POST', `/content/${content.id}/regenerate`));

  if (editing) return <EditForm content={content} onDone={() => setEditing(false)} />;
  return (
    <Card>
      <Heading>{content.title}</Heading>
      <Text style={styles.body}>{content.description}</Text>
      <Text style={styles.action}>{content.callToAction}</Text>
      <Muted>{content.hashtags.map((tag) => `#${tag}`).join(' ')}</Muted>
      <ErrorText error={regenerate.error} />
      <Row>
        <Button title="Edit" kind="light" icon="create-outline" disabled={regenerate.isPending} onPress={() => setEditing(true)} />
        <Button title="Regenerate" icon="refresh" loading={regenerate.isPending} onPress={() => regenerate.mutate()} />
      </Row>
    </Card>
  );
}

function EditForm({ content, onDone }: { content: Content; onDone: () => void }) {
  const [title, setTitle] = useState(content.title);
  const [description, setDescription] = useState(content.description);
  const [callToAction, setCallToAction] = useState(content.callToAction);
  const [hashtags, setHashtags] = useState(content.hashtags.join(', '));
  const save = useAction(() =>
    api('PATCH', `/content/${content.id}`, {
      title,
      description,
      callToAction,
      hashtags: toList(hashtags.replaceAll('#', '')),
    }),
  );

  return (
    <View style={styles.form}>
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={120} />
      <Field label="Description" value={description} onChangeText={setDescription} multiline />
      <Field label="Call to action" value={callToAction} onChangeText={setCallToAction} maxLength={120} />
      <Field label="Hashtags" value={hashtags} onChangeText={setHashtags} autoCapitalize="none" hint="Separate with commas" />
      <ErrorText error={save.error} />
      <Row>
        <Button title="Cancel" kind="light" onPress={onDone} />
        <Button title="Save" loading={save.isPending} onPress={() => save.mutate(undefined, { onSuccess: onDone })} />
      </Row>
    </View>
  );
}

function ImageSection({ content }: { content: Content }) {
  const [prompt, setPrompt] = useState(content.imagePrompt);
  const generate = useAction(() => api('POST', `/content/${content.id}/image`, { prompt }));
  const download = useAction((path: string) => saveImage(imageUrl(path)));
  const { imagePath } = content;

  return (
    <View style={styles.form}>
      <Heading>Image</Heading>
      <Field label="Prompt" value={prompt} onChangeText={setPrompt} multiline maxLength={1000} />
      {imagePath && (
        <>
          <Image source={{ uri: imageUrl(imagePath) }} style={styles.image} accessibilityLabel={content.imagePrompt} />
          <View style={styles.match}>
            <Ionicons
              name={content.imageMatchesText ? 'checkmark-circle' : 'alert-circle'}
              size={20}
              color={content.imageMatchesText ? colors.green : colors.muted}
            />
            <Muted>
              {content.imageMatchesText ? 'Matched to your content' : 'The text changed after this image was made'}
            </Muted>
          </View>
        </>
      )}
      <ErrorText error={generate.error ?? download.error} />
      {generate.isPending && <Muted>Creating your image. This can take up to a minute.</Muted>}
      {download.data && <Muted>{download.data}</Muted>}
      <Row>
        <Button
          title={imagePath ? 'Regenerate' : 'Generate image'}
          icon="image-outline"
          kind={imagePath ? 'light' : 'primary'}
          loading={generate.isPending}
          disabled={prompt.trim().length < 3}
          onPress={() => generate.mutate()}
        />
        {imagePath && (
          <Button title="Download" icon="download-outline" loading={download.isPending} onPress={() => download.mutate(imagePath)} />
        )}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 24, color: colors.navy },
  action: { fontSize: 16, fontWeight: '700', color: colors.primary },
  form: { gap: 12 },
  image: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: colors.panel },
  match: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
