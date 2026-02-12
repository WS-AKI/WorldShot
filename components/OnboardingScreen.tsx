import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Dimensions,
  FlatList,
  ListRenderItem,
} from 'react-native';
import { useLocale } from '@/contexts/locale-context';
import { NeonColors } from '@/constants/theme';
import { COLORS, Spacing, Radius } from '@/constants/design';
import { PressableScale } from '@/components/PressableScale';
import { NeonButton } from '@/components/ui/NeonButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Slide = { key: string; titleKey: string; bodyKey: string; icon: string };

const SLIDES: Slide[] = [
  { key: '1', titleKey: 'onboarding.title1', bodyKey: 'onboarding.body1', icon: '📷' },
  { key: '2', titleKey: 'onboarding.title2', bodyKey: 'onboarding.body2', icon: '⚔️' },
  { key: '3', titleKey: 'onboarding.title3', bodyKey: 'onboarding.body3', icon: '⚖️' },
];

type Props = {
  onComplete: () => void;
  /** 最後のスライドで「Connect Wallet」を押したときに呼ぶ。未指定なら onComplete のみ */
  onConnectWallet?: () => void | Promise<unknown>;
};

export function OnboardingScreen({ onComplete, onConnectWallet }: Props) {
  const { t } = useLocale();
  const [index, setIndex] = useState(0);

  const onSkip = () => {
    onComplete();
  };

  const onNext = () => {
    if (index < SLIDES.length - 1) {
      setIndex(index + 1);
    } else {
      onComplete();
    }
  };

  const onConnectWalletPress = async () => {
    onComplete();
    if (onConnectWallet) {
      try {
        await onConnectWallet();
      } catch {
        // 接続失敗してもオンボーディングは閉じたまま
      }
    }
  };

  const isLastSlide = index === SLIDES.length - 1;

  const renderSlide: ListRenderItem<Slide> = ({ item }) => (
    <View style={styles.slide}>
      <Text style={styles.icon}>{item.icon}</Text>
      <Text style={styles.title}>{t(item.titleKey)}</Text>
      <Text style={styles.body}>{t(item.bodyKey)}</Text>
      {item.key === '3' && (
        <Text style={styles.judgeHint}>{t('onboarding.judgeHint')}</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={SLIDES}
        renderItem={renderSlide}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH))}
      />
      <View style={styles.footer}>
        <View style={styles.pagination}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
        <View style={styles.buttons}>
          <PressableScale style={styles.skipBtn} onPress={onSkip}>
            <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
          </PressableScale>
          {isLastSlide && onConnectWallet ? (
            <NeonButton style={styles.primaryBtn} onPress={onConnectWalletPress}>
              {t('onboarding.connectWallet')}
            </NeonButton>
          ) : (
            <NeonButton style={styles.primaryBtn} onPress={onNext}>
              {isLastSlide ? t('onboarding.getStarted') : t('onboarding.next')}
            </NeonButton>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NeonColors.bg,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingHorizontal: Spacing.xl * 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    fontSize: 64,
    marginBottom: Spacing.xl,
  },
  title: {
    color: NeonColors.primary,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: Spacing.lg,
    letterSpacing: 0.5,
  },
  body: {
    color: COLORS.textDim,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  judgeHint: {
    marginTop: Spacing.lg,
    color: NeonColors.primary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    opacity: 0.95,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl + 24,
    paddingTop: Spacing.lg,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: Spacing.xl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    backgroundColor: NeonColors.primary,
    width: 24,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  skipBtn: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  skipText: {
    color: COLORS.textDim,
    fontSize: 16,
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.md,
    minHeight: 48,
  },
});
