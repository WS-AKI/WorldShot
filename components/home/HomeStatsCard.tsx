import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { COLORS, Spacing } from '@/constants/design';

export type ShooterJudgeStats = {
  shooter: { wins: number; battles: number; rate: number; rank: string };
  judge: { correct: number; total: number; rate: number; rank: string };
};

type Props = {
  stats: ShooterJudgeStats;
  labels: {
    shooterRank: string;
    judgeRank: string;
    winRate: string;
    accuracy: string;
  };
};

export function HomeStatsCard({ stats, labels }: Props) {
  return (
    <GlassCard style={styles.container}>
      <View style={styles.statBlock}>
        <Text style={styles.statLabel}>{labels.shooterRank}</Text>
        <Text style={[styles.statRank, { color: COLORS.primary }]}>{stats.shooter.rank}</Text>
        <Text style={styles.statRate}>{labels.winRate}: {stats.shooter.rate}%</Text>
        <View style={styles.statBarBg}>
          <View style={[styles.statBarFill, { width: `${stats.shooter.rate}%`, backgroundColor: COLORS.primary }]} />
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.statBlock}>
        <Text style={styles.statLabel}>{labels.judgeRank}</Text>
        <Text style={[styles.statRank, { color: COLORS.success }]}>{stats.judge.rank}</Text>
        <Text style={styles.statRate}>{labels.accuracy}: {stats.judge.rate}%</Text>
        <View style={styles.statBarBg}>
          <View style={[styles.statBarFill, { width: `${stats.judge.rate}%`, backgroundColor: COLORS.success }]} />
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', padding: Spacing.lg },
  statBlock: { flex: 1, alignItems: 'center' },
  divider: { width: 1, backgroundColor: COLORS.border, marginHorizontal: 10 },
  statLabel: { color: COLORS.textDim, fontSize: 10, fontWeight: 'bold', marginBottom: 5 },
  statRank: { fontSize: 32, fontWeight: '900', fontStyle: 'italic' },
  statRate: { color: COLORS.text, fontSize: 12, marginTop: 5 },
  statBarBg: { width: '80%', height: 4, backgroundColor: '#333', marginTop: 5, borderRadius: 2 },
  statBarFill: { height: '100%', borderRadius: 2 },
});
