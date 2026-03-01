import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useLocale } from '@/contexts/locale-context';
import { NeonColors } from '@/constants/theme';
import { Spacing } from '@/constants/design';

/**
 * デモ用ライブティッカー。ニュース速報風に「User Aが100 SKR獲得！」等が流れる。
 * ※表示データはモックです。
 */
const MOCK_ITEMS_EN: string[] = [
  'User A earned 100 SKR! 🪙',
  'User B started a battle! ⚔️',
  'User C won STREET SNAP! 🏆',
  'User D earned 50 SKR from judging!',
  'User E entered GRAND MUSEUM! 📷',
  'User F earned 250 SKR! 🎉',
  'User G voted and got +1 SKR!',
  'User H won a battle! +900 SKR',
  'User I joined a new battle!',
  'User J earned 100 SKR from votes!',
];

const MOCK_ITEMS_JA: string[] = [
  'User A earned 100 SKR! 🪙',
  'User B started a battle! ⚔️',
  'User C won STREET SNAP! 🏆',
  'User D earned 50 SKR from judging!',
  'User E entered GRAND MUSEUM! 📷',
  'User F earned 250 SKR! 🎉',
  'User G voted and got +1 SKR!',
  'User H won a battle! +900 SKR',
  'User I joined a new battle!',
  'User J earned 100 SKR from votes!',
];

const TICKER_DURATION_MS = 32000;
const ONE_CYCLE_WIDTH = 2800;

export function LiveTicker() {
  const { locale } = useLocale();
  const translateX = useSharedValue(0);
  const items = useMemo(() => (locale.startsWith('ja') ? MOCK_ITEMS_JA : MOCK_ITEMS_EN), [locale]);
  const text = items.join('    ◆    ');
  const textLength = text.length;

  useEffect(() => {
    translateX.value = 0;
    translateX.value = withRepeat(
      withTiming(-ONE_CYCLE_WIDTH, { duration: TICKER_DURATION_MS, easing: Easing.linear }),
      -1,
      false
    );
  }, [translateX, textLength]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.wrapper}>
      <View style={styles.label}>
        <Text style={styles.labelText}>LIVE</Text>
      </View>
      <View style={[styles.track, { overflow: 'hidden' as const }]}>
        <Animated.View style={[styles.content, { width: ONE_CYCLE_WIDTH * 2 }, animatedStyle]}>
          <Text style={styles.text} numberOfLines={1}>
            {text}    ◆    {text}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    paddingVertical: Spacing.sm,
    paddingLeft: 0,
  },
  label: {
    backgroundColor: NeonColors.secondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginRight: Spacing.md,
    borderRadius: 4,
  },
  labelText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  track: {
    flex: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    color: NeonColors.primary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
