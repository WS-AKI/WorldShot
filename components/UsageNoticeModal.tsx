import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  View,
  Pressable,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { COLORS, Spacing, Radius } from '@/constants/design';
import { NeonButton } from '@/components/ui/NeonButton';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/legal';
import { useLocale } from '@/contexts/locale-context';

type Props = {
  visible: boolean;
  onAccept: () => void;
};

export function UsageNoticeModal({ visible, onAccept }: Props) {
  const { width: winWidth } = useWindowDimensions();
  const { t } = useLocale();
  const contentWidth = Math.min(winWidth - Spacing.xl * 2, 400);

  const openPrivacy = () => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL);
  const openTerms = () => WebBrowser.openBrowserAsync(TERMS_URL);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onAccept}
    >
      <Pressable style={styles.backdrop} onPress={onAccept}>
        <Pressable style={[styles.box, { width: contentWidth }]} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{t('usageNotice.title')}</Text>
          <Text style={styles.body}>{t('usageNotice.body')}</Text>
          <View style={styles.consentRow}>
            <Text style={styles.consentText}>{t('usageNotice.consentPrefix')} </Text>
            <TouchableOpacity onPress={openPrivacy} activeOpacity={0.8}>
              <Text style={styles.inlineLinkText}>{t('legal.privacyPolicy')}</Text>
            </TouchableOpacity>
            <Text style={styles.consentText}> {t('usageNotice.consentAnd')} </Text>
            <TouchableOpacity onPress={openTerms} activeOpacity={0.8}>
              <Text style={styles.inlineLinkText}>{t('legal.termsOfService')}</Text>
            </TouchableOpacity>
            <Text style={styles.consentText}>{t('usageNotice.consentSuffix')}</Text>
          </View>
          <NeonButton onPress={onAccept} style={styles.button}>
            <Text style={styles.buttonText}>{t('usageNotice.accept')}</Text>
          </NeonButton>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  box: {
    backgroundColor: COLORS.cardBg,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  body: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: Spacing.md,
    textAlign: 'left',
  },
  consentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  consentText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 20,
  },
  inlineLinkText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  button: { alignSelf: 'center' },
  buttonText: { color: '#000', fontWeight: '800', fontSize: 14 },
});
