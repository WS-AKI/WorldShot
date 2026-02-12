import React, { useEffect, useState } from 'react';
import { Text, StyleSheet, Animated } from 'react-native';
import { NeonColors } from '@/constants/theme';

type Props = {
  value: number;
  duration?: number;
  suffix?: string;
  style?: object;
};

/**
 * 0 から value までカウントアップする数字表示。SKR報酬などの「増えた」感を演出。
 */
export function SkrCountUp({ value, duration = 800, suffix = ' SKR', style }: Props) {
  const [display, setDisplay] = useState(0);
  const anim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: value,
      duration,
      useNativeDriver: false,
    }).start();
    const listener = anim.addListener(({ value: v }) => setDisplay(Math.round(v)));
    return () => anim.removeListener(listener);
  }, [value, duration, anim]);

  return (
    <Text style={[styles.text, style]}>
      {display}{suffix}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 20,
    fontWeight: '800',
    color: NeonColors.gold,
  },
});
