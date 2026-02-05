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
import { COLORS, Spacing, Radius } from '@/constants/design';
import { PressableScale } from '@/components/PressableScale';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Slide = { key: string; titleKey: string; bodyKey: string };

const SLIDES: Slide[] = [
  { key: '1', titleKey: 'onboarding.title1', bodyKey: 'onboarding.body1' },
  { key: '2', titleKey: 'onboarding.title2', bodyKey: 'onboarding.body2' },
];

type Props = {
  onComplete: () => void;
};

export function OnboardingScreen({ onComplete }: Props) {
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

  const renderSlide: ListRenderItem<Slide> = ({ item }) => (
    <View style={styles.slide}>
      <Text style={styles.title}>{t(item.titleKey)}</Text>
      <Text style={styles.body}>{t(item.bodyKey)}</Text>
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
          <PressableScale style={styles.primaryBtn} onPress={onNext}>
            <Text style={styles.primaryBtnText}>
              {index < SLIDES.length - 1 ? t('onboarding.next') : t('onboarding.getStarted')}
            </Text>
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingHorizontal: Spacing.xl * 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  body: {
    color: COLORS.textDim,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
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
    backgroundColor: COLORS.primary,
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
    backgroundColor: COLORS.primary,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  primaryBtnText: {
    color: '#000',
    fontWeight: '800',
    fontSize: 16,
  },
});
