import React from 'react';
import { View } from 'react-native';
import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Animation } from '@/constants/design';

const AnimatedView = Animated.createAnimatedComponent(View);

export function HapticTab(props: BottomTabBarButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <PlatformPressable
      {...props}
      onPressIn={(ev) => {
        scale.value = withTiming(0.92, { duration: Animation.fast });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        props.onPressIn?.(ev);
      }}
      onPressOut={(ev) => {
        scale.value = withTiming(1, { duration: Animation.normal });
        props.onPressOut?.(ev);
      }}
    >
      <AnimatedView style={[props.style, animatedStyle]}>
        {props.children}
      </AnimatedView>
    </PlatformPressable>
  );
}
