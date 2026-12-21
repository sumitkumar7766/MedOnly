import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MobileAuthProvider } from '../context/AuthContext';
import { hydrateMobileLanguage } from '../i18n';

export default function RootLayout() {
  useEffect(() => {
    void hydrateMobileLanguage();
  }, []);
  return (
    <MobileAuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </MobileAuthProvider>
  );
}
