import React from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Animation } from '@/constants/design';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = PressableProps & {
  /** 押下時のスケール（デフォルト 0.97） */
  activeScale?: number;
};

export function PressableScale({ children, style, activeScale = 0.97, ...props }: Props) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[style, animatedStyle]}
      onPressIn={() => {
        scale.value = withTiming(activeScale, { duration: Animation.fast });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: Animation.normal });
      }}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}
