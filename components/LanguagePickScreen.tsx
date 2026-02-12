/**
 * 初回起動時の言語選択画面（スプラッシュとトーンを合わせたヘッダー付き）
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LocaleCode } from '@/contexts/locale-context';
import { NeonColors } from '@/constants/theme';
import { PressableScale } from '@/components/PressableScale';

const LOCALE_OPTIONS: { code: LocaleCode; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'zh', name: '中文' },
  { code: 'th', name: 'ไทย' },
  { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' },
  { code: 'ar', name: 'العربية' },
];

const NEON_CYAN = '#00f3ff';

type Props = {
  title: string;
  onSelect: (code: LocaleCode) => void;
};

export function LanguagePickScreen({ title, onSelect }: Props) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.logoWrap}>
          <View style={[styles.ring, styles.ringS]} />
          <View style={styles.core} />
        </View>
        <Text style={styles.brand}>WorldShot</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.list}>
        {LOCALE_OPTIONS.map(({ code, name }) => (
          <PressableScale
            key={code}
            style={styles.item}
            onPress={() => onSelect(code)}
          >
            <Text style={styles.itemText}>{name}</Text>
          </PressableScale>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050508',
    paddingHorizontal: 24,
    paddingTop: 48,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoWrap: {
    width: 64,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: NEON_CYAN,
    borderRadius: 9999,
    opacity: 0.8,
  },
  ringS: {
    width: 64,
    height: 64,
  },
  core: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: NEON_CYAN,
  },
  brand: {
    fontSize: 22,
    fontWeight: '800',
    color: NEON_CYAN,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: NeonColors.textDim,
    marginBottom: 20,
    textAlign: 'center',
  },
  list: {
    gap: 12,
  },
  item: {
    backgroundColor: NeonColors.cardBg,
    borderWidth: 1,
    borderColor: NeonColors.border,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  itemText: {
    fontSize: 17,
    color: NeonColors.text,
    textAlign: 'center',
  },
});
