import React, { useEffect } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { Animation } from '@/constants/design';

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  /** フェードイン時間（ms）。指定しなければ design.Animation.normal */
  duration?: number;
};

/**
 * マウント時に落ち着いたフェードイン。タブ切り替え時の画面表示に使用。
 */
export function FadeInView({ children, style, duration = Animation.normal }: Props) {
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration });
  }, [duration, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return <Animated.View style={[style, { flex: 1 }, animatedStyle]}>{children}</Animated.View>;
}
