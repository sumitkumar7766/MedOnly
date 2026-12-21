import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useMobileAuth } from '../context/AuthContext';
import { mColors } from '../components/ui';

export default function Index() {
  const { user, loading } = useMobileAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: mColors.canvas }}>
        <ActivityIndicator size="large" color={mColors.emerald} />
      </View>
    );
  }
  return <Redirect href={user ? '/(tabs)' : '/(auth)/welcome'} />;
}
