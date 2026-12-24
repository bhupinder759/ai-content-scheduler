import { router, type Href } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, Heading, Muted, Placeholder, Screen, statusColor } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { useDashboard, useMe } from '@/lib/queries';
import type { Activity, Status } from '@/lib/types';

const TILES: { status: Status; label: string; href: Href }[] = [
  { status: 'draft', label: 'Draft', href: '/library' },
  { status: 'scheduled', label: 'Scheduled', href: '/calendar?status=scheduled' },
  { status: 'published', label: 'Published', href: '/calendar?status=published' },
  { status: 'failed', label: 'Failed', href: '/calendar?status=failed' },
];

const activityColor: Record<Activity['type'], string> = {
  created: colors.grey,
  edited: colors.grey,
  image: colors.grey,
  cancelled: colors.grey,
  scheduled: colors.primary,
  published: colors.green,
  retrying: colors.red,
  failed: colors.red,
};

export default function Dashboard() {
  const dashboard = useDashboard();
  const zone = useMe().data?.timezone;
  const { data } = dashboard;
  if (!data) return <Placeholder error={dashboard.error} onRetry={() => dashboard.refetch()} />;

  return (
    <Screen refreshControl={<RefreshControl refreshing={false} onRefresh={() => void dashboard.refetch()} />}>
      <View style={styles.tiles}>
        {TILES.map(({ status, label, href }) => (
          <Pressable
            key={status}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${data.counts[status]}`}
            style={styles.tile}
            onPress={() => router.push(href)}>
            <Text style={[styles.count, { color: statusColor[status] }]}>{data.counts[status]}</Text>
            <Text style={styles.tileLabel}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <Button title="Create a post" icon="color-wand" onPress={() => router.push('/create')} />

      <Heading>Next to publish</Heading>
      {data.upcoming.length === 0 && <Muted>Nothing is scheduled.</Muted>}
      {data.upcoming.map((post) => (
        <Card key={post.id}>
          <Text style={styles.title}>{post.title}</Text>
          <Muted>{formatDateTime(post.runAt, zone)}</Muted>
        </Card>
      ))}

      <Heading>Activity history</Heading>
      {data.activity.length === 0 && <Muted>Your activity will appear here.</Muted>}
      {data.activity.map((item) => (
        <View key={item.id} style={styles.activity}>
          <View style={[styles.dot, { backgroundColor: activityColor[item.type] }]} />
          <View style={styles.activityText}>
            <Text style={styles.title}>{item.title}</Text>
            <Muted>
              {item.message} · {formatDateTime(item.at, zone)}
            </Muted>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', gap: 2, borderRadius: 12, padding: 16, backgroundColor: colors.panel },
  count: { fontSize: 28, fontWeight: '800' },
  tileLabel: { fontSize: 14, color: colors.muted },
  title: { fontSize: 16, fontWeight: '600', color: colors.navy },
  activity: { flexDirection: 'row', gap: 12 },
  activityText: { flex: 1 },
  dot: { width: 10, height: 10, marginTop: 6, borderRadius: 5 },
});
