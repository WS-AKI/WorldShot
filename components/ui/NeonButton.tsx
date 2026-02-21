import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle, type GestureResponderEvent, Text } from 'react-native';
import * as Haptics from 'expo-haptics';

import { PressableScale } from '@/components/PressableScale';
import { NeonColors } from '@/constants/theme';
import { MIN_TAP_SIZE, Radius, Spacing } from '@/constants/design';

type Props = {
  onPress?: (event: GestureResponderEvent) => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * NeonButton
 * - 押下時に Haptics + スケールアニメーション（PressableScale）でリッチなフィードバックを提供
 * - 44x44px 以上のタップ領域とネオンシャドウを備えたボタン
 */
export function NeonButton({ onPress, onLongPress, disabled, children, style }: Props) {
  const handlePress = async (event: GestureResponderEvent) => {
    if (disabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Haptics が利用できない環境でもエラーにしない
    }
    onPress?.(event);
  };

  return (
    <PressableScale
      activeScale={0.96}
      onPress={handlePress}
      onLongPress={onLongPress}
      disabled={disabled}
      style={[
        styles.button,
        disabled && styles.disabled,
        style,
      ]}
      accessibilityRole="button"
    >
      <Text style={styles.label}>{children}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TAP_SIZE,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: NeonColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: NeonColors.primary,
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  label: {
    color: '#000',
    fontWeight: '700',
    fontSize: 16,
  },
  disabled: {
    opacity: 0.4,
  },
});

