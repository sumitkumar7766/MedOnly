import { Image, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.pageBackground }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: colors.mainText, marginBottom: 16 }}>
          Profile
        </Text>
        <MedCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Image
              source={require('../../assets/images/user-avatar.jpg')}
              style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: colors.sageSoft }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.mainText }}>
                {user?.fullName || 'Patient'}
              </Text>
              <Text style={{ fontSize: 13, color: colors.secondaryText, marginTop: 2 }}>
                {user?.email}
              </Text>
              <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: colors.sageSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primaryTealDark }}>
                  Role: {user?.role || 'PATIENT'}
                </Text>
              </View>
            </View>
          </View>
        </MedCard>
        <MedButton title="Sign Out" variant="danger" onPress={() => void handleLogout()} />
      </ScrollView>
    </SafeAreaView>
  );
}
