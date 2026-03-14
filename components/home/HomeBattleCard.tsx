import { GlassCard } from '@/components/ui/GlassCard';
import { ObeliskFrame } from '@/components/ui/ObeliskFrame';
import { COLORS, Radius, Spacing } from '@/constants/design';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  myPhotoUri: string;
  myVotes: number;
  oppVotes: number;
  rivalRate: number | undefined;
  modeLabel: string;
  /** リアルマッチまたは Bot の相手写真。未指定時は ? プレースホルダー */
  opponentPhotoUrl?: string | null;
  /** true = 実在プレイヤーとマッチ、false = Bot 対戦 */
  isRealMatch?: boolean;
  /** true = 相手検索中でまだ相手写真が未確定 */
  isMatching?: boolean;
  labels: {
    battleInProgress: string;
    rivalRate: string;
    you: string;
    rival: string;
    firstTo15: string;
    matchingOpponent?: string;
  };
  /** リアルバトル時のみ表示。「Judge の投票でスコアが更新されます」など */
  votesFromJudgeLabel?: string | null;
};

export function HomeBattleCard({
  myPhotoUri,
  myVotes,
  oppVotes,
  rivalRate,
  modeLabel,
  opponentPhotoUrl,
  isRealMatch,
  isMatching = false,
  labels,
  votesFromJudgeLabel,
}: Props) {
  const safeOpponentPhotoUrl =
    opponentPhotoUrl && opponentPhotoUrl !== myPhotoUri ? opponentPhotoUrl : null;
  const showMatchingState = isMatching && !safeOpponentPhotoUrl;
  const matchBadgeText = showMatchingState ? 'MATCHING' : isRealMatch ? 'LIVE MATCH' : 'vs Bot';
  const safeMyVotes = Number(myVotes) || 0;
  const safeOppVotes = Number(oppVotes) || 0;
  const progressWidth = `${Math.min(100, Math.max(0, (safeMyVotes / 15) * 100))}%`;
  return (
    <GlassCard style={styles.card}>
      <View style={styles.matchHeader}>
        <Text style={styles.matchTitle}>{labels.battleInProgress}</Text>
        {isRealMatch !== undefined && (
          <View
            style={[
              styles.matchBadge,
              showMatchingState ? styles.matchBadgeMatching : isRealMatch ? styles.matchBadgeLive : styles.matchBadgeBot,
            ]}
          >
            <Text style={styles.matchBadgeText}>{matchBadgeText}</Text>
          </View>
        )}
        <Text style={styles.rivalRate}>{labels.rivalRate}: {rivalRate ?? 0}%</Text>
      </View>
      <Text style={styles.formationText}>{modeLabel}</Text>
      <View style={styles.scoreBoard}>
        <View style={styles.scoreBox}>
          <ObeliskFrame
            state={safeMyVotes >= safeOppVotes ? 'win' : 'active'}
            imageSource={myPhotoUri?.trim() ? { uri: myPhotoUri } : undefined}
            width={76}
            height={132}
            renderPlaceholder={myPhotoUri?.trim() ? undefined : () => (
              <View style={styles.obeliskPlaceholder}>
                <Text style={styles.oppPlaceholder}>—</Text>
              </View>
            )}
          />
          <Text style={styles.scoreNum}>{safeMyVotes}</Text>
          <Text style={styles.scoreLabel}>{labels.you}</Text>
        </View>
        <Text style={styles.vsText}>VS</Text>
        <View style={styles.scoreBox}>
          <ObeliskFrame
            state={safeOppVotes > safeMyVotes ? 'win' : 'active'}
            imageSource={safeOpponentPhotoUrl?.trim() ? { uri: safeOpponentPhotoUrl } : undefined}
            width={76}
            height={132}
            renderPlaceholder={() => (
              <View style={styles.obeliskPlaceholder}>
                <Text style={styles.oppPlaceholder}>{isMatching ? 'MATCHING...' : '...'}</Text>
              </View>
            )}
          />
          {showMatchingState && (
            <View style={styles.matchingPill}>
              <Text style={styles.matchingPillText}>{labels.matchingOpponent ?? 'MATCHING...'}</Text>
            </View>
          )}
          <Text style={styles.scoreNum}>{safeOppVotes}</Text>
          <Text style={styles.scoreLabel}>{labels.rival}</Text>
        </View>
      </View>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: progressWidth as import('react-native').DimensionValue }]} />
      </View>
      <Text style={styles.limitText}>{labels.firstTo15}</Text>
      {votesFromJudgeLabel ? (
        <Text style={styles.votesSourceText}>{votesFromJudgeLabel}</Text>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: Spacing.lg },
  matchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginBottom: 8, gap: 6 },
  matchTitle: { color: COLORS.primary, fontWeight: 'bold', fontSize: 12, letterSpacing: 1 },
  matchBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  matchBadgeLive: { backgroundColor: 'rgba(0,255,157,0.25)', borderWidth: 1, borderColor: COLORS.success },
  matchBadgeBot: { backgroundColor: 'rgba(136,155,181,0.2)', borderWidth: 1, borderColor: COLORS.textDim },
  matchBadgeMatching: { backgroundColor: 'rgba(0,243,255,0.18)', borderWidth: 1, borderColor: COLORS.primary },
  matchBadgeText: { color: COLORS.text, fontSize: 10, fontWeight: '700' },
  rivalRate: { color: COLORS.secondary, fontSize: 10 },
  formationText: { color: COLORS.textDim, fontSize: 11, marginBottom: 10, textAlign: 'center' },
  scoreBoard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18 },
  scoreBox: { alignItems: 'center', width: 100 },
  obeliskFrame: {
    width: 76,
    height: 132,
    borderRadius: Radius.lg,
    padding: 2,
    marginBottom: 6,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  obeliskInner: {
    flex: 1,
    borderRadius: Radius.lg - 2,
    overflow: 'hidden',
    backgroundColor: '#050509',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  obeliskImage: {
    width: '100%',
    height: '100%',
  },
  obeliskPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#14141f',
  },
  oppPlaceholder: { fontSize: 14, color: COLORS.textDim, fontWeight: '700', letterSpacing: 0.5 },
  matchingPill: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.55)',
    backgroundColor: 'rgba(0,243,255,0.15)',
  },
  matchingPillText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  scoreNum: { color: '#fff', fontSize: 24, fontWeight: '900' },
  scoreLabel: { color: COLORS.textDim, fontSize: 10 },
  vsText: { color: '#555', fontSize: 20, fontWeight: '900', fontStyle: 'italic' },
  progressBar: { width: '100%', height: 6, backgroundColor: '#333', borderRadius: 3, overflow: 'hidden' },
  progressFill: { backgroundColor: COLORS.primary, height: '100%' },
  limitText: { color: COLORS.textDim, fontSize: 10, textAlign: 'center', marginTop: 10 },
  votesSourceText: { color: COLORS.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 8, opacity: 1 },
});
