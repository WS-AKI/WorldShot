import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Screen } from '@/components/ui/Screen';
import { NeonButton } from '@/components/ui/NeonButton';
import { useLocale } from '@/contexts/locale-context';
import { useToast } from '@/components/ui/Toast';
import { COLORS, Radius, Spacing } from '@/constants/design';
import {
  getFeedbackMessages,
  saveFeedbackMessage,
  type FeedbackCategory,
  type FeedbackMessage,
} from '@/lib/help-feedback';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/legal';
import { ExternalLink } from '@/components/external-link';

const MAX_CHARS = 300;

function formatLocalDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function HelpFeedbackScreen() {
  const { t } = useLocale();
  const toast = useToast();
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('question');
  const [draft, setDraft] = useState('');

  const loadMessages = useCallback(async () => {
    const list = await getFeedbackMessages();
    setMessages(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMessages();
    }, [loadMessages])
  );

  const faqItems = useMemo(
    () => [
      { q: t('helpFeedback.faqHowToStartQ'), a: t('helpFeedback.faqHowToStartA') },
      { q: t('helpFeedback.faqWalletQ'), a: t('helpFeedback.faqWalletA') },
      { q: t('helpFeedback.faqRewardsQ'), a: t('helpFeedback.faqRewardsA') },
      { q: t('helpFeedback.faqViewMessagesQ'), a: t('helpFeedback.faqViewMessagesA') },
    ],
    [t]
  );

  const remaining = Math.max(0, MAX_CHARS - draft.length);
  const canSend = draft.trim().length >= 8 && !loading;

  const onSend = async () => {
    if (!canSend) return;
    setLoading(true);
    try {
      await saveFeedbackMessage({ category, message: draft });
      setDraft('');
      await loadMessages();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.show(t('helpFeedback.sentSub'), { title: t('helpFeedback.sentTitle') });
    } catch {
      toast.show(t('helpFeedback.sendFailedSub'), { title: t('common.error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('helpFeedback.title') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <Text style={styles.title}>{t('helpFeedback.title')}</Text>
          <Text style={styles.subtitle}>{t('helpFeedback.subtitle')}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('helpFeedback.legalTitle')}</Text>
          <View style={styles.legalRow}>
            <ExternalLink href={PRIVACY_POLICY_URL} style={styles.legalLink}>
              <Text style={styles.legalLinkText}>{t('helpFeedback.privacyPolicyLink')}</Text>
            </ExternalLink>
            <ExternalLink href={TERMS_URL} style={styles.legalLink}>
              <Text style={styles.legalLinkText}>{t('helpFeedback.termsLink')}</Text>
            </ExternalLink>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('helpFeedback.faqTitle')}</Text>
          {faqItems.map((item, idx) => (
            <View key={`${item.q}_${idx}`} style={styles.faqCard}>
              <Text style={styles.faqQ}>Q. {item.q}</Text>
              <Text style={styles.faqA}>A. {item.a}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('helpFeedback.sendTitle')}</Text>
          <Text style={styles.helperText}>{t('helpFeedback.sendSub')}</Text>
          <View style={styles.categoryRow}>
            {(['question', 'idea', 'bug'] as FeedbackCategory[]).map((item) => {
              const isActive = category === item;
              const labelKey =
                item === 'question'
                  ? 'helpFeedback.categoryQuestion'
                  : item === 'idea'
                    ? 'helpFeedback.categoryIdea'
                    : 'helpFeedback.categoryBug';
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>
                    {t(labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={draft}
            onChangeText={(text) => setDraft(text.slice(0, MAX_CHARS))}
            placeholder={t('helpFeedback.inputPlaceholder')}
            placeholderTextColor={COLORS.textDim}
            multiline
            style={styles.input}
            textAlignVertical="top"
          />
          <Text style={styles.counter}>{t('helpFeedback.counter', { count: String(remaining) })}</Text>
          <NeonButton onPress={onSend} disabled={!canSend}>
            {loading ? t('common.loading') : t('helpFeedback.sendButton')}
          </NeonButton>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('helpFeedback.historyTitle')}</Text>
          <Text style={styles.helperText}>{t('helpFeedback.historySub')}</Text>
          {messages.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t('helpFeedback.noMessages')}</Text>
            </View>
          ) : (
            messages.map((item) => {
              const badgeLabel =
                item.category === 'bug'
                  ? t('helpFeedback.categoryBug')
                  : item.category === 'idea'
                    ? t('helpFeedback.categoryIdea')
                    : t('helpFeedback.categoryQuestion');
              return (
                <View key={item.id} style={styles.messageCard}>
                  <View style={styles.messageTopRow}>
                    <Text style={styles.messageBadge}>{badgeLabel}</Text>
                    <Text style={styles.messageDate}>{formatLocalDateTime(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.messageBody}>{item.message}</Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 120,
    gap: Spacing.lg,
  },
  headerCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.lg,
    backgroundColor: COLORS.cardBg,
    padding: Spacing.lg,
  },
  title: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: '900',
  },
  subtitle: {
    color: COLORS.textDim,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  legalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legalLink: { paddingVertical: 4 },
  legalLinkText: { color: COLORS.primary, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  helperText: {
    color: COLORS.textDim,
    fontSize: 12,
  },
  faqCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.md,
    backgroundColor: COLORS.cardBg,
    padding: Spacing.md,
    gap: 6,
  },
  faqQ: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  faqA: {
    color: COLORS.textDim,
    fontSize: 12,
    lineHeight: 18,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  categoryChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.full,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  categoryChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(0,243,255,0.14)',
  },
  categoryChipText: {
    color: COLORS.textDim,
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: COLORS.primary,
  },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    color: COLORS.text,
    backgroundColor: COLORS.cardBg,
    fontSize: 14,
    lineHeight: 20,
  },
  counter: {
    alignSelf: 'flex-end',
    color: COLORS.textDim,
    fontSize: 11,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.md,
    backgroundColor: COLORS.cardBg,
    padding: Spacing.md,
  },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 12,
  },
  messageCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: Radius.md,
    backgroundColor: COLORS.cardBg,
    padding: Spacing.md,
    gap: 8,
  },
  messageTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  messageBadge: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  messageDate: {
    color: COLORS.textDim,
    fontSize: 10,
  },
  messageBody: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
  },
});
