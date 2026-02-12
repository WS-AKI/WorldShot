import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { IS_DEMO_MODE } from '@/src/config/gameConfig';

/**
 * デモモード時のみ画面上部に表示する「DEMO — Virtual SKR」バッジ。
 * 動画・審査で「仮想SKRで体験中」であることを明示する。
 */
export function DemoModeBanner() {
  if (!IS_DEMO_MODE) return null;

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.badge}>
        <Text style={styles.text}>DEMO — Virtual SKR</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9998,
    alignItems: 'center',
    paddingTop: 8,
  },
  badge: {
    backgroundColor: 'rgba(0, 200, 255, 0.25)',
    borderWidth: 1,
    borderColor: '#00c8ff',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  text: {
    color: '#00e5ff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
