import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
  ImageSourcePropType,
} from 'react-native';
import { SafeImage } from '@/components/ui/SafeImage';
import { COLORS, Radius } from '@/constants/design';

type ObeliskState = 'idle' | 'active' | 'win';

type Props = {
  state?: ObeliskState;
  imageSource?: ImageSourcePropType | null;
  onPress?: () => void;
  width?: number;
  height?: number;
  /** 画像が無いときのプレースホルダー */
  renderPlaceholder?: () => React.ReactNode;
  style?: ViewStyle;
};

export function ObeliskFrame({
  state = 'idle',
  imageSource,
  onPress,
  width = 90,
  height = 150,
  renderPlaceholder,
  style,
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 1.05,
      useNativeDriver: true,
      friction: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 7,
    }).start();
  };

  // state によって枠とシャドウの強さを変える
  const baseBorder = (() => {
    switch (state) {
      case 'win':
        return {
          borderColor: COLORS.primary,
          shadowOpacity: 0.85,
          shadowRadius: 20,
          borderWidth: 2,
        } as const;
      case 'active':
        return {
          borderColor: COLORS.primary,
          shadowOpacity: 0.6,
          shadowRadius: 14,
          borderWidth: 1.5,
        } as const;
      default:
        return {
          borderColor: 'rgba(0,243,255,0.45)',
          shadowOpacity: 0.35,
          shadowRadius: 10,
          borderWidth: 1,
        } as const;
    }
  })();

  const animatedOuterStyle: ViewStyle = {
    transform: [{ scale }],
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={{ alignItems: 'center', justifyContent: 'center' }}
      disabled={!onPress}
    >
      <Animated.View
        style={[
          styles.outer,
          {
            width,
            height,
            borderRadius: Radius.lg,
            borderColor: baseBorder.borderColor,
            borderWidth: baseBorder.borderWidth,
            shadowOpacity: baseBorder.shadowOpacity,
            shadowRadius: baseBorder.shadowRadius,
          },
          animatedOuterStyle,
          style,
        ]}
      >
        <View style={styles.inner}>
          {imageSource ? (
            <SafeImage source={imageSource} style={styles.image} resizeMode="cover" />
          ) : renderPlaceholder ? (
            renderPlaceholder()
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    padding: 2,
    marginBottom: 6,
    backgroundColor: '#050509',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  inner: {
    flex: 1,
    borderRadius: Radius.lg - 2,
    overflow: 'hidden',
    backgroundColor: '#050509',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#12121d',
  },
});

