import { Tabs } from 'expo-router';
import { colors } from '@medonly/design-tokens';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primaryTeal,
        tabBarInactiveTintColor: colors.secondaryText,
        headerStyle: { backgroundColor: colors.white },
        headerTintColor: colors.mainText,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover' }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI Assistant' }} />
      <Tabs.Screen name="care" options={{ title: 'My Care' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
