import { useLocale } from '@/contexts/locale-context';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSpring,
    withTiming,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const COLORS = {
  // 黒曜石ベース + ブロックチェーン風ネオン
  gold: '#ffd700',
  cyan: '#00f3ff',
  bg: 'rgba(0,0,0,0.95)',
  obsidian: '#050509',
  edge: '#161624',
  chain: '#00ff9d',
};

type VictoryOverlayProps = {
  visible: boolean;
  prizeSkr: number;
  onDismiss: () => void;
};

const COUNT_UP_DURATION_MS = 1200;

export function VictoryOverlay({ visible, prizeSkr, onDismiss }: VictoryOverlayProps) {
  const { t } = useLocale();
  const scale = useSharedValue(0);
  const ringRotate = useSharedValue(0);
  const hexPulse = useSharedValue(0);
  const [displayCount, setDisplayCount] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'reward' | 'ending'>('intro');
  const countUpRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    scale.set(0);
    setPhase('intro');
    setDisplayCount(0);
    scale.value = withSpring(1, {
      damping: 8,
      stiffness: 100,
      mass: 0.8,
    });
    ringRotate.value = withRepeat(
      withTiming(1, { duration: 3200 }),
      -1
    );
    hexPulse.value = withRepeat(
      withTiming(1, { duration: 900 }),
      -1,
      true
    );
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(elapsed / COUNT_UP_DURATION_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(prizeSkr * eased);
      setDisplayCount(value);
      if (t < 1) countUpRef.current = setTimeout(tick, 40);
    };
    // Show/hide timeline for demo impact:
    // intro (title only) -> reward reveal -> ending tagline.
    phaseTimerRef.current = setTimeout(() => {
      setPhase('reward');
      countUpRef.current = setTimeout(tick, 80);
    }, 380);
    endingTimerRef.current = setTimeout(() => {
      setPhase('ending');
    }, 1150);
    return () => {
      if (countUpRef.current) clearTimeout(countUpRef.current);
      if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
      if (endingTimerRef.current) clearTimeout(endingTimerRef.current);
    };
  }, [visible, prizeSkr]);

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${ringRotate.value * 360}deg`,
      },
    ],
  }));

  const hexGridAnimatedStyle = useAnimatedStyle(() => {
    const opacity = 0.25 + hexPulse.value * 0.35;
    const translateY = -10 + hexPulse.value * 20;
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onDismiss}>
        {/* 黒曜石パネルの奥で光るリング */}
        <View style={[styles.radialBg, styles.radialGold]} />
        <View style={[styles.radialBg, styles.radialCyan]} />
        {/* 回転するチェーンリング */}
        <Animated.View style={[styles.chainRing, ringAnimatedStyle]} />
        {/* 電子パルスの六角形グリッド風オーバーレイ */}
        <Animated.View style={[styles.hexGridOverlay, hexGridAnimatedStyle]} />

        {/* 中央の「黒曜石 × ブロックチェーン」プレート */}
        <View style={styles.content}>
          <View style={styles.obsidianCard}>
            <View style={styles.cardBorderOuter}>
              <View style={styles.cardBorderInner} />
            </View>
            <Animated.Text style={[styles.title, titleAnimatedStyle]}>
              {t('victory.title')}
            </Animated.Text>
            {phase !== 'intro' && (
              <View style={styles.prizeRow}>
                <Text style={styles.prizeLabel}>{t('victory.prize')}</Text>
                <Text style={styles.prizeAmount}>+{displayCount} SKR</Text>
              </View>
            )}
            <View style={styles.chainRow}>
              <View style={styles.chainDot} />
              <View style={styles.chainSegment} />
              <View style={styles.chainDot} />
              <View style={styles.chainSegment} />
              <View style={styles.chainDot} />
            </View>
            {phase === 'ending' && (
              <View style={styles.endingWrap}>
                <Text style={styles.endingPrimary}>{t('victory.taglineShort')}</Text>
                <Text style={styles.endingSecondary}>{t('victory.taglineLong')}</Text>
              </View>
            )}
            <Text style={styles.tapHint}>{t('common.tapToClose')}</Text>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radialBg: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.5,
    height: SCREEN_HEIGHT * 1.2,
    borderRadius: SCREEN_WIDTH,
    backgroundColor: 'transparent',
    borderWidth: 180,
    top: -SCREEN_HEIGHT * 0.25,
  },
  radialGold: {
    borderColor: 'rgba(255,215,0,0.18)',
  },
  radialCyan: {
    borderColor: 'rgba(0,243,255,0.10)',
    width: SCREEN_WIDTH * 1.8,
    height: SCREEN_HEIGHT * 1.4,
    borderWidth: 220,
    top: -SCREEN_HEIGHT * 0.4,
  },
  chainRing: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.1,
    height: SCREEN_WIDTH * 1.1,
    borderRadius: SCREEN_WIDTH * 0.55,
    borderWidth: 2,
    borderColor: 'rgba(0,243,255,0.25)',
  },
  hexGridOverlay: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.2,
    height: SCREEN_HEIGHT * 0.9,
    borderRadius: SCREEN_WIDTH * 0.6,
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.18)',
    opacity: 0.4,
  },
  content: {
    alignItems: 'center',
    zIndex: 10,
  },
  obsidianCard: {
    width: SCREEN_WIDTH * 0.82,
    maxWidth: 360,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: COLORS.obsidian,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.04)',
    overflow: 'hidden',
  },
  cardBorderOuter: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.35)',
    opacity: 0.7,
  },
  cardBorderInner: {
    flex: 1,
    margin: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.9)',
    backgroundColor: COLORS.edge,
    opacity: 0.7,
  },
  title: {
    fontSize: 52,
    fontWeight: '900',
    color: COLORS.gold,
    textShadowColor: COLORS.cyan,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
    letterSpacing: 4,
  },
  prizeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 24,
    gap: 8,
    justifyContent: 'center',
  },
  prizeLabel: {
    fontSize: 18,
    color: COLORS.chain,
    fontWeight: '600',
  },
  prizeAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.cyan,
    textShadowColor: COLORS.gold,
    textShadowRadius: 8,
  },
  chainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    gap: 6,
  },
  chainDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.chain,
    shadowColor: COLORS.chain,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 6,
  },
  chainSegment: {
    width: 32,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(0,243,255,0.6)',
  },
  tapHint: {
    marginTop: 32,
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
  endingWrap: {
    marginTop: 16,
    alignItems: 'center',
  },
  endingPrimary: {
    color: COLORS.chain,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  endingSecondary: {
    marginTop: 4,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    textAlign: 'center',
  },
});
