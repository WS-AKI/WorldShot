import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

type EvolutionPhase = 'concentration' | 'transformation' | 'explosion' | 'fanfare';

type Props = {
  phase: EvolutionPhase;
  videoSource?: number;
  clarity?: 'normal' | 'high';
};

const EVOLUTION_VIDEO_SOURCE = require('@/assets/videos/effects/evolution-lightning-watermarked.mp4');

export function EvolutionEffectOverlay({ phase, videoSource, clarity = 'normal' }: Props) {
  const videoOpacity = useSharedValue(clarity === 'high' ? 0.94 : 0.82);
  const darkOverlayOpacity = useSharedValue(clarity === 'high' ? 0.2 : 0.36);
  const whiteOpacity = useSharedValue(0);

  useEffect(() => {
    if (phase === 'explosion') {
      videoOpacity.value = withTiming(clarity === 'high' ? 1 : 0.96, { duration: 180, easing: Easing.out(Easing.cubic) });
      darkOverlayOpacity.value = withTiming(clarity === 'high' ? 0.1 : 0.18, { duration: 180, easing: Easing.out(Easing.cubic) });
      whiteOpacity.value = 0;
      whiteOpacity.value = withDelay(
        90,
        withTiming(0.95, { duration: 120, easing: Easing.out(Easing.cubic) }, () => {
          whiteOpacity.value = withTiming(0, { duration: 280, easing: Easing.inOut(Easing.cubic) });
        })
      );
    } else {
      videoOpacity.value = withTiming(clarity === 'high' ? 0.96 : 0.84, { duration: 200, easing: Easing.out(Easing.cubic) });
      darkOverlayOpacity.value = withTiming(clarity === 'high' ? 0.16 : 0.34, { duration: 200, easing: Easing.out(Easing.cubic) });
      whiteOpacity.value = withTiming(0, { duration: 120 });
    }
  }, [clarity, phase]);

  const videoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: videoOpacity.value,
  }));
  const darkAnimatedStyle = useAnimatedStyle(() => ({
    opacity: darkOverlayOpacity.value,
  }));
  const whiteAnimatedStyle = useAnimatedStyle(() => ({
    opacity: whiteOpacity.value,
  }));

  if (phase === 'fanfare') return null;

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View style={[styles.videoWrap, videoAnimatedStyle]}>
        <Video
          source={videoSource ?? EVOLUTION_VIDEO_SOURCE}
          style={styles.video}
          isLooping
          isMuted
          shouldPlay
          resizeMode={ResizeMode.COVER}
        />
      </Animated.View>
      <Animated.View style={[styles.darkOverlay, darkAnimatedStyle]} />
      {phase === 'explosion' && <Animated.View style={[styles.whiteout, whiteAnimatedStyle]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  videoWrap: {
    ...StyleSheet.absoluteFillObject,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  whiteout: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
  },
});
