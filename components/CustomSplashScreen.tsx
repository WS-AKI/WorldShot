/**
 * 起動時ローディング用フルスクリーンスプラッシュ
 * アイコン・スプラッシュ用プレビューに合わせたネオンシアンの同心円 + WorldShot ロゴ
 */
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConcentricCircleLogo } from '@/components/ConcentricCircleLogo';

const NEON_CYAN = '#00f3ff';
const NEON_GLOW = '#00c8d4';
const BG = '#050508';

export function CustomSplashScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ConcentricCircleLogo size={160} marginBottom={32} />
      <Text style={styles.title}>WorldShot</Text>
      <Text style={styles.tagline}>PHOTO BATTLE • SEEKER</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: NEON_CYAN,
    letterSpacing: 1,
    textShadowColor: NEON_GLOW,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(0, 243, 255, 0.85)',
    letterSpacing: 2,
  },
});
