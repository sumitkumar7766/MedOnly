import React, { useEffect, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mColors } from '../../components/ui';

type TabRouteName = 'index' | 'discover' | 'assistant' | 'saved' | 'profile';

const TAB_CONFIG: Record<
  TabRouteName,
  {
    labelKey: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { labelKey: 'nav.overview', activeIcon: 'home', inactiveIcon: 'home-outline' },
  discover: { labelKey: 'nav.findHospitals', activeIcon: 'search', inactiveIcon: 'search-outline' },
  assistant: { labelKey: 'nav.aiAssistant', activeIcon: 'sparkles', inactiveIcon: 'sparkles-outline' },
  saved: { labelKey: 'dashboard.savedHospitals', activeIcon: 'bookmark', inactiveIcon: 'bookmark-outline' },
  profile: { labelKey: 'nav.profileSaved', activeIcon: 'person', inactiveIcon: 'person-outline' },
};

function MedOnlyTabBar({
  state,
  onNavigate,
}: {
  state: { index: number; routes: Array<{ key: string; name: string }> };
  onNavigate: (name: string) => void;
}) {
  const { t: tr } = useTranslation();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (keyboardVisible) return null;

  const visible = state.routes.filter((r) => r.name in TAB_CONFIG);
  return (
    <View style={t.wrap}>
      <View style={t.bar}>
        {visible.map((route) => {
          const idx = state.routes.findIndex((r) => r.key === route.key);
          const focused = state.index === idx;
          const cfg = TAB_CONFIG[route.name as TabRouteName];
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              onPress={() => onNavigate(route.name)}
              style={t.tab}
              activeOpacity={0.75}
            >
              <View style={[t.iconPill, focused && t.iconPillActive]}>
                <Ionicons
                  name={focused ? cfg.activeIcon : cfg.inactiveIcon}
                  size={21}
                  color={focused ? mColors.emerald : mColors.secondary}
                />
              </View>
              <Text style={[t.label, focused && t.labelActive]} numberOfLines={1}>
                {tr(cfg.labelKey)}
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
        <MedOnlyTabBar
          state={props.state}
          onNavigate={(name) =>
            router.navigate(`/(tabs)/${name === 'index' ? '' : name}` as never)
          }
        />
      )}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="discover" options={{ title: 'Explore' }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI' }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      {/* Keep legacy care route navigable without cluttering the 5-tab bar */}
      <Tabs.Screen name="care" options={{ href: null }} />
    </Tabs>
  );
}

const t = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: 1,
    borderTopColor: mColors.border,
    paddingBottom: Platform.OS === 'ios' ? 22 : 10,
    paddingTop: 8,
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  iconPillActive: {
    backgroundColor: mColors.tealLight,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: mColors.secondary,
  },
  labelActive: {
    color: mColors.emerald,
    fontWeight: '700',
  },
});
