import { Stack } from 'expo-router';
import { Placeholder, colors } from '@/components/ui';
import { useBusiness } from '@/lib/queries';

export default function AppLayout() {
  const business = useBusiness();
  if (business.isPending || (business.error && !business.data)) {
    return <Placeholder error={business.error} onRetry={() => business.refetch()} />;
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
