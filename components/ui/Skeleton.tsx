import React, { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
} from 'react-native-reanimated';

import { NeonColors } from '@/constants/theme';
import { Radius } from '@/constants/design';

type Props = {
  width?: number | string;
  height?: number;
  style?: ViewStyle;
  /** シマー波の遅延（ms）。複数並べるときにずらす */
  delay?: number;
};

/**
 * 1本のスケルトンライン。落ち着いたシマー（ネオン世界観に合わせた控えめなパルス）
 */
export function SkeletonLine({ width = '100%', height = 12, style, delay = 0 }: Props) {
  const opacity = useSharedValue(0.2);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(0.38, { duration: 1400 }),
        -1,
        true
      )
    );
  }, [delay, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.line, { width, height }, style]}>
      <Animated.View style={[styles.shimmer, StyleSheet.absoluteFill, animatedStyle]} />
    </View>
  );
}

/**
 * 角丸のスケルトンブロック（カード・アバター用）
 */
export function SkeletonBlock({
  width,
  height,
  borderRadius = Radius.md,
  style,
  delay = 0,
}: Props & { borderRadius?: number }) {
  const opacity = useSharedValue(0.2);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(0.38, { duration: 1400 }),
        -1,
        true
      )
    );
  }, [delay, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.block, { width, height, borderRadius }, style]}>
      <Animated.View style={[styles.shimmer, StyleSheet.absoluteFill, { borderRadius }, animatedStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  block: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  shimmer: {
    backgroundColor: NeonColors.primary,
  },
});
