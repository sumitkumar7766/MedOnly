import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export const mColors = {
  emerald: '#0A7F64',
  emeraldDark: '#07654F',
  teal: '#0AA58F',
  tealLight: '#E4F7F1',
  mint: '#DDF8EE',
  mintSoft: '#F0FBF7',
  canvas: '#F4FBF9',
  surface: '#FFFFFF',
  blueBg: '#EDF4FF',
  blue: '#3A7BD5',
  purpleBg: '#F3EEFF',
  purple: '#7E57C2',
  amberBg: '#FFF4E2',
  amber: '#D9821E',
  goldBg: '#FEF7DA',
  gold: '#C49112',
  greenBg: '#E6F7EE',
  green: '#209964',
  pinkBg: '#FCECF3',
  pink: '#D64F7B',
  dangerBg: '#FCEAEA',
  danger: '#C73E3E',
  ink: '#12262E',
  secondary: '#5F737B',
  muted: '#8FA0A7',
  border: '#E1ECE8',
  borderStrong: '#C8DCD5',
} as const;

export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function AmbientBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={{
          position: 'absolute',
          top: -80,
          right: -70,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: 'rgba(10, 165, 143, 0.13)',
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 180,
          left: -90,
          width: 220,
          height: 220,
          borderRadius: 110,
          backgroundColor: 'rgba(221, 248, 238, 0.9)',
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: -60,
          right: -40,
          width: 210,
          height: 210,
          borderRadius: 105,
          backgroundColor: 'rgba(237, 244, 255, 0.9)',
        }}
      />
    </View>
  );
}

export function MedLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 68 : size === 'sm' ? 34 : 44;
  const iconSize = size === 'lg' ? 36 : size === 'sm' ? 19 : 24;
  const fontSize = size === 'lg' ? 28 : size === 'sm' ? 17 : 21;

  return (
    <View style={{ alignItems: 'center', flexDirection: size === 'lg' ? 'column' : 'row', gap: size === 'lg' ? 10 : 8 }}>
      <View
        style={{
          width: box,
          height: box,
          borderRadius: box * 0.34,
          backgroundColor: mColors.teal,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: mColors.emerald,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.3,
          shadowRadius: 14,
          elevation: 5,
        }}
      >
        <Ionicons name="heart" size={iconSize} color="#FFFFFF" />
        <Ionicons
          name="add"
          size={Math.round(iconSize * 0.52)}
          color={mColors.emerald}
          style={{ position: 'absolute', fontWeight: '800' }}
        />
      </View>
      <Text style={{ fontSize, fontWeight: '800', color: mColors.ink, letterSpacing: -0.4 }}>
        Med<Text style={{ color: mColors.emerald }}>Only</Text>
      </Text>
    </View>
  );
}

export function ScreenHeader({
  title,
  showBack = true,
  right,
  onBack,
}: {
  title: string;
  showBack?: boolean;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const router = useRouter();
  return (
    <View style={styles.screenHeader}>
      {showBack ? (
        <TouchableOpacity
          style={styles.headerCircle}
          onPress={onBack ?? (() => router.back())}
          activeOpacity={0.75}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={mColors.ink} />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 40 }} />
      )}
      <Text style={styles.screenHeaderTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function MedCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function MedButton({
  title,
  onPress,
  loading = false,
  variant = 'primary',
  icon,
  style,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const bg =
    variant === 'danger'
      ? mColors.danger
      : variant === 'secondary'
        ? mColors.tealLight
        : variant === 'outline'
          ? mColors.surface
          : mColors.emerald;
  const fg =
    variant === 'secondary' || variant === 'outline' ? mColors.emerald : '#FFFFFF';
  const borderWidth = variant === 'outline' ? 1.2 : 0;
  const borderColor = variant === 'outline' ? mColors.borderStrong : 'transparent';

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: bg, borderWidth, borderColor, opacity: disabled ? 0.55 : 1 },
        style,
      ]}
      onPress={onPress}
      disabled={loading || disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
        </View>
      )}
    </TouchableOpacity>
  );
}

export function MedInput({
  label,
  icon,
  ...props
}: TextInputProps & {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.inputGroup}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputWrap}>
        {icon && (
          <Ionicons
            name={icon}
            size={18}
            color={mColors.muted}
            style={{ marginRight: 8 }}
          />
        )}
        <TextInput
          style={styles.input}
          placeholderTextColor={mColors.muted}
          {...props}
        />
      </View>
    </View>
  );
}

export function ProvenancePill({ status }: { status?: string }) {
  const isVerified = status === 'VERIFIED' || status === 'HOSPITAL_PUBLISHED';
  const isDemo = status === 'DEMO_ILLUSTRATIVE';
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: isVerified
            ? mColors.greenBg
            : isDemo
              ? mColors.amberBg
              : mColors.surface,
          borderColor: isVerified ? '#B9E6CE' : isDemo ? '#F6D9A6' : mColors.border,
        },
      ]}
    >
      <Ionicons
        name={isVerified ? 'checkmark-circle' : isDemo ? 'information-circle' : 'help-circle-outline'}
        size={12}
        color={isVerified ? mColors.green : isDemo ? mColors.amber : mColors.secondary}
      />
      <Text
        style={{
          fontSize: 10,
          fontWeight: '700',
          color: isVerified ? mColors.green : isDemo ? mColors.amber : mColors.secondary,
        }}
      >
        {isVerified ? 'Verified' : isDemo ? 'Demo' : 'Unverified'}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
  },
  headerCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: mColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenHeaderTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: mColors.ink,
    marginHorizontal: 8,
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  button: {
    borderRadius: 999,
    minHeight: 50,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 2,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: mColors.ink,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: mColors.border,
    borderRadius: 16,
    minHeight: 48,
    paddingHorizontal: 14,
    backgroundColor: mColors.surface,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: mColors.ink,
    paddingVertical: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
});
