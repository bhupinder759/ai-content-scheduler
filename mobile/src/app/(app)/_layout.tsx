import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadProblem } from '@/components/LoadProblem';
import { Placeholder, colors } from '@/components/ui';
import { useBusiness } from '@/lib/queries';

export default function AppLayout() {
  const business = useBusiness();
  if (business.data === undefined) {
    return (
      <SafeAreaView style={styles.page}>
        {business.error ? <LoadProblem error={business.error} onRetry={business.refetch} /> : <Placeholder />}
      </SafeAreaView>
    );
  }

  // The AI needs the business profile, so a new user fills it in before anything else.
  const isReady = business.data !== null;
  return (
    <Stack screenOptions={{ headerTintColor: colors.navy, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Protected guard={isReady}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="library" options={{ title: 'My content' }} />
        <Stack.Screen name="content/[id]" options={{ title: 'Preview and edit' }} />
        <Stack.Screen name="schedule/[id]" options={{ title: 'Schedule' }} />
        <Stack.Screen name="post/[id]" options={{ title: 'Change time' }} />
      </Stack.Protected>
      <Stack.Screen name="business" options={{ title: isReady ? 'Business profile' : 'Set up your business' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
});
