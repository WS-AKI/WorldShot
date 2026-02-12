/**
 * スプラッシュ・ホーム共通の「青い同心円」ロゴ
 * 枠線・背景なしのシンプルな同心円のみ
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '@/constants/design';

type Props = {
  size?: number;
  marginBottom?: number;
  color?: string;
};

export function ConcentricCircleLogo({
  size = 100,
  marginBottom = 16,
  color = COLORS.primary,
}: Props) {
  const ringOuter = size;
  const ringMid = size * (100 / 160);
  const ringInner = size * (48 / 160);
  const coreSize = Math.max(4, size * (12 / 160));

  const center = (w: number) => (size - w) / 2;

  return (
    <View style={[styles.wrap, { width: size, height: size, marginBottom }]}>
      <View style={[styles.ring, styles.ringOuter, { width: ringOuter, height: ringOuter, left: 0, top: 0, borderColor: color }]} />
      <View style={[styles.ring, styles.ringMid, { width: ringMid, height: ringMid, left: center(ringMid), top: center(ringMid), borderColor: color }]} />
      <View style={[styles.ring, styles.ringInner, { width: ringInner, height: ringInner, left: center(ringInner), top: center(ringInner), borderColor: color }]} />
      <View style={[styles.core, { width: coreSize, height: coreSize, left: center(coreSize), top: center(coreSize), borderRadius: coreSize / 2, backgroundColor: color, shadowColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 9999,
    backgroundColor: 'transparent',
  },
  ringOuter: { opacity: 0.6 },
  ringMid: { opacity: 0.85 },
  ringInner: { opacity: 1 },
  core: {
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 8,
  },
});
