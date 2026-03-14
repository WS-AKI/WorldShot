import React, { useEffect, useRef, useCallback } from 'react';
import { AppState, type AppStateStatus, View, StyleSheet } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { EVOLUTION_VIDEOS } from '@/src/config/monsterRegistry';

type EvolutionPhase = 'concentration' | 'transformation' | 'explosion' | 'fanfare';

type Props = {
  phase: EvolutionPhase;
  videoSource?: number;
  clarity?: 'normal' | 'high';
  frameMode?: 'cover' | 'contain';
  onVideoEnd?: () => void;
};

const VIDEO_TIMEOUT_MS = 12000;
const PLAY_READY_FALLBACK_MS = 500;

export function EvolutionEffectOverlay({ phase, videoSource, clarity = 'normal', frameMode = 'cover', onVideoEnd }: Props) {
  const source = videoSource ?? EVOLUTION_VIDEOS.default;
  const player = useVideoPlayer(source, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
  });
  const videoOpacity = useSharedValue(clarity === 'high' ? 0.96 : 0.88);
  const darkOverlayOpacity = useSharedValue(clarity === 'high' ? 0.05 : 0.10);
  const whiteOpacity = useSharedValue(0);
  const hasNotifiedRef = useRef(false);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasStartedRef = useRef(false);
  const onVideoEndRef = useRef(onVideoEnd);
  onVideoEndRef.current = onVideoEnd;

  const doNotify = useCallback(() => {
    if (hasNotifiedRef.current) return;
    hasNotifiedRef.current = true;
    if (timeoutIdRef.current) {
      clearTimeout(timeoutIdRef.current);
      timeoutIdRef.current = null;
    }
    onVideoEndRef.current?.();
  }, []);

  const startPlayback = useCallback(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    try {
      player.replay();
      player.play();
    } catch { /* noop */ }
  }, [player]);

  // 再生開始: readyToPlay を待つ＋フォールバック遅延（ネイティブ準備前に play すると再生されないことがある）
  useEffect(() => {
    hasNotifiedRef.current = false;
    hasStartedRef.current = false;

    const sub = player.addListener('statusChange', (payload: { status: string }) => {
      if (payload.status === 'readyToPlay') startPlayback();
    });
    if (player.status === 'readyToPlay') startPlayback();
    const fallbackId = setTimeout(startPlayback, PLAY_READY_FALLBACK_MS);

    timeoutIdRef.current = setTimeout(() => {
      doNotify();
    }, VIDEO_TIMEOUT_MS);

    return () => {
      sub.remove();
      clearTimeout(fallbackId);
      if (timeoutIdRef.current) {
        clearTimeout(timeoutIdRef.current);
        timeoutIdRef.current = null;
      }
    };
  }, [source, player, doNotify, startPlayback]);

  // Primary signal: playToEnd event from expo-video.
  useEffect(() => {
    const sub = player.addListener('playToEnd', () => {
      whiteOpacity.value = withSequence(
        withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 280, easing: Easing.inOut(Easing.cubic) }, (finished) => {
          if (finished) runOnJS(doNotify)();
        })
      );
    });
    return () => sub.remove();
  }, [player, doNotify, whiteOpacity]);

  // Resume playback after app returns from background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active' && !hasNotifiedRef.current) {
        try {
          if (!player.playing) player.play();
        } catch { /* noop */ }
      }
    });
    return () => sub.remove();
  }, [player]);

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
      <Animated.View style={[styles.whiteout, whiteAnimatedStyle]} pointerEvents="none" />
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
