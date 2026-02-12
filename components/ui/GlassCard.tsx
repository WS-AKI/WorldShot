import React from 'react';
import { StyleSheet, View, ViewStyle, ViewProps } from 'react-native';

import { NeonColors } from '@/constants/theme';
import { Radius } from '@/constants/design';

type Props = ViewProps & {
  /** すりガラスカードの追加スタイル */
  style?: ViewStyle | ViewStyle[];
};

/**
 * GlassCard
 * - expo-blur なしで「ガラス風」の見た目を再現したカード
 * - 透過したダーク背景＋淡いボーダー＋ネオン系のシャドウで高級感を演出
 */
export function GlassCard({ style, children, ...rest }: Props) {
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(5,5,8,0.9)',
    overflow: 'hidden',
    padding: 16,
    shadowColor: NeonColors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
});

