import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

type ButtonVariant = 'primary' | 'mint' | 'rose' | 'secondary' | 'outline' | 'ghost';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  compact?: boolean;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
  compact = false,
}: ButtonProps) {
  const { colors } = useTheme();

  const palette = (() => {
    switch (variant) {
      case 'mint':
        return { bg: PASTEL_ACCENTS.mint, fg: PASTEL_ACCENTS.onPastel, border: 'transparent' };
      case 'rose':
        return { bg: PASTEL_ACCENTS.rose, fg: PASTEL_ACCENTS.onPastel, border: 'transparent' };
      case 'secondary':
        return { bg: colors.cardAlt, fg: colors.text, border: colors.border };
      case 'outline':
        return { bg: 'transparent', fg: colors.text, border: colors.border };
      case 'ghost':
        return { bg: 'transparent', fg: colors.primaryText, border: 'transparent' };
      default:
        return { bg: PASTEL_ACCENTS.primary, fg: PASTEL_ACCENTS.onPastel, border: 'transparent' };
    }
  })();

  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: palette.border === 'transparent' ? 0 : 1,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text
            style={[
              styles.label,
              { color: palette.fg, fontSize: compact ? 13 : 15 },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regular: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontFamily: FONTS.bodySemiBold,
  },
});
