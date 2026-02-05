import React, { useEffect, useState, useRef } from 'react';
import { Modal, StyleSheet, Text, View, TouchableOpacity, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const COLORS = {
  gold: '#ffd700',
  cyan: '#00f3ff',
  bg: 'rgba(0,0,0,0.88)',
};

type VictoryOverlayProps = {
  visible: boolean;
  prizeSkr: number;
  onDismiss: () => void;
};

const COUNT_UP_DURATION_MS = 1200;

export function VictoryOverlay({ visible, prizeSkr, onDismiss }: VictoryOverlayProps) {
  const scale = useSharedValue(0);
  const [displayCount, setDisplayCount] = useState(0);
  const countUpRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    scale.set(0);
    setDisplayCount(0);
    scale.value = withSpring(1, {
      damping: 8,
      stiffness: 100,
      mass: 0.8,
    });
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(elapsed / COUNT_UP_DURATION_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(prizeSkr * eased);
      setDisplayCount(value);
      if (t < 1) countUpRef.current = setTimeout(tick, 40);
    };
    countUpRef.current = setTimeout(tick, 80);
    return () => {
      if (countUpRef.current) clearTimeout(countUpRef.current);
    };
  }, [visible, prizeSkr]);

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onDismiss}
      >
        <View style={[styles.radialBg, styles.radialGold]} />
        <View style={[styles.radialBg, styles.radialCyan]} />
        <View style={styles.content}>
          <Animated.Text style={[styles.title, titleAnimatedStyle]}>VICTORY</Animated.Text>
          <View style={styles.prizeRow}>
            <Text style={styles.prizeLabel}>Prize:</Text>
            <Text style={styles.prizeAmount}>+{displayCount} SKR</Text>
          </View>
          <Text style={styles.tapHint}>タップで閉じる</Text>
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
    borderColor: 'rgba(0,243,255,0.12)',
    width: SCREEN_WIDTH * 1.8,
    height: SCREEN_HEIGHT * 1.4,
    borderWidth: 220,
    top: -SCREEN_HEIGHT * 0.4,
  },
  content: {
    alignItems: 'center',
    zIndex: 10,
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
  },
  prizeLabel: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  prizeAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.cyan,
    textShadowColor: COLORS.gold,
    textShadowRadius: 8,
  },
  tapHint: {
    marginTop: 32,
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
});
