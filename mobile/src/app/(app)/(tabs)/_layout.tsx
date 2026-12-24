import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { colors, type IconName } from '@/components/ui';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ focused, size }: { focused: boolean; size: number }) => (
    <Ionicons name={icon} color={focused ? colors.primary : colors.muted} size={size} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        headerTintColor: colors.navy,
        headerShadowVisible: false,
      }}>
      <Tabs.Screen name="index" options={tab('Dashboard', 'home')} />
      <Tabs.Screen name="create" options={tab('Create', 'color-wand')} />
      <Tabs.Screen name="calendar" options={tab('Schedule', 'calendar')} />
      <Tabs.Screen name="profile" options={tab('Profile', 'person')} />
    </Tabs>
  );
}
