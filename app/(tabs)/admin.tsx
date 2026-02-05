import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useSystemSettings } from '@/contexts/system-settings-context';
import { useWallet } from '@/contexts/wallet-context';
import { useLocale } from '@/contexts/locale-context';
import { getAdminStats, type AdminStatsRow } from '@/lib/supabase-admin';
import { getActiveBattlesForAdmin, type AdminBattleRow } from '@/lib/supabase-battles';
import { transferSkrToAddress } from '@/lib/solana-mwa';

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
  const { t } = useLocale();
  const { isMaintenanceMode, setMaintenanceMode, loading: settingsLoading } = useSystemSettings();
  const { walletAddress } = useWallet();
  const [stats, setStats] = useState<AdminStatsRow | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [activeBattles, setActiveBattles] = useState<AdminBattleRow[]>([]);
  const [battlesLoading, setBattlesLoading] = useState(false);
  const [airdropAddress, setAirdropAddress] = useState('');
  const [airdropAmount, setAirdropAmount] = useState('');
  const [airdropLoading, setAirdropLoading] = useState(false);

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

  const onMaintenanceToggle = async (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = await setMaintenanceMode(value);
    if (!ok) Alert.alert(t('admin.alertError'), t('admin.alertMaintenanceFailed'));
  };

  const onWithdrawRevenue = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    console.log('Withdraw logic here');
    Alert.alert(t('admin.alertTreasurySweep'), t('admin.alertTreasurySweepMessage'));
    setWithdrawing(false);
  };

  const onAirdropSkr = async () => {
    const addr = airdropAddress.trim();
    const amount = Math.floor(Number(airdropAmount));
    if (!addr) {
      Alert.alert(t('admin.alertError'), t('admin.alertAirdropAddressRequired'));
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert(t('admin.alertError'), t('admin.alertAirdropAmountInvalid'));
      return;
    }
    setAirdropLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const signature = await transferSkrToAddress(addr, amount);
      Alert.alert(
        t('admin.alertAirdropSuccess'),
        t('admin.alertAirdropSuccessMessage', { amount: String(amount), tx: signature.slice(0, 16) })
      );
      setAirdropAddress('');
      setAirdropAmount('');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      Alert.alert(t('admin.alertAirdropFailed'), msg);
    } finally {
      setAirdropLoading(false);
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
          <Text style={styles.sectionTitle}>{t('admin.controlTitle')}</Text>
          <View style={styles.controlRow}>
            <Text style={styles.controlLabel}>{t('admin.maintenanceLabel')}</Text>
            <Switch
              value={isMaintenanceMode}
              onValueChange={onMaintenanceToggle}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
              thumbColor="#fff"
              disabled={settingsLoading}
            />
          </View>
          {isMaintenanceMode && (
            <Text style={styles.maintenanceBadge}>🔧 {t('admin.maintenanceActive')}</Text>
          )}
        </View>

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
});
