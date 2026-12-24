import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, Placeholder, Screen, StatusBadge } from '@/components/ui';
import { imageUrl } from '@/lib/api';
import { useContents } from '@/lib/queries';

export default function Library() {
  const contents = useContents();
  if (!contents.data) return <Placeholder error={contents.error} onRetry={() => contents.refetch()} />;

  return (
    <Screen>
      {contents.data.items.length === 0 && <Placeholder>Nothing here yet. Create your first post.</Placeholder>}
      {contents.data.items.map((content) => (
        <Pressable
          key={content.id}
          accessibilityRole="button"
          style={styles.item}
          onPress={() => router.push(`/content/${content.id}`)}>
          {content.imagePath ? (
            <Image source={{ uri: imageUrl(content.imagePath) }} style={styles.thumbnail} />
          ) : (
            <View style={styles.thumbnail} />
          )}
          <View style={styles.text}>
            <Text style={styles.title} numberOfLines={2}>
              {content.title}
            </Text>
            <StatusBadge status={content.status} />
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12, borderRadius: 12, padding: 12, backgroundColor: colors.panel },
  thumbnail: { width: 72, height: 72, borderRadius: 8, backgroundColor: colors.border },
  text: { flex: 1, justifyContent: 'center', gap: 6 },
  title: { fontSize: 16, fontWeight: '600', color: colors.navy },
});
