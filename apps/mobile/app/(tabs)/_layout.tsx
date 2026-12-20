import { Tabs, useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '@medonly/design-tokens';

const TAB_ICONS: Record<string, string> = {
  index: '⌂',
  discover: '⌕',
  care: '◫',
  assistant: '✦',
  profile: '⊕',
};

function FloatingPillTabBar({
  state,
  navigation,
}: {
  state: { index: number; routes: Array<{ key: string; name: string }> };
  navigation: { navigate: (name: string) => void };
}) {
  return (
    <View style={tabStyles.outer}>
      <View style={tabStyles.pill}>
        {state.routes.map((route, idx) => {
          const isFocused = state.index === idx;
          const symbol = TAB_ICONS[route.name] || '•';
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={() => navigation.navigate(route.name)}
              style={[tabStyles.iconBtn, isFocused && tabStyles.iconBtnActive]}
              activeOpacity={0.85}
            >
              <Text style={[tabStyles.iconText, isFocused && tabStyles.iconTextActive]}>
                {symbol}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  return (
    <Tabs
      tabBar={(props) => (
        <FloatingPillTabBar
          state={props.state}
          navigation={{ navigate: (name: string) => router.navigate(`/(tabs)/${name === 'index' ? '' : name}` as never) }}
        />
      )}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover' }} />
      <Tabs.Screen name="care" options={{ title: 'My Care' }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI Assistant' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const tabStyles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 7,
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: colors.primaryTeal,
    shadowColor: colors.sageDeep,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  iconText: {
    fontSize: 20,
    color: colors.mainText,
    opacity: 0.78,
  },
  iconTextActive: {
    color: colors.white,
    opacity: 1,
  },
});
