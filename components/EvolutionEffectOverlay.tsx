import React, { useEffect } from 'react';
import { AppState, type AppStateStatus, View, StyleSheet } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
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
  frameMode?: 'cover' | 'contain';
};

const EVOLUTION_VIDEO_SOURCE = require('@/assets/videos/effects/evolution-ur-fire-ground-cracks-lite.mov');

export function EvolutionEffectOverlay({ phase, videoSource, clarity = 'normal', frameMode = 'cover' }: Props) {
  const player = useVideoPlayer(videoSource ?? EVOLUTION_VIDEO_SOURCE, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.play();
  });
  const videoOpacity = useSharedValue(clarity === 'high' ? 0.94 : 0.82);
  const darkOverlayOpacity = useSharedValue(clarity === 'high' ? 0.08 : 0.14);
  const whiteOpacity = useSharedValue(0);

  useEffect(() => {
    if (phase === 'concentration') {
      // Ensure playback resumes when entering evolution sequence.
      player.play();
    }
  }, [phase, player]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        // Screen recording can briefly inactivate app; resume immediately.
        player.play();
      }
    });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    if (phase === 'explosion') {
      videoOpacity.value = withTiming(clarity === 'high' ? 1 : 0.96, { duration: 180, easing: Easing.out(Easing.cubic) });
      darkOverlayOpacity.value = withTiming(clarity === 'high' ? 0.04 : 0.1, { duration: 180, easing: Easing.out(Easing.cubic) });
      whiteOpacity.value = 0;
      whiteOpacity.value = withDelay(
        90,
        withTiming(0.95, { duration: 120, easing: Easing.out(Easing.cubic) }, () => {
          whiteOpacity.value = withTiming(0, { duration: 280, easing: Easing.inOut(Easing.cubic) });
        })
      );
    } else {
      videoOpacity.value = withTiming(clarity === 'high' ? 0.96 : 0.84, { duration: 200, easing: Easing.out(Easing.cubic) });
      darkOverlayOpacity.value = withTiming(clarity === 'high' ? 0.08 : 0.14, { duration: 200, easing: Easing.out(Easing.cubic) });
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
        <VideoView
          player={player}
          style={styles.video}
          contentFit={frameMode}
          nativeControls={false}
          fullscreenOptions={{ enable: false }}
          allowsPictureInPicture={false}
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
