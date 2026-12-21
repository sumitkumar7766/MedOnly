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

export default function RegisterScreen() {
  const { register } = useMobileAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      Alert.alert('Check details', 'Enter your name, valid email, and a strong password (8+ chars).');
      return;
    }
    setLoading(true);
    try {
      await register(fullName.trim(), email.trim(), password, phone.trim() || undefined);
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Registration failed', err instanceof Error ? err.message : 'Try again.');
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
          <View style={{ marginBottom: 18 }}>
            <MedLogo size="md" />
            <Text style={s.title}>Create Account</Text>
            <Text style={s.sub}>Start navigating care and lowering medical costs.</Text>
          </View>

          <MedCard style={{ padding: 20 }}>
            <MedInput label="Full Name" icon="person-outline" value={fullName} onChangeText={setFullName} placeholder="Rahul Sharma" />
            <MedInput label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
            <MedInput label="Phone (optional)" icon="call-outline" value={phone} onChangeText={setPhone} placeholder="9876543210" keyboardType="phone-pad" />
            <MedInput label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="Min 8 chars, A-z, 0-9" secureTextEntry />
            <MedButton title="Get Started" icon="arrow-forward" onPress={handleRegister} loading={loading} style={{ marginTop: 6 }} />
          </MedCard>

          <TouchableOpacity onPress={() => router.push('/(auth)/login')} style={{ marginTop: 10 }}>
            <Text style={s.link}>
              Already registered? <Text style={{ color: mColors.emerald, fontWeight: '800' }}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 32, flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', color: mColors.ink, marginTop: 16, letterSpacing: -0.4 },
  sub: { fontSize: 14, color: mColors.secondary, marginTop: 5 },
  link: { textAlign: 'center', fontSize: 14, color: mColors.secondary },
});
