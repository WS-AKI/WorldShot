import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type EvolutionPhase = 'concentration' | 'transformation' | 'explosion' | 'fanfare';

type Props = {
  phase: EvolutionPhase;
};

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CENTER_SIZE = Math.max(SCREEN_WIDTH, SCREEN_HEIGHT) * 1.2;

export function EvolutionEffectOverlayLuxury({ phase }: Props) {
  const centerScale = useSharedValue(0.3);
  const centerOpacity = useSharedValue(0.4);
  const darkOpacity = useSharedValue(0.5);
  const ring1Rotation = useSharedValue(0);
  const ring1Scale = useSharedValue(0.8);
  const ring2Rotation = useSharedValue(0);
  const ring2Scale = useSharedValue(0.6);
  const ring3Rotation = useSharedValue(0);
  const burstOpacity = useSharedValue(0);
  const whiteOpacity = useSharedValue(0);

  useEffect(() => {
    if (phase === 'concentration') {
      centerScale.value = 0.3;
      centerOpacity.value = 0.4;
      centerScale.value = withTiming(1.4, { duration: 400, easing: Easing.out(Easing.cubic) });
      centerOpacity.value = withTiming(0.75, { duration: 500, easing: Easing.out(Easing.cubic) });
      darkOpacity.value = withTiming(0.35, { duration: 400 });
      ring1Rotation.value = withRepeat(
        withTiming(360, { duration: 3000, easing: Easing.linear }),
        -1,
        false
      );
      ring2Rotation.value = withRepeat(
        withTiming(-360, { duration: 2500, easing: Easing.linear }),
        -1,
        false
      );
      ring3Rotation.value = withRepeat(
        withTiming(360, { duration: 4000, easing: Easing.linear }),
        -1,
        false
      );
      ring1Scale.value = withTiming(1.15, { duration: 600 });
      ring2Scale.value = withTiming(1, { duration: 600 });
    }
    if (phase === 'transformation') {
      centerScale.value = withTiming(1.8, { duration: 300 });
      centerOpacity.value = withTiming(0.9, { duration: 250 });
      darkOpacity.value = withTiming(0.2, { duration: 300 });
      ring1Scale.value = withTiming(1.4, { duration: 400 });
      ring2Scale.value = withTiming(1.3, { duration: 400 });
      burstOpacity.value = 0;
      burstOpacity.value = withTiming(0.5, { duration: 800, easing: Easing.out(Easing.cubic) });
    }
    if (phase === 'explosion') {
      burstOpacity.value = withTiming(0.9, { duration: 100 });
      whiteOpacity.value = withDelay(
        80,
        withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }, () => {
          whiteOpacity.value = withTiming(0, { duration: 350, easing: Easing.inOut(Easing.cubic) });
        })
      );
      centerOpacity.value = withTiming(0, { duration: 120 });
      darkOpacity.value = withTiming(0, { duration: 120 });
    }
  }, [phase]);

  const centerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: centerScale.value }],
    opacity: centerOpacity.value,
  }));
  const darkStyle = useAnimatedStyle(() => ({
    opacity: darkOpacity.value,
  }));
  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ring1Rotation.value}deg` }, { scale: ring1Scale.value }],
  }));
  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ring2Rotation.value}deg` }, { scale: ring2Scale.value }],
  }));
  const ring3Style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ring3Rotation.value}deg` }],
  }));
  const burstStyle = useAnimatedStyle(() => ({
    opacity: burstOpacity.value,
  }));
  const whiteStyle = useAnimatedStyle(() => ({
    opacity: whiteOpacity.value,
  }));

  if (phase === 'fanfare') return null;

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View style={[styles.darkOverlay, darkStyle]} />
      <View style={styles.centerWrap} pointerEvents="none">
        <Animated.View style={[styles.centerGlow, centerStyle]}>
          <LinearGradient
            colors={['rgba(255,220,150,0.9)', 'rgba(255,180,80,0.6)', 'rgba(200,100,255,0.3)', 'transparent']}
            style={styles.gradientFill}
          />
        </Animated.View>
        {(phase === 'concentration' || phase === 'transformation') && (
          <>
            <Animated.View style={[styles.ring, styles.ring1, ring1Style]}>
              <LinearGradient
                colors={['transparent', 'rgba(0,255,255,0.5)', 'rgba(255,215,0,0.6)', 'rgba(0,255,255,0.5)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
            <Animated.View style={[styles.ring, styles.ring2, ring2Style]}>
              <LinearGradient
                colors={['transparent', 'rgba(255,180,255,0.4)', 'rgba(180,100,255,0.5)', 'rgba(255,180,255,0.4)', 'transparent']}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
            <Animated.View style={[styles.ring, styles.ring3, ring3Style]}>
              <LinearGradient
                colors={['transparent', 'rgba(255,255,200,0.3)', 'rgba(255,255,255,0.4)', 'rgba(255,255,200,0.3)', 'transparent']}
                start={{ x: 0, y: 1 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </>
        )}
        {(phase === 'transformation' || phase === 'explosion') && (
          <Animated.View style={[styles.burst, burstStyle]}>
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.15)', 'rgba(255,230,200,0.4)', 'transparent']}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        )}
      </View>
      {phase === 'explosion' && <Animated.View style={[styles.whiteout, whiteStyle]} />}
    </View>
  );
}

const RING_SIZE = Math.max(SCREEN_WIDTH, SCREEN_HEIGHT) * 0.9;
const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  centerWrap: {
    position: 'absolute',
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerGlow: {
    position: 'absolute',
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    overflow: 'hidden',
  },
  gradientFill: {
    width: '100%',
    height: '100%',
    borderRadius: CENTER_SIZE / 2,
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  ring1: {
    borderWidth: 4,
  },
  ring2: {
    width: RING_SIZE * 0.75,
    height: RING_SIZE * 0.75,
    borderRadius: RING_SIZE * 0.375,
    borderWidth: 3,
  },
  ring3: {
    width: RING_SIZE * 0.55,
    height: RING_SIZE * 0.55,
    borderRadius: RING_SIZE * 0.275,
    borderWidth: 2,
  },
  burst: {
    position: 'absolute',
    width: CENTER_SIZE * 1.1,
    height: CENTER_SIZE * 1.1,
    borderRadius: CENTER_SIZE * 0.55,
    overflow: 'hidden',
  },
  whiteout: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
  },
});
