import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { GlassCard } from '@/components/ui/GlassCard';
import { ConcentricCircleLogo } from '@/components/ConcentricCircleLogo';
import { COLORS, Spacing } from '@/constants/design';

type Props = {
  /** 'payment' = 送信・ウォレット確認 / 'matching' = 対戦相手検索中 */
  phase?: 'payment' | 'matching';
  labels: {
    sendingTx: string;
    confirmInWallet: string;
    searchingOpponent?: string;
  };
};

export function HomeSearchingBox({ phase = 'payment', labels }: Props) {
  const isMatching = phase === 'matching';
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!isMatching) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.97, { duration: 600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [isMatching, pulse]);
  const animatedTextStyle = useAnimatedStyle(() => ({ opacity: 0.85 + (pulse.value - 0.97) / 0.06 * 0.15 }));
  const title = isMatching ? (labels.searchingOpponent ?? 'Searching for opponent...') : labels.sendingTx;
  const sub = isMatching ? '' : labels.confirmInWallet;
  return (
    <GlassCard style={styles.box}>
      <View style={styles.logoContainer}>
        <ConcentricCircleLogo size={56} marginBottom={8} />
        <Text style={styles.brand}>WorldShot</Text>
      </View>
      <ActivityIndicator size="large" color={COLORS.primary} />
      {isMatching ? (
        <Animated.Text style={[styles.text, animatedTextStyle]}>{title}</Animated.Text>
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  logoContainer: { alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  brand: {
    color: COLORS.primary,
    fontWeight: '800',
    letterSpacing: 2,
    fontSize: 13,
    textTransform: 'uppercase',
  },
  text: { color: '#fff', marginTop: 20, fontWeight: 'bold' },
  sub: { color: COLORS.textDim, fontSize: 12, marginTop: 5 },
});
