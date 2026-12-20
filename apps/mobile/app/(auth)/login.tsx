import { useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../../context/AuthContext';
import { MedButton, MedCard, MedInput } from '../../components/ui';

export default function LoginScreen() {
  const { login } = useMobileAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Sign in failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.pageBackground }}>
      <ScrollView contentContainerStyle={{ padding: 20, justifyContent: 'center', flexGrow: 1 }}>
        <View style={{ alignSelf: 'flex-start', backgroundColor: colors.sageSoft, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, marginBottom: 10 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primaryTealDark }}>Smart HealthCare</Text>
        </View>
        <Text style={{ fontSize: 30, fontWeight: '700', color: colors.mainText, marginBottom: 4 }}>
          MedOnly
        </Text>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginBottom: 24 }}>
          Better Healthcare. Smarter Decisions. Lower Costs.
        </Text>
        <MedCard>
          <MedInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <MedInput label="Password" value={password} onChangeText={setPassword} secureTextEntry />
          <MedButton title="Sign In" onPress={handleLogin} loading={loading} />
        </MedCard>
        <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
          <Text style={{ textAlign: 'center', color: colors.primaryTeal, fontWeight: '600', marginTop: 8 }}>
            New to MedOnly? Create an account
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
