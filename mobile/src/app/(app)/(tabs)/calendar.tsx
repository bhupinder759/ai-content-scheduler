import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { Button, Card, Chips, colors, ErrorText, Muted, Placeholder, Row, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/device';
import { formatDateTime } from '@/lib/format';
import { useAction, useMe, usePosts } from '@/lib/queries';
import type { Post } from '@/lib/types';

const FILTERS = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
  { value: 'failed', label: 'Failed' },
] as const;

export default function Calendar() {
  const { status = 'scheduled' } = useLocalSearchParams<{ status?: Post['status'] }>();
  const posts = usePosts(status);
  const zone = useMe().data?.timezone;

  return (
    <Screen>
      <Chips options={FILTERS} value={status} onChange={(next) => router.setParams({ status: next })} />
      {!posts.data && <Placeholder error={posts.error} onRetry={() => posts.refetch()} />}
      {posts.data?.items.length === 0 && <Placeholder>{`No ${status} posts.`}</Placeholder>}
      {posts.data?.items.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          zone={zone}
          inSeries={posts.data.items.filter((other) => other.seriesId === post.seriesId).length > 1}
        />
      ))}
    </Screen>
  );
}

function PostCard({ post, zone, inSeries }: { post: Post; zone?: string; inSeries: boolean }) {
  const action = useAction((run: () => Promise<unknown>) => run());

  const remove = async () => {
    if (await confirm('Remove this post?', 'It will not be published. The content stays in My content.', 'Remove')) {
      action.mutate(() => api('DELETE', `/posts/${post.id}`));
    }
  };
  const removeSeries = async () => {
    if (await confirm('Remove all repeats?', 'Every waiting post of this schedule is removed.', 'Remove all')) {
      action.mutate(() => api('DELETE', `/posts/series/${post.seriesId}`));
    }
  };

  return (
    <Card>
      <Text style={styles.title} onPress={() => router.push(`/content/${post.contentId}`)}>
        {post.title}
      </Text>
      <Muted>
        {post.status === 'published' && post.publishedAt
          ? `Published ${formatDateTime(post.publishedAt, zone)}`
          : formatDateTime(post.runAt, zone)}
      </Muted>
      {post.lastError && (
        <Text style={styles.problem}>
          {post.lastError}
          {post.status === 'scheduled' && `. Next try ${formatDateTime(post.nextAttemptAt, zone)}`}
        </Text>
      )}
      <ErrorText error={action.error} />
      {post.status !== 'published' && (
        <Row>
          {post.status === 'failed' && (
            <Button
              title="Retry"
              icon="refresh"
              loading={action.isPending}
              onPress={() => action.mutate(() => api('POST', `/posts/${post.id}/retry`))}
            />
          )}
          <Button title="Change time" kind="light" onPress={() => router.push(`/post/${post.id}?runAt=${post.runAt}`)} />
          <Button title="Remove" kind="danger" onPress={remove} />
          {inSeries && post.status === 'scheduled' && <Button title="Remove all repeats" kind="danger" onPress={removeSeries} />}
        </Row>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '600', color: colors.navy },
  problem: { fontSize: 14, lineHeight: 20, color: colors.red },
});
