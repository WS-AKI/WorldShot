import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { PressableScale } from '@/components/PressableScale';
import { NeonColors } from '@/constants/theme';
import { Spacing, MIN_TAP_SIZE, Radius } from '@/constants/design';

export type WalletErrorKind = 'not_available' | 'rejected' | 'no_account' | 'generic';

type Props = {
  visible: boolean;
  /** エラー種別に応じたメッセージは内部で補完。ここで上書きも可能 */
  message?: string | null;
  kind?: WalletErrorKind;
  onRetry: () => void;
  onClose: () => void;
  /** 多言語用。未指定時は日本語のデフォルトを使用 */
  copy?: {
    title: string;
    hint: string;
    retry: string;
    close: string;
  };
};

const DEFAULT_COPY = {
  title: 'Could not connect to wallet',
  hint: 'Open a wallet app such as Phantom and approve the connection request from WorldShot. If you do not have a wallet installed, install a Solana-compatible wallet and try again.',
  retry: 'Reconnect',
  close: 'Close',
};

const MWA_NOT_AVAILABLE_HINT =
  'WorldShot integrates Solana Mobile Wallet Adapter (MWA) for native in-app signing — no browser extension needed.\n\nOn Saga / Seeker: tap "Reconnect" and approve the request in Phantom or any MWA-compatible wallet.\n\nOn other devices: use Practice Mode to explore the app.';

/**
 * ウォレット未検出・接続拒否時に表示するモーダル。
 * ユーザーに「Phantom 等を開いてください」と誘導し、再接続を促す。
 */
export function WalletErrorModal({
  visible,
  message,
  kind = 'generic',
  onRetry,
  onClose,
  copy: copyProp,
}: Props) {
  const copy = copyProp ?? (kind === 'not_available'
    ? { ...DEFAULT_COPY, title: 'Solana Mobile Wallet Adapter (MWA)' }
    : DEFAULT_COPY);

  const handleClose = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // ignore
    }
    onClose();
  };

  const handleRetry = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // ignore
    }
    onClose();
    onRetry();
  };

  const displayMessage = message ?? (kind === 'not_available' ? MWA_NOT_AVAILABLE_HINT : copy.hint);

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <GlassCard style={styles.card}>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.message}>{displayMessage}</Text>
          <View style={styles.actions}>
            <NeonButton onPress={handleRetry} style={styles.retryBtn}>
              {copy.retry}
            </NeonButton>
            <View style={styles.spacer} />
            <PressableScale
              onPress={handleClose}
              style={styles.closeBtn}
              accessibilityRole="button"
            >
              <Text style={styles.closeBtnText}>{copy.close}</Text>
            </PressableScale>
          </View>
        </GlassCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: Spacing.xl,
  },
  title: {
    color: NeonColors.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  message: {
    color: NeonColors.textDim,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  retryBtn: {
    minWidth: 120,
    minHeight: MIN_TAP_SIZE,
  },
  spacer: {
    width: Spacing.md,
  },
  closeBtn: {
    minWidth: 100,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: Spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(42,42,53,0.8)',
  },
  closeBtnText: {
    color: NeonColors.text,
    fontSize: 16,
    fontWeight: '600',
  },
});
