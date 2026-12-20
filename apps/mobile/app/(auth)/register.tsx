import { useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../../context/AuthContext';
import { MedButton, MedCard, MedInput } from '../../components/ui';

export default function RegisterScreen() {
  const { register } = useMobileAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.pageBackground }}>
      <ScrollView contentContainerStyle={{ padding: 20, justifyContent: 'center', flexGrow: 1 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: colors.mainText, marginBottom: 16 }}>
          Create Patient Account
        </Text>
        <MedCard>
          <MedInput label="Full Name" value={fullName} onChangeText={setFullName} />
          <MedInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <MedInput label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <MedInput label="Password" value={password} onChangeText={setPassword} secureTextEntry />
          <MedButton title="Create Account" onPress={handleRegister} loading={loading} />
        </MedCard>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ textAlign: 'center', color: colors.primaryTeal, fontWeight: '600', marginTop: 8 }}>
            Back to Sign In
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
