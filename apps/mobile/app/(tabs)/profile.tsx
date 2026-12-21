import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '@medonly/shared-i18n';
import {
  checkBackendHealth,
  getApiBaseUrl,
  mobileApiRequest,
  type BackendHealthStatus,
} from '../../services/api';
import { setMobileLanguage } from '../../i18n';
import { useMobileAuth } from '../../context/AuthContext';
import { AmbientBackdrop, MedButton, MedCard, ScreenHeader, mColors } from '../../components/ui';

const MENU = [
  { labelKey: 'cost.title', icon: 'calculator-outline' as const, route: '/costs', bg: mColors.goldBg, color: mColors.gold },
  { labelKey: 'bills.title', icon: 'document-text-outline' as const, route: '/bills', bg: mColors.blueBg, color: mColors.blue },
  { labelKey: 'medicines.title', icon: 'bandage-outline' as const, route: '/medicines', bg: mColors.purpleBg, color: mColors.purple },
  { labelKey: 'budget.title', icon: 'wallet-outline' as const, route: '/budget', bg: mColors.greenBg, color: mColors.green },
];

export default function ProfileTab() {
  const { user, logout } = useMobileAuth();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [langNotice, setLangNotice] = useState<string | null>(null);

  const handleLanguageChange = async (code: SupportedLanguage) => {
    await setMobileLanguage(code);
    const chosen = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    void mobileApiRequest('/users/preferences/language', {
      method: 'PATCH',
      body: JSON.stringify({ language: code }),
    }).catch(() => undefined);
    setLangNotice(t('common.languageUpdated', { language: chosen?.nativeName || code }));
    setTimeout(() => setLangNotice(null), 2200);
  };

  useEffect(() => {
    void checkBackendHealth().then(setHealth);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title={t('nav.profileSaved')} showBack={false} />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        <MedCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>
                {(user?.fullName || 'M')[0]?.toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{user?.fullName || 'Patient'}</Text>
              <Text style={s.email}>{user?.email}</Text>
              <View style={s.rolePill}>
                <Text style={s.roleText}>{user?.role || 'PATIENT'}</Text>
              </View>
            </View>
          </View>
        </MedCard>

        {/* Live Backend Connection Card */}
        <MedCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={s.sectionInline}>Backend Connection</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: health?.online ? mColors.green : mColors.danger,
                }}
              />
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: health?.online ? mColors.green : mColors.danger }}>
                {health?.online ? 'Connected' : 'Offline'}
              </Text>
            </View>
          </View>
          <Text style={s.connMeta} numberOfLines={1}>{getApiBaseUrl()}</Text>
          {health?.online && (
            <Text style={s.connMeta}>
              DB: {health.dbConnected ? 'Online' : 'Down'} • AI: {health.aiConfigured ? `${health.aiProvider} (${health.aiModel})` : 'Unconfigured'}
            </Text>
          )}
        </MedCard>

        <Text style={s.section}>{t('common.language')}</Text>
        <MedCard>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = (i18n.resolvedLanguage || i18n.language || 'en').startsWith(lang.code);
              return (
                <TouchableOpacity
                  key={lang.code}
                  onPress={() => void handleLanguageChange(lang.code)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: active ? mColors.emerald : '#F1F5F6',
                    borderWidth: 1,
                    borderColor: active ? mColors.emerald : mColors.border,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFF' : mColors.ink }}>
                    {lang.nativeName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {langNotice && (
            <Text style={{ fontSize: 11.5, fontWeight: '600', color: mColors.emerald, marginTop: 8 }}>
              {langNotice}
            </Text>
          )}
        </MedCard>

        <Text style={s.section}>Healthcare Tools</Text>
        <MedCard style={{ paddingVertical: 6 }}>
          {MENU.map((m, idx) => (
            <TouchableOpacity
              key={m.labelKey}
              style={[s.row, idx < MENU.length - 1 && s.rowBorder]}
              onPress={() => router.push(m.route as never)}
            >
              <View style={[s.rowIcon, { backgroundColor: m.bg }]}>
                <Ionicons name={m.icon} size={18} color={m.color} />
              </View>
              <Text style={s.rowLabel}>{t(m.labelKey)}</Text>
              <Ionicons name="chevron-forward" size={18} color={mColors.muted} />
            </TouchableOpacity>
          ))}
        </MedCard>

        <MedButton
          title={t('common.signOut')}
          variant="danger"
          icon="log-out-outline"
          onPress={() => void handleLogout()}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 112 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: mColors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800', color: mColors.ink },
  email: { fontSize: 13, color: mColors.secondary, marginTop: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 7,
    backgroundColor: mColors.tealLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleText: { fontSize: 10.5, fontWeight: '700', color: mColors.emerald },
  section: { fontSize: 13, fontWeight: '700', color: mColors.secondary, marginVertical: 10, marginLeft: 4 },
  sectionInline: { fontSize: 14, fontWeight: '700', color: mColors.ink },
  connMeta: { fontSize: 11.5, color: mColors.secondary, marginTop: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: mColors.border },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: mColors.ink },
});
