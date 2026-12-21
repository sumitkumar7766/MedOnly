import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AmbientBackdrop, MedButton, MedLogo, mColors } from '../../components/ui';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={s.safe}>
      <AmbientBackdrop />
      <View style={s.inner}>
        {/* Top Logo */}
        <View style={s.logoWrap}>
          <MedLogo size="lg" />
        </View>

        {/* Headline */}
        <Text style={s.headline}>
          Better Healthcare.{'\n'}Smarter Decisions.{'\n'}
          <Text style={{ color: mColors.emerald }}>Lower Costs.</Text>
        </Text>

        {/* Hero Doctor Portrait */}
        <View style={s.heroWrap}>
          <View style={s.heroGlow} />
          <Image
            source={require('../../assets/images/welcome-doctor.jpg')}
            style={s.heroImg}
            resizeMode="contain"
          />
        </View>

        {/* CTAs matching reference */}
        <View style={s.ctaWrap}>
          <MedButton
            title="Get Started"
            icon="arrow-forward"
            onPress={() => router.push('/(auth)/register')}
          />
          <MedButton
            title="Sign In"
            variant="outline"
            onPress={() => router.push('/(auth)/login')}
          />
          <View style={s.dots}>
            <View style={[s.dot, s.dotActive]} />
            <View style={s.dot} />
            <View style={s.dot} />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  logoWrap: { alignItems: 'center', marginTop: 4 },
  headline: {
    fontSize: 27,
    fontWeight: '800',
    color: mColors.ink,
    textAlign: 'center',
    lineHeight: 34,
    letterSpacing: -0.5,
    marginTop: 14,
  },
  heroWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginVertical: 10,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    bottom: 10,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(10, 165, 143, 0.14)',
  },
  heroImg: { width: '100%', height: '100%', maxHeight: 320 },
  ctaWrap: { gap: 11 },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    marginTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: mColors.borderStrong,
  },
  dotActive: {
    width: 20,
    backgroundColor: mColors.emerald,
  },
});
