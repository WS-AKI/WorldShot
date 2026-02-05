import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocale } from '@/contexts/locale-context';
import { COLORS, Spacing } from '@/constants/design';

export function OfflineBanner() {
  const { t } = useLocale();

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>📡 {t('common.offline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: COLORS.secondary,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
