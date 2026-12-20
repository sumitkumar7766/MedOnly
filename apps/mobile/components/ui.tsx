import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, radii, spacing } from '@medonly/design-tokens';

export function MedCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function MedButton({
  title,
  onPress,
  loading = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'sage' | 'secondary' | 'danger';
}) {
  const bg =
    variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
        ? colors.sageSoft
        : variant === 'sage'
          ? colors.primaryTeal
          : colors.obsidian;
  const fg = variant === 'secondary' ? colors.primaryTealDark : colors.white;

  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: bg }]}
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function MedInput({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.mutedText}
        {...props}
      />
    </View>
  );
}

export function EcgBars() {
  const heights = [4, 4, 10, 6, 28, 12, 4, 4, 16, 6, 24, 10, 4, 4, 14, 6, 26, 8, 4, 4];
  return (
    <View style={styles.ecgWrap}>
      {heights.map((h, i) => (
        <View
          key={i}
          style={[
            styles.ecgBar,
            {
              height: h,
              backgroundColor: h > 18 ? colors.mainText : '#3C463E',
              opacity: h <= 4 ? 0.5 : 0.9,
            },
          ]}
        />
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    padding: spacing.base,
    marginBottom: spacing.md,
    shadowColor: '#1E2D20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  button: {
    borderRadius: radii.full,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mainText,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14,
    color: colors.mainText,
    backgroundColor: colors.sageTint,
  },
  ecgWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
    paddingHorizontal: 4,
    gap: 2,
  },
  ecgBar: {
    width: 2.5,
    borderRadius: 2,
  },
});
