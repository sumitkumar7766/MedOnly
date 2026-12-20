import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@medonly/design-tokens';
import { useMobileAuth } from '../context/AuthContext';

export default function Index() {
  const { user, loading } = useMobileAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.pageBackground }}>
        <ActivityIndicator size="large" color={colors.primaryTeal} />
      </View>
    );
  }
  return <Redirect href={user ? '/(tabs)' : '/(auth)/login'} />;
}
