import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSystemSettings } from '@/contexts/system-settings-context';
import { useWallet } from '@/contexts/wallet-context';
import { useLocale } from '@/contexts/locale-context';
import { getAdminStats, type AdminStatsRow } from '@/lib/supabase-admin';
import { getActiveBattlesForAdmin, getMyActiveBattles, debugForceBattleResult, type AdminBattleRow } from '@/lib/supabase-battles';
import { transferSkrToAddress } from '@/lib/solana-mwa';
import { GAME_SETTINGS, IS_DEMO_MODE } from '@/src/config/gameConfig';
import { debugResetAccount, debugForceEvolve, getMyMonsters, addEvolutionBadge, resetEvolutionBadges, type BadgeType } from '@/lib/supabase-monsters';
import { decrementProfileSkr } from '@/lib/supabase-profiles';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { useToast } from '@/components/ui/Toast';

const COLORS = {
  bg: '#050508',
  cardBg: '#12121a',
  primary: '#00f3ff',
  secondary: '#ff0055',
  success: '#00ff9d',
  gold: '#ffd700',
  text: '#ffffff',
  textDim: '#889bb5',
  border: '#2a2a35',
};

export default function AdminScreen() {
  const router = useRouter();
  const { t } = useLocale();
  const toast = useToast();
  const { loading: settingsLoading } = useSystemSettings();
  const { walletAddress, skrBalance, setSkrBalance } = useWallet();
  const [stats, setStats] = useState<AdminStatsRow | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [activeBattles, setActiveBattles] = useState<AdminBattleRow[]>([]);
  const [battlesLoading, setBattlesLoading] = useState(false);
  const [airdropAddress, setAirdropAddress] = useState('');
  const [airdropAmount, setAirdropAmount] = useState('');
  const [airdropLoading, setAirdropLoading] = useState(false);
  const [debugResetLoading, setDebugResetLoading] = useState(false);
  const [debugEvolveLoading, setDebugEvolveLoading] = useState(false);
  const [myActiveBattleId, setMyActiveBattleId] = useState<string | null>(null);
  const [debugBattleLoading, setDebugBattleLoading] = useState<'win' | 'lose' | null>(null);
  const [debugBadgeLoading, setDebugBadgeLoading] = useState<BadgeType | 'reset' | null>(null);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    const data = await getAdminStats();
    setStats(data ?? null);
    setStatsLoading(false);
  }, []);

  const loadActiveBattles = useCallback(async () => {
    setBattlesLoading(true);
    const list = await getActiveBattlesForAdmin();
    setActiveBattles(list);
    setBattlesLoading(false);
  }, []);

  React.useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadActiveBattles();
  }, [loadActiveBattles]);

  useEffect(() => {
    if (!walletAddress?.trim()) {
      setMyActiveBattleId(null);
      return;
    }
    getMyActiveBattles(walletAddress).then((list) => {
      const first = list[0];
      setMyActiveBattleId(first?.id ?? null);
    });
  }, [walletAddress]);

  const onWithdrawRevenue = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Withdraw: 将来実装
    Alert.alert(t('admin.alertTreasurySweep'), t('admin.alertTreasurySweepMessage'));
    setWithdrawing(false);
  };

  const onAirdropSkr = async () => {
    const addr = airdropAddress.trim();
    const amount = Math.floor(Number(airdropAmount));
    if (!addr) {
      toast.show(t('admin.alertAirdropAddressRequired'), { title: t('admin.alertError') });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.show(t('admin.alertAirdropAmountInvalid'), { title: t('admin.alertError') });
      return;
    }
    setAirdropLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const signature = await transferSkrToAddress(addr, amount);
      toast.show(t('admin.alertAirdropSuccessMessage', { amount: String(amount), tx: signature.slice(0, 16) }), {
        title: t('admin.alertAirdropSuccess'),
      });
      setAirdropAddress('');
      setAirdropAmount('');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      toast.show(msg, { title: t('admin.alertAirdropFailed') });
    } finally {
      setAirdropLoading(false);
    }
  };

  const onDebugResetMonsters = () => {
    if (!walletAddress?.trim()) {
      toast.show('Connect wallet first.', { title: t('admin.alertError') ?? 'Error' });
      return;
    }
    Alert.alert(
      t('admin.debugResetTitle'),
      t('admin.debugResetMessage'),
      [
        { text: t('common.cancel') ?? 'Cancel', style: 'cancel' },
        {
          text: t('admin.debugResetConfirm'),
          style: 'destructive',
          onPress: async () => {
            setDebugResetLoading(true);
            const ok = await debugResetAccount(walletAddress);
            setDebugResetLoading(false);
            if (ok) {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              toast.show('All monsters deleted! You can try First Pull Free again.', { title: 'Debug' });
            } else {
              toast.show('Failed to delete monsters.', { title: t('admin.alertError') ?? 'Error' });
            }
          },
        },
      ]
    );
  };

  const onDebugForceEvolve = async (style: 'COOL' | 'CUTE') => {
    if (!walletAddress?.trim()) {
      toast.show('Connect wallet first.', { title: t('admin.alertError') ?? 'Error' });
      return;
    }
    const cost = GAME_SETTINGS.evolution_cost;
    const skipValidation = IS_DEMO_MODE;
    if (!skipValidation && skrBalance < cost) {
      toast.show(`${cost} SKR required to evolve. You have ${skrBalance} SKR.`, { title: t('admin.alertError') ?? 'Error' });
      return;
    }
    setDebugEvolveLoading(true);
    try {
      const list = await getMyMonsters(walletAddress);
      const partner = list[0];
      if (!partner) {
        toast.show('No partner monster. Summon one first.', { title: t('admin.alertError') ?? 'Error' });
        return;
      }
      const status = (partner.status ?? 'EGG') as string;
      if (status === 'ADULT') {
        toast.show('Already fully evolved.', { title: 'Debug' });
        return;
      }
      if (!skipValidation && cost > 0) {
        const deducted = await decrementProfileSkr(walletAddress, cost);
        if (!deducted) {
          toast.show('Failed to deduct evolution cost.', { title: t('admin.alertError') ?? 'Error' });
          return;
        }
        setSkrBalance((prev: number) => prev - cost);
      }
      const ok = await debugForceEvolve(partner.id, status, partner.name ?? null, style);
      if (ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const nextStage = status === 'EGG' ? 'BABY' : 'ADULT';
        toast.show(`Evolved to ${style} ${nextStage}!${cost > 0 && !skipValidation ? ` (-${cost} SKR)` : ''}`, { title: 'Debug' });
      } else {
        toast.show('Failed to evolve.', { title: t('admin.alertError') ?? 'Error' });
      }
    } finally {
      setDebugEvolveLoading(false);
    }
  };

  const onDebugForceWin = async () => {
    if (!myActiveBattleId) return;
    setDebugBattleLoading('win');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const ok = await debugForceBattleResult(myActiveBattleId, 'WIN');
    setDebugBattleLoading(null);
    if (ok) {
      toast.show('Battle Force Finished!', { title: 'Debug' });
      setMyActiveBattleId(null);
    } else {
      toast.show('Failed to force finish.', { title: t('admin.alertError') ?? 'Error' });
    }
  };

  const onDebugForceLose = async () => {
    if (!myActiveBattleId) return;
    setDebugBattleLoading('lose');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const ok = await debugForceBattleResult(myActiveBattleId, 'LOSE');
    setDebugBattleLoading(null);
    if (ok) {
      toast.show('Battle Force Finished!', { title: 'Debug' });
      setMyActiveBattleId(null);
    } else {
      toast.show('Failed to force finish.', { title: t('admin.alertError') ?? 'Error' });
    }
  };

  const onDebugAddBadge = async (badgeType: BadgeType) => {
    if (!walletAddress?.trim()) {
      toast.show('Connect wallet first.', { title: t('admin.alertError') ?? 'Error' });
      return;
    }
    setDebugBadgeLoading(badgeType);
    try {
      const list = await getMyMonsters(walletAddress);
      const partner = list[0];
      if (!partner) {
        toast.show('No partner monster. Summon one first.', { title: t('admin.alertError') ?? 'Error' });
        return;
      }
      const ok = await addEvolutionBadge(partner.id, badgeType);
      if (ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const current = partner.evolution_badges ?? { normal: 0, silver: 0, gold: 0 };
        const next = (current[badgeType] ?? 0) + 1;
        toast.show(`${badgeType.toUpperCase()} badge added! (${badgeType}: ${next})`, { title: 'Debug Badge' });
      } else {
        toast.show('Failed to add badge.', { title: t('admin.alertError') ?? 'Error' });
      }
    } finally {
      setDebugBadgeLoading(null);
    }
  };

  const onDebugResetBadges = async () => {
    if (!walletAddress?.trim()) {
      toast.show('Connect wallet first.', { title: t('admin.alertError') ?? 'Error' });
      return;
    }
    setDebugBadgeLoading('reset');
    try {
      const list = await getMyMonsters(walletAddress);
      const partner = list[0];
      if (!partner) {
        toast.show('No partner monster.', { title: t('admin.alertError') ?? 'Error' });
        return;
      }
      const ok = await resetEvolutionBadges(partner.id);
      if (ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.show('All badges reset to 0.', { title: 'Debug Badge' });
      } else {
        toast.show('Failed to reset badges.', { title: t('admin.alertError') ?? 'Error' });
      }
    } finally {
      setDebugBadgeLoading(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.subtitle')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('admin.airdropTitle')}</Text>
          <Text style={styles.injectHint}>{t('admin.airdropHint')}</Text>
          <TextInput
            style={styles.airdropInput}
            placeholder={t('admin.airdropAddressPlaceholder')}
            placeholderTextColor={COLORS.textDim}
            value={airdropAddress}
            onChangeText={setAirdropAddress}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.airdropInput}
            placeholder={t('admin.airdropAmountPlaceholder')}
            placeholderTextColor={COLORS.textDim}
            value={airdropAmount}
            onChangeText={setAirdropAmount}
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.airdropBtn, airdropLoading && styles.injectBtnDisabled]}
            onPress={onAirdropSkr}
            disabled={airdropLoading}
            activeOpacity={0.8}
          >
            <Text style={styles.injectBtnText}>
              {airdropLoading ? t('admin.airdropSending') : t('admin.airdropBtn')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('admin.kpiTitle')}</Text>
          {statsLoading ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 20 }} />
          ) : (
            <>
              <View style={styles.kpiRow}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{t('admin.treasurySol')}</Text>
                  <Text style={styles.kpiValue}>{stats ? Number(stats.total_revenue_sol).toFixed(4) : '0'}</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{t('admin.treasurySkr')}</Text>
                  <Text style={styles.kpiValue}>{stats ? Number(stats.total_revenue_skr ?? 0).toLocaleString() : '0'}</Text>
                </View>
              </View>
              <View style={styles.kpiRow}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{t('admin.activeBattles')}</Text>
                  <Text style={styles.kpiValue}>{stats?.active_battles ?? 0}</Text>
                </View>
              </View>
            </>
          )}
          {stats && (
            <Text style={styles.kpiSub}>{t('admin.totalBattles')}: {String(stats.battles_count)}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('admin.debugActions')}</Text>
          <GlassCard style={styles.debugCard}>
            <NeonButton
              style={[styles.debugResetBtn, debugResetLoading && styles.debugBtnDisabled]}
              onPress={onDebugResetMonsters}
              disabled={debugResetLoading}
            >
              <Text style={styles.debugResetBtnText}>
                {debugResetLoading ? 'Deleting...' : '🔴 Reset Monsters (Delete All)'}
              </Text>
            </NeonButton>
            <View style={styles.evolveRow}>
              <Text style={styles.evolveCostLabel}>
                Cost: {GAME_SETTINGS.evolution_cost} SKR{IS_DEMO_MODE ? ' (Demo: validation skipped)' : ''}
              </Text>
              <NeonButton
                style={[styles.debugEvolveCoolBtn, debugEvolveLoading && styles.debugBtnDisabled]}
                onPress={() => onDebugForceEvolve('COOL')}
                disabled={debugEvolveLoading}
              >
                <Text style={styles.debugEvolveCoolBtnText}>
                  {debugEvolveLoading ? '...' : '😎 Evolve (COOL)'}
                </Text>
              </NeonButton>
              <NeonButton
                style={[styles.debugEvolveCuteBtn, debugEvolveLoading && styles.debugBtnDisabled]}
                onPress={() => onDebugForceEvolve('CUTE')}
                disabled={debugEvolveLoading}
              >
                <Text style={styles.debugEvolveCuteBtnText}>
                  {debugEvolveLoading ? '...' : '🥰 Evolve (CUTE)'}
                </Text>
              </NeonButton>
            </View>
          </GlassCard>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('admin.debugAddBadgeTitle')}</Text>
          <GlassCard style={styles.debugCard}>
            <View style={styles.evolveRow}>
              <NeonButton
                style={[styles.debugEvolveCoolBtn, debugBadgeLoading === 'normal' && styles.debugBtnDisabled]}
                onPress={() => onDebugAddBadge('normal')}
                disabled={debugBadgeLoading != null}
              >
                <Text style={styles.debugEvolveCoolBtnText}>
                  {debugBadgeLoading === 'normal' ? '...' : '⬜ ' + t('admin.debugAddBadgeNormal')}
                </Text>
              </NeonButton>
              <NeonButton
                style={[styles.debugEvolveCoolBtn, debugBadgeLoading === 'silver' && styles.debugBtnDisabled]}
                onPress={() => onDebugAddBadge('silver')}
                disabled={debugBadgeLoading != null}
              >
                <Text style={styles.debugEvolveCoolBtnText}>
                  {debugBadgeLoading === 'silver' ? '...' : '🥈 ' + t('admin.debugAddBadgeSilver')}
                </Text>
              </NeonButton>
              <NeonButton
                style={[styles.debugEvolveCoolBtn, debugBadgeLoading === 'gold' && styles.debugBtnDisabled]}
                onPress={() => onDebugAddBadge('gold')}
                disabled={debugBadgeLoading != null}
              >
                <Text style={styles.debugEvolveCoolBtnText}>
                  {debugBadgeLoading === 'gold' ? '...' : '🥇 ' + t('admin.debugAddBadgeGold')}
                </Text>
              </NeonButton>
            </View>
            <NeonButton
              style={[styles.debugResetBtn, debugBadgeLoading === 'reset' && styles.debugBtnDisabled]}
              onPress={onDebugResetBadges}
              disabled={debugBadgeLoading != null}
            >
              <Text style={styles.debugResetBtnText}>
                {debugBadgeLoading === 'reset' ? '...' : '🔄 ' + t('admin.debugResetBadgesTitle')}
              </Text>
            </NeonButton>
          </GlassCard>
        </View>

        {myActiveBattleId != null && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⚔️ Battle Debug</Text>
            <GlassCard style={styles.debugCard}>
              <NeonButton
                style={[styles.debugForceWinBtn, debugBattleLoading && styles.debugBtnDisabled]}
                onPress={onDebugForceWin}
                disabled={debugBattleLoading != null}
              >
                <Text style={styles.debugForceWinBtnText}>
                  {debugBattleLoading === 'win' ? 'Finishing...' : '🏆 Force WIN'}
                </Text>
              </NeonButton>
              <NeonButton
                style={[styles.debugForceLoseBtn, debugBattleLoading && styles.debugBtnDisabled]}
                onPress={onDebugForceLose}
                disabled={debugBattleLoading != null}
              >
                <Text style={styles.debugForceLoseBtnText}>
                  {debugBattleLoading === 'lose' ? 'Finishing...' : '💀 Force LOSE'}
                </Text>
              </NeonButton>
            </GlassCard>
          </View>
        )}

        {__DEV__ && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>演出テスト</Text>
            <TouchableOpacity
              style={styles.cutsceneTestBtn}
              onPress={() => router.push('/cutscene-test')}
              activeOpacity={0.8}
            >
              <Text style={styles.cutsceneTestBtnText}>演出テスト画面を開く</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('admin.withdrawTitle')}</Text>
          <TouchableOpacity
            style={styles.withdrawBtn}
            onPress={() => {
              setWithdrawing(true);
              onWithdrawRevenue();
            }}
            disabled={withdrawing}
            activeOpacity={0.8}
          >
            <Text style={styles.withdrawBtnText}>{t('admin.withdrawBtn')}</Text>
          </TouchableOpacity>
          <Text style={styles.withdrawNote}>{t('admin.withdrawNote')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: 20, paddingTop: 12, borderBottomWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.gold, fontSize: 24, fontWeight: '900' },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 100 },
  section: { marginBottom: 24 },
  sectionTitle: { color: COLORS.primary, fontSize: 14, fontWeight: 'bold', marginBottom: 10 },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { color: COLORS.textDim, fontSize: 11, marginBottom: 4 },
  kpiValue: { color: COLORS.primary, fontSize: 20, fontWeight: '900' },
  kpiSub: { color: COLORS.textDim, fontSize: 12, marginTop: 8 },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  controlLabel: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  maintenanceBadge: { color: COLORS.gold, fontSize: 12, marginTop: 8, fontWeight: 'bold' },
  withdrawBtn: {
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  withdrawBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  withdrawNote: { color: COLORS.textDim, fontSize: 11, marginTop: 8 },
  injectHint: { color: COLORS.textDim, fontSize: 11, marginBottom: 12 },
  injectEmpty: { color: COLORS.textDim, fontSize: 13, fontStyle: 'italic' },
  battleRow: {
    backgroundColor: COLORS.cardBg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  battleRowId: { color: COLORS.textDim, fontSize: 10, marginBottom: 4 },
  battleRowMeta: { color: COLORS.text, fontSize: 12, marginBottom: 8 },
  generateDummyBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  fillBotBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  injectBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  injectBtnDisabled: { opacity: 0.6 },
  injectBtnText: { color: '#000', fontWeight: 'bold', fontSize: 12 },
  airdropInput: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 10,
  },
  airdropBtn: {
    backgroundColor: COLORS.gold,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  debugCard: { padding: 16, gap: 12 },
  debugResetBtn: {
    backgroundColor: '#8b0000',
    borderColor: '#ff4444',
    borderWidth: 1,
    paddingVertical: 14,
  },
  debugResetBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  evolveRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  evolveCostLabel: {
    width: '100%',
    color: COLORS.textDim,
    fontSize: 12,
    marginBottom: 6,
  },
  debugEvolveCoolBtn: {
    flex: 1,
    backgroundColor: 'rgba(0, 180, 255, 0.2)',
    borderColor: '#00B4FF',
    borderWidth: 1,
    paddingVertical: 14,
  },
  debugEvolveCoolBtnText: { color: '#00B4FF', fontWeight: 'bold', fontSize: 13 },
  debugEvolveCuteBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 150, 180, 0.25)',
    borderColor: '#FF96B4',
    borderWidth: 1,
    paddingVertical: 14,
  },
  debugEvolveCuteBtnText: { color: '#FF96B4', fontWeight: 'bold', fontSize: 13 },
  debugForceWinBtn: { backgroundColor: 'rgba(0,255,157,0.25)', borderColor: COLORS.success, borderWidth: 1, paddingVertical: 14 },
  debugForceWinBtnText: { color: COLORS.success, fontWeight: 'bold', fontSize: 14 },
  debugForceLoseBtn: { backgroundColor: 'rgba(100,100,100,0.4)', borderColor: COLORS.secondary, borderWidth: 1, paddingVertical: 14 },
  debugForceLoseBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: 14 },
  debugBtnDisabled: { opacity: 0.6 },
  cutsceneTestBtn: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cutsceneTestBtnText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 14 },
});
