import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { NeonColors } from '@/constants/theme';
import { Spacing } from '@/constants/design';

type Props = {
  children: React.ReactNode;
  /** 画面全体の追加スタイル */
  style?: StyleProp<ViewStyle>;
};

/**
 * Screen
 * - SafeArea と StatusBar を一元管理するルートコンテナ
 * - WorldShot 共通のダーク背景を適用
 */
export function Screen({ children, style }: Props) {
  return (
    <SafeAreaView style={[styles.root, style]}>
      <StatusBar style="light" />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: NeonColors.bg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
});

