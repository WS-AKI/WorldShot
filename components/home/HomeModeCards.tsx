import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { PressableScale } from '@/components/PressableScale';
import { COLORS, Spacing } from '@/constants/design';

export type RateItem = { sol: number; skr: number; name: string };

type Props = {
  rates: Record<string, RateItem>;
  tierKeys: Record<string, string>;
  onEntry: (modeKey: string) => void;
  onPractice: () => void;
  labels: {
    readyToBattle: string;
    entry: string;
    practiceMode: string;
    practiceTrial: string;
  };
  t: (key: string) => string;
};

export function HomeModeCards({
  rates,
  tierKeys,
  onEntry,
  onPractice,
  labels,
  t,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionTitle}>{labels.readyToBattle}</Text>
      {Object.keys(rates).map((k) => (
        <GlassCard key={k} style={styles.modeCard}>
          <PressableScale style={styles.modeCardInner} onPress={() => onEntry(k)}>
            <Text style={styles.modeTitle}>{t(tierKeys[k] ?? 'home.tierStreet')}</Text>
            <Text style={styles.modePrice}>{labels.entry}: {rates[k].sol} SOL</Text>
          </PressableScale>
        </GlassCard>
      ))}
      <GlassCard style={[styles.modeCard, styles.practiceCard]}>
        <PressableScale style={styles.modeCardInner} onPress={onPractice}>
          <Text style={styles.modeTitle}>{labels.practiceMode}</Text>
          <Text style={styles.modePrice}>{labels.practiceTrial}</Text>
        </PressableScale>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginVertical: 20 },
  sectionTitle: { color: COLORS.textDim, fontSize: 12, fontWeight: 'bold', marginBottom: 10 },
  modeCard: { marginBottom: 10 },
  modeCardInner: { padding: 20, borderRadius: 12 },
  practiceCard: { borderStyle: 'dashed', borderColor: COLORS.primary },
  modeTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  modePrice: { color: COLORS.primary, fontSize: 12, marginTop: 5 },
});
