import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NeonColors } from '@/constants/theme';
import { Spacing } from '@/constants/design';
import { NeonButton } from '@/components/ui/NeonButton';

type Props = {
  /** 絵文字またはアイコン文字（例: 📷 ⚔️ 📋） */
  icon: string;
  /** 見出し */
  title: string;
  /** 補足文 */
  subtitle?: string;
  /** CTA ボタンラベル */
  actionLabel: string;
  /** CTA 押下時 */
  onAction: () => void;
};

/**
 * エンプティステート用。アイコン＋メッセージ＋ポジティブな CTA でユーザーを誘導する。
 */
export function EmptyState({ icon, title, subtitle, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      <NeonButton onPress={onAction} style={styles.button}>
        {actionLabel}
      </NeonButton>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl * 2,
    paddingVertical: Spacing.xxl,
  },
  icon: {
    fontSize: 56,
    marginBottom: Spacing.lg,
  },
  title: {
    color: NeonColors.primary,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    color: '#889bb5',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  button: {
    minWidth: 220,
  },
});
