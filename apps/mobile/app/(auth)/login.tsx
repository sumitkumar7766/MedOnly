import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMobileAuth } from '../../context/AuthContext';
import { AmbientBackdrop, MedButton, MedCard, MedInput, MedLogo, ScreenHeader, mColors } from '../../components/ui';

export default function LoginScreen() {
  const { login } = useMobileAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Sign in failed', err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <AmbientBackdrop />
      <ScreenHeader title="" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={{ marginBottom: 22 }}>
            <MedLogo size="md" />
            <Text style={s.title}>Welcome back</Text>
            <Text style={s.sub}>Sign in to access your hospitals, budgets, and bills.</Text>
          </View>

          <MedCard style={{ padding: 20 }}>
            <MedInput
              label="Email"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <MedInput
              label="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
            />
            <MedButton title="Sign In" icon="arrow-forward" onPress={handleLogin} loading={loading} style={{ marginTop: 6 }} />
          </MedCard>

          <TouchableOpacity onPress={() => router.push('/(auth)/register')} style={{ marginTop: 10 }}>
            <Text style={s.link}>
              New to MedOnly? <Text style={{ color: mColors.emerald, fontWeight: '800' }}>Create Account</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 32, flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: mColors.ink, marginTop: 18, letterSpacing: -0.4 },
  sub: { fontSize: 14, color: mColors.secondary, marginTop: 6 },
  link: { textAlign: 'center', fontSize: 14, color: mColors.secondary },
});
