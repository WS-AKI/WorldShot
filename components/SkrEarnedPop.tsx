import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { NeonColors } from '@/constants/theme';
import { Spacing } from '@/constants/design';

type Props = {
  amount: number;
  visible: boolean;
  onHide: () => void;
};

/**
 * SKR獲得時のポップ演出。「+N SKR」とコインがチャリンと表示されて消える。
 */
export function SkrEarnedPop({ amount, visible, onHide }: Props) {
  const scale = useSharedValue(0.3);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!visible || amount <= 0) return;
    scale.value = 0.3;
    opacity.value = 0;
    scale.value = withSequence(
      withTiming(1.15, { duration: 180 }),
      withTiming(1, { duration: 120 })
    );
    opacity.value = withSequence(
      withTiming(1, { duration: 150 }),
      withDelay(600, withTiming(0, { duration: 300 }))
    );
    const t = setTimeout(onHide, 1200);
    return () => clearTimeout(t);
  }, [visible, amount, onHide]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!visible) return null;

  return (
    <Animated.View style={[styles.pop, animatedStyle]} pointerEvents="none">
      <Text style={styles.coin}>🪙</Text>
      <Text style={styles.amount}>+{amount} SKR</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pop: {
    position: 'absolute',
    bottom: 120,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: NeonColors.primary,
    shadowColor: NeonColors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    zIndex: 20,
  },
  coin: {
    fontSize: 22,
  },
  amount: {
    fontSize: 18,
    fontWeight: '900',
    color: NeonColors.gold,
    letterSpacing: 0.5,
  },
});
