import { ScrollView, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../../context/AuthContext';
import { MedButton, MedCard } from '../../components/ui';

export default function ProfileTab() {
  const { user, logout } = useMobileAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBackground }} contentContainerStyle={{ padding: 16 }}>
      <MedCard>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.mainText }}>{user?.fullName}</Text>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 4 }}>{user?.email}</Text>
        <Text style={{ fontSize: 12, color: colors.primaryTeal, marginTop: 6 }}>Role: {user?.role}</Text>
      </MedCard>
      <MedButton title="Sign Out" variant="danger" onPress={() => void handleLogout()} />
    </ScrollView>
  );
}
