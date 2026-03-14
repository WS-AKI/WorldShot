import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Switch,
  Alert,
  Image,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useWallet } from '../../contexts/wallet-context';
import { useSolanaNetwork } from '../../contexts/solana-network-context';
import { useLocale, type LocaleCode } from '../../contexts/locale-context';
import { requestAirdrop } from '../../lib/solana-mwa';
import { GAME_RULES } from '@/src/constants/GameRules';
import { INITIAL_SKR_GRANT_AMOUNT } from '@/src/config/gameConfig';
import {
  getProfile,
  getTeam,
  getTeamMemberCount,
  createTeamAndJoinLeader,
  joinTeam,
  leaveTeam,
  incrementProfileSkr,
  decrementProfileSkr,
  claimDailyBonus,
  type ProfileRow,
  type ProfileRank,
} from '../../lib/supabase-profiles';
import {
  markSearchingExpiredAfter24h,
  getMySearchingBattles,
  cancelBattle,
  type SearchingBattleRow,
} from '../../lib/supabase-battles';
import { refundSOL, solToLamports } from '../../lib/refund-sol';
import { isRefundFailure } from '../../lib/refund-types';
import { OPERATOR_WALLET_ADDRESS } from '../../constants/admin';
import { PRIVACY_POLICY_URL, TERMS_URL } from '../../constants/legal';
import { ExternalLink } from '../../components/external-link';
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';
import { useWalletErrorModal } from '../../hooks/useWalletErrorModal';
import type { WalletErrorKind } from '../../components/WalletErrorModal';
import { Screen } from '../../components/ui/Screen';
import { GlassCard } from '../../components/ui/GlassCard';
import { NeonButton } from '../../components/ui/NeonButton';
import { SkeletonLine, SkeletonBlock } from '../../components/ui/Skeleton';
import { FadeInView } from '../../components/ui/FadeInView';
import { COLORS, Spacing, Radius } from '../../constants/design';
import { useToast } from '../../components/ui/Toast';
import { useRouter } from 'expo-router';
import { getShowDemoButtonLabels, setShowDemoButtonLabels } from '../../lib/demo-ui-prefs';

const RANK_I18N_KEYS: Record<ProfileRank, string> = {
  OBSERVER: 'profile.rankObserver',
  STREET: 'profile.rankStreet',
  STUDIO: 'profile.rankStudio',
  GALLERY: 'profile.rankGallery',
  ICON: 'profile.rankIcon',
};

const RANK_DETAILS: { id: string; label: string; conditionKey: string }[] = [
  { id: 'OBSERVER', label: 'OBSERVER', conditionKey: 'profile.rankConditionInitial' },
  { id: 'ROOKIE', label: 'ROOKIE', conditionKey: 'profile.rankConditionRookie' },
  { id: 'ELITE', label: 'ELITE', conditionKey: 'profile.rankConditionElite' },
  { id: 'MASTER', label: 'MASTER', conditionKey: 'profile.rankConditionMaster' },
  { id: 'ICON', label: 'ICON', conditionKey: 'profile.rankConditionIcon' },
];
// ProfileRank → rank ID for detail modal highlight
const RANK_TO_DETAIL_ID: Record<ProfileRank, string> = {
  OBSERVER: 'OBSERVER',
  STREET: 'ROOKIE',
  STUDIO: 'ELITE',
  GALLERY: 'MASTER',
  ICON: 'ICON',
};

function shortenAddress(addr: string | null): string {
  if (!addr || addr.length < 12) return addr ?? '—';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

// TODO: 本番では Supabase / オンチェーン履歴 API から実データを取得し txHistory 状態に格納すること
const TX_HISTORY: { id: string; date: string; action: string; amount: string }[] = [];

const LOCALE_OPTIONS: { code: LocaleCode; labelKey: string }[] = [
  { code: 'en', labelKey: 'settings.english' },
  { code: 'ja', labelKey: 'settings.japanese' },
  { code: 'th', labelKey: 'settings.thai' },
  { code: 'zh', labelKey: 'settings.chinese' },
  { code: 'ar', labelKey: 'settings.arabic' },
  { code: 'it', labelKey: 'settings.italian' },
  { code: 'fr', labelKey: 'settings.french' },
  { code: 'ko', labelKey: 'settings.korean' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { walletAddress, skrBalance, setSkrBalance, connectWallet: connectWalletCtx, disconnectWallet, refreshBalances } = useWallet();
  const { network, setNetwork, isDevnet, refreshTrigger } = useSolanaNetwork();
  const { locale, setLocale, t } = useLocale();
  const toast = useToast();
  const [airdropLoading, setAirdropLoading] = useState(false);
  const [airdropToast, setAirdropToast] = useState(false);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [teamName, setTeamName] = useState('');
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [joinModalVisible, setJoinModalVisible] = useState(false);
  const [joinTeamIdInput, setJoinTeamIdInput] = useState('');
  const [leavingTeam, setLeavingTeam] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);

  const mapWalletErrorKind = (msg: string | undefined): WalletErrorKind => {
    if (!msg) return 'generic';
    const m = msg.toLowerCase();
    if (m.includes('mwa module not available') || m.includes('native modules')) return 'not_available';
    if (m.includes('reject') || m.includes('cancel') || m.includes('denied') || m.includes('user')) return 'rejected';
    if (m.includes('no account')) return 'no_account';
    return 'generic';
  };

  const { showWalletError, walletErrorModal } = useWalletErrorModal(() => ({
    title: t('wallet.errorTitle'),
    hint: t('wallet.errorHint'),
    retry: t('wallet.retryConnect'),
    close: t('common.close'),
  }));
  const [rankModalVisible, setRankModalVisible] = useState(false);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [showDemoButtonLabels, setShowDemoButtonLabelsState] = useState(true);
  const [searchingBattles, setSearchingBattles] = useState<SearchingBattleRow[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [profileLoadError, setProfileLoadError] = useState(false);

  const loadProfile = React.useCallback(() => {
    if (!walletAddress?.trim()) {
      setProfile(null);
      setTeamName('');
      setMemberCount(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setProfileLoadError(false);
    getProfile(walletAddress)
      .then(async (p) => {
        if (!p) {
          const { upsertProfile } = await import('../../lib/supabase-profiles');
          await upsertProfile({ wallet_address: walletAddress });
          const created = await getProfile(walletAddress);
          setProfile(created ?? null);
          setTeamName('');
          setMemberCount(0);
          return;
        }
        setProfile(p);
        if (p.team_id != null && String(p.team_id).trim()) {
          getTeam(p.team_id).then((t) => t && setTeamName(t.name));
          getTeamMemberCount(p.team_id).then(setMemberCount);
        } else {
          setTeamName('');
          setMemberCount(0);
        }
      })
      .catch(() => setProfileLoadError(true))
      .finally(() => setLoading(false));
  }, [walletAddress]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (profile?.team_id == null || !String(profile.team_id).trim()) return;
    getTeamMemberCount(profile.team_id).then(setMemberCount);
  }, [profile?.team_id]);

  useEffect(() => {
    if (!walletAddress?.trim()) {
      setSearchingBattles([]);
      return;
    }
    markSearchingExpiredAfter24h().then((n) => {
      if (__DEV__ && n > 0) console.log('[Profile] marked', n, 'searching battles as expired');
    });
    getMySearchingBattles(walletAddress).then(setSearchingBattles);
  }, [walletAddress]);

  useEffect(() => {
    if (walletAddress?.trim() && refreshTrigger > 0) refreshBalances();
  }, [refreshTrigger, walletAddress, refreshBalances]);

  // ログインボーナス: Profile タブフォーカス時に1日1回（Judge で受け取っていなければここで）
  useFocusEffect(
    useCallback(() => {
      if (!walletAddress?.trim()) return;
      claimDailyBonus(walletAddress).then((r) => {
        if (r.claimed) {
          toast.show(t('dailyBonus.message'), { title: t('dailyBonus.title') });
          loadProfile();
        }
      });
    }, [walletAddress, toast, t, loadProfile])
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getShowDemoButtonLabels().then((visible) => {
        if (active) setShowDemoButtonLabelsState(visible);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const refreshSearchingBattles = () => {
    if (walletAddress?.trim()) getMySearchingBattles(walletAddress).then(setSearchingBattles);
  };

  const onCancelBattle = (battleId: string) => {
    Alert.alert(
      t('profile.cancelBattle'),
      t('profile.cancelBattleConfirm'),
      [
        { text: t('common.back'), style: 'cancel' },
        {
          text: t('profile.cancelBattle'),
          style: 'destructive',
          onPress: async () => {
            setCancellingId(battleId);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const ok = await cancelBattle(battleId);
            if (!ok) {
              setCancellingId(null);
              toast.show(t('profile.cancelFailed'), { title: t('common.error') });
              return;
            }
            const battle = searchingBattles.find((b) => b.id === battleId);
            const amountSol = battle?.amount_sol ?? 0;
            const recipientAddress = (battle?.creator_address ?? walletAddress ?? '').trim();
            if (amountSol > 0 && recipientAddress) {
              const refundResult = await refundSOL({
                battleId,
                amountLamports: solToLamports(amountSol),
                recipientAddress,
              });
              setCancellingId(null);
              if (isRefundFailure(refundResult)) {
                const msg = refundResult.error.message || t('profile.refundFailed');
                toast.show(msg, { title: t('profile.refundFailed') });
              } else {
                refreshSearchingBattles();
                toast.show(t('profile.cancelDoneWithRefund'), { title: t('profile.cancelDone') });
                return;
              }
            } else {
              setCancellingId(null);
            }
            refreshSearchingBattles();
            toast.show(t('profile.cancelDoneSub'), { title: t('profile.cancelDone') });
          },
        },
      ]
    );
  };

  const totalBattles = profile?.battles_count ?? 0;
  const wins = profile?.wins ?? 0;
  const winRate = totalBattles > 0 ? Math.round((wins / totalBattles) * 100) : 0;
  const rank: ProfileRank = profile?.rank ?? 'OBSERVER';
  const nextRankThreshold =
    rank === 'OBSERVER' ? 3 :
    rank === 'STREET' ? 10 :
    rank === 'STUDIO' ? 30 :
    rank === 'GALLERY' ? 100 :
    null;
  const winsToNextRank = nextRankThreshold == null ? 0 : Math.max(0, nextRankThreshold - wins);
  const rankProgressPct = nextRankThreshold == null ? 100 : Math.min(100, Math.round((wins / nextRankThreshold) * 100));

  const onCreateTeam = async () => {
    if (!walletAddress?.trim()) {
      toast.show(t('profile.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    const inputTeamName = teamName.trim();
    if (!inputTeamName) {
      toast.show(t('profile.enterTeamName'), { title: t('common.error') });
      return;
    }
    const fee = GAME_RULES.TEAM_CREATION_FEE;
    if (skrBalance < fee) {
      toast.show(t('profile.teamCreationFee', { fee: String(fee), current: String(skrBalance) }), { title: t('profile.insufficientBalance') });
      return;
    }
    
    setCreatingTeam(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      // 1. Create team (INSERT) + add creator as leader (UPDATE profiles.team_id)
      const res = await createTeamAndJoinLeader(inputTeamName, walletAddress);
      if (!res) {
        setCreatingTeam(false);
        toast.show(t('profile.teamCreateFailed'), { title: t('common.error') });
        return;
      }

      // 2. Deduct SKR + pool fee to operator wallet
      setSkrBalance((prev) => prev - fee);
      await incrementProfileSkr(OPERATOR_WALLET_ADDRESS, fee);

      // 3. Refresh profile for team_id, team name, member count
      const p = await getProfile(walletAddress);
      setProfile(p ?? null);
      if (p?.team_id) {
        const team = await getTeam(p.team_id);
        if (team) setTeamName(team.name);
        const count = await getTeamMemberCount(p.team_id);
        setMemberCount(count);
      }

      toast.show(t('profile.teamCreated', { name: inputTeamName, fee: String(fee) }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('profile.teamCreateFailed');
      toast.show(msg, { title: t('common.error') });
    } finally {
      setCreatingTeam(false);
    }
  };

  const openJoinModal = () => {
    setJoinTeamIdInput('');
    setJoinModalVisible(true);
  };

  const onJoinTeamSubmit = async () => {
    const tid = joinTeamIdInput.trim();
    if (!tid) {
      toast.show(t('profile.teamIdPlaceholder'), { title: t('common.error') });
      return;
    }
    if (!walletAddress?.trim()) {
      toast.show(t('profile.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    setJoinModalVisible(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = await joinTeam(walletAddress, tid);
    if (ok) {
      const p = await getProfile(walletAddress);
      setProfile(p);
      if (p?.team_id) {
        getTeam(p.team_id).then((team) => team && setTeamName(team.name));
        getTeamMemberCount(p.team_id).then(setMemberCount);
      }
      toast.show(t('profile.joinDone'));
    } else {
      toast.show(t('profile.joinFailed'), { title: t('common.error') });
    }
  };

  const onInviteMember = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (profile?.team_id) {
      toast.show(t('profile.inviteCopy', { id: profile.team_id }), { title: t('profile.inviteMember') });
    }
  };

  const onLeaveTeam = () => {
    Alert.alert(
      t('profile.leaveTeamConfirm'),
      t('profile.leaveTeamConfirmSub'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.leaveBtn'),
          style: 'destructive',
          onPress: async () => {
            if (!walletAddress?.trim()) return;
            setLeavingTeam(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const ok = await leaveTeam(walletAddress);
            setLeavingTeam(false);
            if (ok) {
              const p = await getProfile(walletAddress);
              setProfile(p ?? null);
              if (p?.team_id != null && String(p.team_id).trim()) {
                const team = await getTeam(p.team_id);
                if (team) setTeamName(team.name);
                const count = await getTeamMemberCount(p.team_id);
                setMemberCount(count);
              } else {
                setTeamName('');
                setMemberCount(0);
              }
              toast.show(t('profile.leaveDone'));
            } else {
              toast.show(t('profile.leaveFailed'), { title: t('common.error') });
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.header}>
          <SkeletonLine width={160} height={24} />
          <SkeletonLine width={120} height={12} style={{ marginTop: 8 }} delay={80} />
        </View>
        <View style={styles.skeletonContent}>
          <View style={styles.skeletonSection}>
            <SkeletonLine width="40%" height={14} />
            <View style={styles.skeletonCard}>
              <SkeletonBlock width={48} height={48} delay={100} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <SkeletonLine width="70%" height={16} delay={120} />
                <SkeletonLine width="50%" height={12} style={{ marginTop: 8 }} delay={180} />
              </View>
            </View>
          </View>
          <View style={styles.skeletonSection}>
            <SkeletonLine width={80} height={14} delay={60} />
            <SkeletonBlock width="100%" height={56} delay={140} />
          </View>
          <View style={styles.skeletonSection}>
            <SkeletonLine width={100} height={14} delay={100} />
            <View style={styles.skeletonCard}>
              <SkeletonLine width="90%" height={14} delay={160} />
              <SkeletonLine width="60%" height={12} style={{ marginTop: 8 }} delay={200} />
            </View>
          </View>
        </View>
      </Screen>
    );
  }

  const onConnectWallet = async () => {
    try {
      const { ok, message } = await connectWalletCtx();
      if (ok) {
        await refreshBalances();
      } else {
        showWalletError({
          message: message ?? undefined,
          kind: mapWalletErrorKind(message),
          onRetry: onConnectWallet,
        });
      }
    } catch (e) {
      if (__DEV__) console.error(e);
      showWalletError({
        message: e instanceof Error ? e.message : undefined,
        kind: 'generic',
        onRetry: onConnectWallet,
      });
    }
  };

  if (!walletAddress?.trim()) {
    return (
      <Screen>
        <FadeInView>
        <View style={styles.header}>
          <Text style={styles.title}>{t('profile.myProfile')}</Text>
          <Text style={styles.subtitle}>{t('profile.playerStats')}</Text>
        </View>
        <View style={styles.emptyWalletBox}>
          <Text style={styles.emptyWalletIcon}>👤</Text>
          <Text style={styles.emptyWalletTitle}>{t('profile.walletNotConnected')}</Text>
          <Text style={styles.emptyWalletText}>{t('profile.connectToSeeRank')}</Text>
          <NeonButton onPress={onConnectWallet}>{t('common.connectWallet')}</NeonButton>
        </View>
        {walletErrorModal}
        </FadeInView>
      </Screen>
    );
  }

  return (
    <Screen>
      {walletErrorModal}
      <FadeInView>
      <View style={styles.header}>
        <Text style={styles.title}>{t('profile.myProfile')}</Text>
        <Text style={styles.subtitle}>{t('profile.playerStats')}</Text>
      </View>
      {profileLoadError && (
        <ErrorRetryBanner
          message={t('common.networkError')}
          retryLabel={t('common.retry')}
          onRetry={loadProfile}
        />
      )}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.record')}</Text>
          <GlassCard style={styles.winRateCard}>
            <Text style={styles.winRateValue}>{winRate}%</Text>
            <Text style={styles.winRateLabel}>{t('home.winRate')}</Text>
          </GlassCard>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{totalBattles}</Text>
              <Text style={styles.statLabel}>{t('profile.totalBattles')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: COLORS.success }]}>{wins}</Text>
              <Text style={styles.statLabel}>{t('profile.wins')}</Text>
            </View>
          </View>
        </View>
        <View style={styles.section}>
          <View style={styles.rankTitleRow}>
            <Text style={styles.sectionTitle}>{t('profile.rank')}</Text>
            <TouchableOpacity
              style={styles.rankDetailsLink}
              onPress={() => setRankModalVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.rankDetailsLinkText}>{t('profile.rankDetails')}</Text>
            </TouchableOpacity>
          </View>
          <GlassCard style={styles.rankCard}>
            <Text style={styles.rankValue}>{t(RANK_I18N_KEYS[rank]) ?? rank}</Text>
          </GlassCard>
          <GlassCard style={styles.rankProgressCard}>
            <View style={styles.rankProgressHeader}>
              <Text style={styles.rankProgressTitle}>{t('profile.nextRank')}</Text>
              <Text style={styles.rankProgressMeta}>{rankProgressPct}%</Text>
            </View>
            <View style={styles.rankProgressTrack}>
              <View style={[styles.rankProgressFill, { width: `${rankProgressPct}%` }]} />
            </View>
            <Text style={styles.rankProgressSub}>
              {nextRankThreshold == null
                ? t('profile.nextRankTop100')
                : winsToNextRank === 0
                  ? t('profile.nextRankReady')
                  : t('profile.winsToGo', { count: String(winsToNextRank) })}
            </Text>
          </GlassCard>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.wallet')}</Text>
          <GlassCard style={styles.walletCard}>
            <Text style={styles.walletAddress} selectable>
              {shortenAddress(walletAddress)}
            </Text>
            <Text style={styles.skrBalance}>🪙 {skrBalance} SKR</Text>
            <Text style={styles.skrInAppDisclaimer}>{t('profile.skrInAppOnly')}</Text>
            <View style={styles.walletActionsRow}>
              <TouchableOpacity
                style={styles.walletActionBtn}
                onPress={() => setHistoryModalVisible(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.walletActionIcon}>📋</Text>
                <Text style={styles.walletActionText}>{t('profile.history')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.walletActionBtn}
                onPress={() =>
                  toast.show(t('profile.withdrawBeta'), { title: t('profile.withdraw') })
                }
                activeOpacity={0.8}
              >
                <Text style={styles.walletActionIcon}>↗️</Text>
                <Text style={styles.walletActionText}>{t('profile.withdraw')}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.demoChargeBtn}
              onPress={async () => {
                if (!walletAddress?.trim()) return;
                const ok = await incrementProfileSkr(walletAddress, INITIAL_SKR_GRANT_AMOUNT);
                if (ok) {
                  setSkrBalance((p: number) => p + INITIAL_SKR_GRANT_AMOUNT);
                  toast.show(t('profile.demoChargeSuccess', { amount: String(INITIAL_SKR_GRANT_AMOUNT) }), { title: t('profile.demoChargeTitle') });
                } else {
                  toast.show(t('profile.demoChargeFailed'), { title: t('common.error') });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.demoChargeBtnText}>{t('profile.demoChargeCta', { amount: String(INITIAL_SKR_GRANT_AMOUNT) })}</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('home.readyToBattle')}</Text>
          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/(tabs)')}
              activeOpacity={0.8}
            >
              <Text style={styles.quickActionTitle}>{t('tabs.myBattle')}</Text>
              <Text style={styles.quickActionSub}>{t('home.entry')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/(tabs)/judge')}
              activeOpacity={0.8}
            >
              <Text style={styles.quickActionTitle}>{t('tabs.judge')}</Text>
              <Text style={styles.quickActionSub}>{t('judge.vote')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <TouchableOpacity
            style={styles.helpFeedbackCard}
            onPress={() => router.push('/help-feedback')}
            activeOpacity={0.85}
          >
            <Text style={styles.helpFeedbackTitle}>{t('profile.helpFeedback')}</Text>
            <Text style={styles.helpFeedbackSub}>{t('profile.helpFeedbackSub')}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('legal.privacyPolicy')}</Text>
          <View style={styles.legalLinksRow}>
            <ExternalLink href={PRIVACY_POLICY_URL} style={styles.legalLink}>
              <Text style={styles.legalLinkText}>{t('legal.privacyPolicy')}</Text>
            </ExternalLink>
            <ExternalLink href={TERMS_URL} style={styles.legalLink}>
              <Text style={styles.legalLinkText}>{t('legal.termsOfService')}</Text>
            </ExternalLink>
          </View>
        </View>

        {searchingBattles.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('profile.matchingWait')}</Text>
            <Text style={styles.searchingHint}>{t('profile.matchingHint')}</Text>
            {searchingBattles.map((b) => (
              <View key={b.id} style={styles.searchingBattleRow}>
                <Text style={styles.searchingBattleId} numberOfLines={1}>{b.id}</Text>
                <Text style={styles.searchingBattleMeta}>{b.mode ?? '—'} / {Number(b.amount_sol) > 0 ? `${b.amount_sol} SOL` : 'SKR'} paid</Text>
                <TouchableOpacity
                  style={[styles.cancelBattleBtn, cancellingId === b.id && styles.cancelBattleBtnDisabled]}
                  onPress={() => onCancelBattle(b.id)}
                  disabled={cancellingId !== null}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelBattleBtnText}>
                    {cancellingId === b.id ? t('profile.cancelling') : t('profile.cancelBattle')}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.myTeam')}</Text>
          <Text style={styles.teamHint}>{t('profile.teamDemoHint')}</Text>
          {profile?.team_id ? (
            <>
              <GlassCard style={styles.teamCard}>
                <Text style={styles.teamCardLabel}>{t('profile.myTeamCard')}</Text>
                <Text style={styles.teamName}>{teamName || '—'}</Text>
                <Text style={styles.teamMemberCount}>{t('profile.members')}: {memberCount}</Text>
                <Text style={styles.teamWinRate}>Win rate: {winRate}%</Text>
              </GlassCard>
              <NeonButton onPress={onInviteMember}>{t('profile.inviteMember')}</NeonButton>
              <TouchableOpacity
                style={[styles.leaveTeamBtn, leavingTeam && styles.btnDisabled]}
                onPress={onLeaveTeam}
                activeOpacity={0.8}
                disabled={leavingTeam}
              >
                <Text style={styles.leaveTeamBtnText}>
                  {leavingTeam ? t('profile.leaving') : t('profile.leaveTeam')}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <GlassCard style={styles.teamPlaceholder}>
                <Text style={styles.teamPlaceholderText}>{t('profile.notInTeam')}</Text>
              </GlassCard>
              <Text style={styles.teamCreationFeeHint}>
                {t('profile.createCost', { fee: String(GAME_RULES.TEAM_CREATION_FEE) })}
              </Text>
              <View style={styles.createJoinRow}>
                <TextInput
                  style={styles.teamNameInput}
                  placeholder={t('profile.teamNamePlaceholder')}
                  placeholderTextColor={COLORS.textDim}
                  value={teamName}
                  onChangeText={setTeamName}
                />
                <NeonButton
                  onPress={onCreateTeam}
                  disabled={creatingTeam}
                >
                  {creatingTeam ? t('profile.creating') : t('profile.createTeam')}
                </NeonButton>
              </View>
              <NeonButton onPress={openJoinModal}>{t('profile.joinTeam')}</NeonButton>
            </>
          )}
        </View>

        <View style={styles.section}>
          <GlassCard style={styles.languageCard}>
            <View style={styles.languageCardHeader}>
              <Text style={styles.languageCardIcon}>🌐</Text>
              <View style={styles.languageCardTitleWrap}>
                <Text style={styles.languageCardTitle}>{t('profile.language')}</Text>
                <Text style={styles.languageCardSub}>{t('profile.languageSub')}</Text>
              </View>
            </View>
            <View style={styles.languageGrid}>
              {LOCALE_OPTIONS.map(({ code, labelKey }) => {
                const isActive = locale === code;
                return (
                  <TouchableOpacity
                    key={code}
                    style={[styles.languageChip, isActive && styles.languageChipActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setLocale(code);
                    }}
                    activeOpacity={0.8}
                  >
                    {isActive && <Text style={styles.languageChipCheck}>✓</Text>}
                    <Text style={[styles.languageChipText, isActive && styles.languageChipTextActive]} numberOfLines={1}>
                      {t(labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>
        </View>

        <View style={styles.section}>
          <TouchableOpacity
            style={styles.advancedToggleBtn}
            onPress={() => setShowAdvancedOptions((p) => !p)}
            activeOpacity={0.8}
          >
            <Text style={styles.advancedToggleText}>
              {showAdvancedOptions ? t('profile.hideDeveloperOptions') : t('profile.showDeveloperOptions')}
            </Text>
          </TouchableOpacity>
          {showAdvancedOptions && (
            <>
              <Text style={styles.sectionTitle}>{t('profile.developerOptions')}</Text>
              <GlassCard style={styles.developerCard}>
                <View style={styles.developerRow}>
                  <View style={styles.developerLabelWrap}>
                    <Text style={styles.developerLabel}>Show demo button labels</Text>
                    <Text style={styles.developerSubLabel}>Hide for clean video capture</Text>
                  </View>
                  <Switch
                    value={showDemoButtonLabels}
                    onValueChange={(v) => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setShowDemoButtonLabelsState(v);
                      void setShowDemoButtonLabels(v);
                    }}
                    trackColor={{ false: COLORS.border, true: COLORS.secondary }}
                    thumbColor={COLORS.text}
                  />
                </View>
                <View style={styles.developerRow}>
                  <Text style={styles.developerLabel}>{t('profile.solanaNetwork')}</Text>
                  <View style={styles.developerBadgeWrap}>
                    <View style={[styles.developerBadge, isDevnet ? styles.developerBadgeDevnet : styles.developerBadgeMainnet]}>
                      <Text style={styles.developerBadgeText}>{isDevnet ? 'Devnet' : 'Mainnet-beta'}</Text>
                    </View>
                    <Switch
                      value={isDevnet}
                      onValueChange={(v) => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        const next = v ? 'devnet' : 'mainnet-beta';
                        setNetwork(next);
                        disconnectWallet();
                        toast.show(t('profile.networkSwitchedReconnect'), { title: t('profile.networkSwitched') });
                      }}
                      trackColor={{ false: COLORS.border, true: COLORS.secondary }}
                      thumbColor={COLORS.text}
                    />
                  </View>
                </View>
                {isDevnet && walletAddress?.trim() && (
                  <TouchableOpacity
                    style={[styles.getTestSolBtn, airdropLoading && styles.getTestSolBtnDisabled]}
                    onPress={async () => {
                      if (airdropLoading || !walletAddress?.trim()) return;
                      setAirdropLoading(true);
                      try {
                        await requestAirdrop(walletAddress);
                        setAirdropToast(true);
                        setTimeout(() => setAirdropToast(false), 2800);
                        refreshBalances();
                      } catch (e) {
                        const msg = e instanceof Error ? e.message : String(e);
                        toast.show(msg, { title: t('common.error') });
                      } finally {
                        setAirdropLoading(false);
                      }
                    }}
                    disabled={airdropLoading}
                    activeOpacity={0.8}
                  >
                    {airdropLoading ? (
                      <ActivityIndicator size="small" color="#000" />
                    ) : (
                      <Text style={styles.getTestSolBtnText}>{t('profile.getTestSol')}</Text>
                    )}
                  </TouchableOpacity>
                )}
              </GlassCard>
              {airdropToast && (
                <View style={styles.airdropToast}>
                  <Text style={styles.airdropToastText}>✓ {t('profile.airdropSuccess')}</Text>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
      </FadeInView>

      <Modal transparent visible={joinModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('profile.joinTeamModal')}</Text>
            <Text style={styles.modalSubtitle}>{t('profile.joinTeamSub')}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder={t('profile.teamIdPlaceholder')}
              placeholderTextColor={COLORS.textDim}
              value={joinTeamIdInput}
              onChangeText={setJoinTeamIdInput}
              autoCapitalize="none"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setJoinModalVisible(false)}>
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <NeonButton onPress={onJoinTeamSubmit}>{t('profile.join')}</NeonButton>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={rankModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.rankModalContent}>
            <Text style={styles.modalTitle}>{t('profile.myProfile')} — {t('profile.rank')}</Text>
            <Text style={styles.modalSubtitle}>{t('profile.rankDetails')}</Text>
            <View style={styles.rankList}>
              {RANK_DETAILS.map((r) => {
                const isCurrent = RANK_TO_DETAIL_ID[rank] === r.id;
                return (
                  <View
                    key={r.id}
                    style={[styles.rankDetailRow, isCurrent && styles.rankDetailRowHighlight]}
                  >
                    <Text style={[styles.rankDetailLabel, isCurrent && styles.rankDetailLabelHighlight]}>
                      {r.label}
                      {isCurrent ? ` (${t('profile.current')})` : ''}
                    </Text>
                    <Text style={styles.rankDetailCondition}>{t(r.conditionKey)}</Text>
                  </View>
                );
              })}
            </View>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setRankModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>{t('common.close')}</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>
      </Modal>

      <Modal transparent visible={historyModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.historyModalContent}>
            <Text style={styles.modalTitle}>{t('profile.transactionHistory')}</Text>
            <Text style={styles.modalSubtitle}>{t('profile.skrHistory')}</Text>
            <ScrollView style={styles.historyList}>
              {TX_HISTORY.length === 0 ? (
                <View style={styles.historyEmpty}>
                  <Text style={styles.historyEmptyText}>{t('profile.noTransactionsYet')}</Text>
                </View>
              ) : (
                TX_HISTORY.map((tx) => (
                  <View key={tx.id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      <Text style={styles.historyAction}>{tx.action}</Text>
                      <Text style={styles.historyDate}>{tx.date}</Text>
                    </View>
                    <Text
                      style={[
                        styles.historyAmount,
                        tx.amount.startsWith('+') ? styles.historyPlus : styles.historyMinus,
                      ]}
                    >
                      {tx.amount}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setHistoryModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>{t('common.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.xl,
    paddingTop: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: COLORS.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  subtitle: { color: COLORS.textDim, fontSize: 13, marginTop: 4, letterSpacing: 0.5 },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: COLORS.textDim },
  skeletonContent: { flex: 1, padding: 16 },
  skeletonSection: { marginBottom: 24 },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(5,5,8,0.9)',
  },
  emptyWalletBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyWalletIcon: { fontSize: 56, marginBottom: 16 },
  emptyWalletTitle: { color: COLORS.primary, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  emptyWalletText: {
    color: COLORS.textDim,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  emptyWalletBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 14,
  },
  emptyWalletBtnText: { color: '#000', fontWeight: '900', fontSize: 16, letterSpacing: 1 },
  scroll: { flex: 1, paddingVertical: Spacing.lg },
  scrollContent: { padding: Spacing.lg, paddingBottom: 100 },
  section: { marginBottom: 24 },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  languageCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    overflow: 'hidden',
  },
  languageCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  languageCardIcon: { fontSize: 24, marginRight: 12 },
  languageCardTitleWrap: { flex: 1 },
  languageCardTitle: { color: COLORS.primary, fontSize: 16, fontWeight: '800' },
  languageCardSub: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  languageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  languageChip: {
    width: '48%',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  languageChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(0,243,255,0.12)',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 2,
  },
  languageChipCheck: { color: COLORS.primary, fontSize: 14, fontWeight: '900' },
  languageChipText: { color: COLORS.textDim, fontSize: 14, fontWeight: '600', flex: 1 },
  languageChipTextActive: { color: COLORS.primary },
  rankTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  rankDetailsLink: { marginLeft: 4 },
  rankDetailsLinkText: { color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  rankModalContent: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: COLORS.border, maxWidth: '90%' },
  rankList: { marginTop: 12, marginBottom: 8 },
  rankDetailRow: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  rankDetailRowHighlight: { backgroundColor: 'rgba(0, 243, 255, 0.12)', borderColor: COLORS.primary },
  rankDetailLabel: { color: COLORS.text, fontSize: 15, fontWeight: 'bold' },
  rankDetailLabelHighlight: { color: COLORS.primary },
  rankDetailCondition: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  rankCard: {
    backgroundColor: COLORS.cardBg,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  rankValue: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  rankProgressCard: {
    marginTop: 10,
    backgroundColor: 'rgba(0,243,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.3)',
    borderRadius: 12,
    padding: 14,
  },
  rankProgressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rankProgressTitle: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  rankProgressMeta: { color: COLORS.primary, fontSize: 12, fontWeight: '900' },
  rankProgressTrack: {
    marginTop: 8,
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rankProgressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  rankProgressSub: { color: COLORS.textDim, fontSize: 12, marginTop: 8 },
  walletCard: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  walletAddress: { color: COLORS.text, fontSize: 16, fontFamily: 'monospace' },
  developerCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  advancedToggleBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: COLORS.cardBg,
  },
  advancedToggleText: { color: COLORS.textDim, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  developerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  developerLabelWrap: { flex: 1, paddingRight: 12 },
  developerLabel: { color: COLORS.textDim, fontSize: 14, fontWeight: '600' },
  developerSubLabel: { color: COLORS.textDim, fontSize: 12, marginTop: 2, opacity: 0.8 },
  developerBadgeWrap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  developerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  developerBadgeMainnet: { backgroundColor: 'rgba(0, 243, 255, 0.2)', borderWidth: 1, borderColor: COLORS.primary },
  developerBadgeDevnet: { backgroundColor: 'rgba(192, 57, 43, 0.3)', borderWidth: 1, borderColor: COLORS.secondary },
  developerBadgeText: { color: COLORS.text, fontSize: 12, fontWeight: '800' },
  getTestSolBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  getTestSolBtnDisabled: { opacity: 0.7 },
  getTestSolBtnText: { color: '#000', fontWeight: '800', fontSize: 14 },
  airdropToast: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: COLORS.success,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  airdropToastText: { color: '#000', fontWeight: '800', fontSize: 13 },
  skrBalance: {
    color: COLORS.gold,
    fontSize: 28,
    marginTop: 8,
    fontWeight: '900',
    textShadowColor: COLORS.gold,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  skrInAppDisclaimer: {
    color: COLORS.textDim,
    fontSize: 11,
    marginTop: 6,
    marginBottom: 4,
  },
  winRateCard: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    marginBottom: 12,
  },
  winRateValue: { color: COLORS.success, fontSize: 32, fontWeight: '900' },
  winRateLabel: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  statValue: { color: COLORS.text, fontSize: 28, fontWeight: '900' },
  statLabel: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  quickActionsRow: { flexDirection: 'row', gap: 12 },
  quickActionBtn: {
    flex: 1,
    backgroundColor: 'rgba(0,243,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.3)',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 12,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 2,
  },
  quickActionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '900', letterSpacing: 0.4 },
  quickActionSub: { color: COLORS.primary, fontSize: 12, marginTop: 6, fontWeight: '700' },
  helpFeedbackCard: {
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.35)',
    borderRadius: 14,
    backgroundColor: 'rgba(0,243,255,0.06)',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  helpFeedbackTitle: { color: COLORS.primary, fontSize: 15, fontWeight: '900' },
  helpFeedbackSub: { color: COLORS.textDim, fontSize: 12, marginTop: 6 },
  legalLinksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  legalLink: { paddingVertical: 4 },
  legalLinkText: { color: COLORS.primary, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  searchingHint: { color: COLORS.textDim, fontSize: 11, marginBottom: 10 },
  searchingBattleRow: {
    backgroundColor: COLORS.cardBg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchingBattleId: { color: COLORS.textDim, fontSize: 10, marginBottom: 4 },
  searchingBattleMeta: { color: COLORS.text, fontSize: 12, marginBottom: 8 },
  cancelBattleBtn: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBattleBtnDisabled: { opacity: 0.6 },
  cancelBattleBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  teamCard: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  teamCardLabel: { color: COLORS.primary, fontSize: 12, fontWeight: 'bold', marginBottom: 6 },
  teamName: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  teamMemberCount: { color: COLORS.textDim, fontSize: 14, marginTop: 4 },
  teamWinRate: { color: COLORS.success, fontSize: 14, marginTop: 4, fontWeight: '600' },
  teamPlaceholder: {
    backgroundColor: COLORS.cardBg,
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    marginBottom: 12,
  },
  teamPlaceholderText: { color: COLORS.textDim, fontSize: 14 },
  teamHint: {
    color: COLORS.textDim,
    fontSize: 11,
    marginBottom: 6,
  },
  teamCreationFeeHint: { color: COLORS.gold, fontSize: 12, marginBottom: 8 },
  teamNameInput: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 16,
    flex: 1,
  },
  createJoinRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 },
  createTeamBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
  },
  createTeamBtnText: { color: '#000', fontWeight: 'bold' },
  btnDisabled: { opacity: 0.6 },
  joinTeamBtn: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
  },
  joinTeamBtnText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 16 },
  inviteBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  inviteBtnText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
  leaveTeamBtn: {
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  leaveTeamBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  modalSubtitle: { color: COLORS.textDim, fontSize: 14, marginBottom: 16 },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: { flexDirection: 'row', gap: 12, justifyContent: 'flex-end' },
  modalCancelBtn: { paddingVertical: 12, paddingHorizontal: 20 },
  modalCancelText: { color: COLORS.textDim },
  modalOkBtn: { backgroundColor: COLORS.primary, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  modalOkText: { color: '#000', fontWeight: 'bold' },
  walletActionsRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  walletActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.border,
    borderWidth: 1,
    borderColor: 'rgba(0, 243, 255, 0.25)',
  },
  walletActionIcon: { fontSize: 16 },
  walletActionText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  demoChargeBtn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 243, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 243, 255, 0.35)',
    alignItems: 'center',
  },
  demoChargeBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  historyModalContent: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: COLORS.border, maxHeight: '80%' },
  historyList: { marginTop: 12, maxHeight: 300 },
  historyEmpty: { paddingVertical: 32, alignItems: 'center', justifyContent: 'center' },
  historyEmptyText: { color: COLORS.textDim, fontSize: 14 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: COLORS.border },
  historyLeft: { flex: 1 },
  historyAction: { color: COLORS.text, fontSize: 14, fontWeight: 'bold' },
  historyDate: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  historyAmount: { fontSize: 16, fontWeight: 'bold' },
  historyPlus: { color: COLORS.success },
  historyMinus: { color: COLORS.secondary },
  modalCloseBtn: { marginTop: 16, paddingVertical: 14, borderRadius: 12, backgroundColor: COLORS.border, alignItems: 'center' },
  modalCloseBtnText: { color: COLORS.text, fontWeight: 'bold' },
});
