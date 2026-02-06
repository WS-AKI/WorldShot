import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  ActivityIndicator,
  Modal,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useWallet } from '../../contexts/wallet-context';
import { useSolanaNetwork } from '../../contexts/solana-network-context';
import { useLocale, type LocaleCode } from '../../contexts/locale-context';
import { requestAirdrop } from '../../lib/solana-mwa';
import { GAME_RULES } from '../../constants/GameRules';
import {
  getProfile,
  getTeam,
  getTeamMemberCount,
  createTeamAndJoinLeader,
  joinTeam,
  leaveTeam,
  incrementProfileSkr,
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
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';

const COLORS = {
  bg: '#050508',
  cardBg: '#12121a',
  primary: '#00f3ff',
  secondary: '#ff0055',
  success: '#00ff9d',
  text: '#ffffff',
  textDim: '#889bb5',
  border: '#2a2a35',
  gold: '#ffd700',
};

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
// ProfileRank → 説明モーダル上のランクID（ハイライト用）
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

// ダミーのトランザクション履歴
const DUMMY_TX_HISTORY = [
  { id: '1', date: '2026-01-31', action: 'Judge Reward', amount: '+1 SKR' },
  { id: '2', date: '2026-01-30', action: 'Battle Win', amount: '+700 SKR' },
  { id: '3', date: '2026-01-30', action: 'Judge Reward', amount: '+1 SKR' },
  { id: '4', date: '2026-01-29', action: 'Battle Entry', amount: '-500 SKR' },
  { id: '5', date: '2026-01-29', action: 'Judge Reward', amount: '+1 SKR' },
  { id: '6', date: '2026-01-28', action: 'Battle Win', amount: '+3500 SKR' },
  { id: '7', date: '2026-01-28', action: 'Battle Salvage', amount: '+100 SKR' },
];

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
  const { walletAddress, skrBalance, setSkrBalance, connectWallet: connectWalletCtx, disconnectWallet, refreshBalances } = useWallet();
  const { network, setNetwork, isDevnet, refreshTrigger } = useSolanaNetwork();
  const { locale, setLocale, t } = useLocale();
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
  const [rankModalVisible, setRankModalVisible] = useState(false);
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
      if (n > 0) console.log('[Profile] marked', n, 'searching battles as expired');
    });
    getMySearchingBattles(walletAddress).then(setSearchingBattles);
  }, [walletAddress]);

  useEffect(() => {
    if (walletAddress?.trim() && refreshTrigger > 0) refreshBalances();
  }, [refreshTrigger, walletAddress, refreshBalances]);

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
              Alert.alert(t('common.error'), t('profile.cancelFailed'));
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
                Alert.alert(t('profile.refundFailed'), msg);
              } else {
                refreshSearchingBattles();
                Alert.alert(t('profile.cancelDone'), t('profile.cancelDoneWithRefund'));
                return;
              }
            } else {
              setCancellingId(null);
            }
            refreshSearchingBattles();
            Alert.alert(t('profile.cancelDone'), t('profile.cancelDoneSub'));
          },
        },
      ]
    );
  };

  const totalBattles = profile?.battles_count ?? 0;
  const wins = profile?.wins ?? 0;
  const winRate = totalBattles > 0 ? Math.round((wins / totalBattles) * 100) : 0;
  const rank: ProfileRank = profile?.rank ?? 'OBSERVER';

  const onCreateTeam = async () => {
    if (!walletAddress?.trim()) return Alert.alert(t('common.error'), t('profile.connectWalletFirst'));
    
    const inputTeamName = teamName.trim();
    if (!inputTeamName) {
      return Alert.alert(t('common.error'), t('profile.enterTeamName'));
    }
    
    const fee = GAME_RULES.TEAM_CREATION_FEE;
    if (skrBalance < fee) {
      return Alert.alert(t('profile.insufficientBalance'), t('profile.teamCreationFee', { fee: String(fee), current: String(skrBalance) }));
    }
    
    setCreatingTeam(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      // 1. チーム作成 (INSERT) + 作成者をリーダーとして即加入 (UPDATE profiles.team_id)
      const res = await createTeamAndJoinLeader(inputTeamName, walletAddress);
      if (!res) {
        setCreatingTeam(false);
        return Alert.alert(t('common.error'), t('profile.teamCreateFailed'));
      }

      // 2. 支払い (SKR を減らす) + 運営ウォレットに手数料をプール
      setSkrBalance((prev) => prev - fee);
      await incrementProfileSkr(OPERATOR_WALLET_ADDRESS, fee);

      // 3. UI 更新（プロフィール再取得で team_id 反映、チーム名・メンバー数表示）
      const p = await getProfile(walletAddress);
      setProfile(p ?? null);
      if (p?.team_id) {
        const team = await getTeam(p.team_id);
        if (team) setTeamName(team.name);
        const count = await getTeamMemberCount(p.team_id);
        setMemberCount(count);
      }

      Alert.alert(t('profile.teamCreated', { name: inputTeamName, fee: String(fee) }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('profile.teamCreateFailed');
      Alert.alert(t('common.error'), msg);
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
    if (!tid) return Alert.alert(t('common.error'), t('profile.teamIdPlaceholder'));
    if (!walletAddress?.trim()) return Alert.alert(t('common.error'), t('profile.connectWalletFirst'));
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
      Alert.alert(t('profile.joinDone'));
    } else {
      Alert.alert(t('common.error'), t('profile.joinFailed'));
    }
  };

  const onInviteMember = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (profile?.team_id) {
      Alert.alert(t('profile.inviteMember'), t('profile.inviteCopy', { id: profile.team_id }));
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
              Alert.alert(t('profile.leaveDone'));
            } else {
              Alert.alert(t('common.error'), t('profile.leaveFailed'));
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('profile.myProfile')}</Text>
        </View>
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>{t('profile.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const onConnectWallet = async () => {
    const { ok, message } = await connectWalletCtx();
    if (ok) {
      await refreshBalances();
    } else if (message) {
      Alert.alert(t('home.connectError'), message);
    }
  };

  if (!walletAddress?.trim()) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('profile.myProfile')}</Text>
          <Text style={styles.subtitle}>{t('profile.playerStats')}</Text>
        </View>
        <View style={styles.emptyWalletBox}>
          <Text style={styles.emptyWalletIcon}>👤</Text>
          <Text style={styles.emptyWalletTitle}>{t('profile.walletNotConnected')}</Text>
          <Text style={styles.emptyWalletText}>{t('profile.connectToSeeRank')}</Text>
          <TouchableOpacity style={styles.emptyWalletBtn} onPress={onConnectWallet} activeOpacity={0.9}>
            <Text style={styles.emptyWalletBtnText}>{t('common.connectWallet')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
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
          <View style={styles.languageCard}>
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
          </View>
        </View>
        <View style={styles.section}>
          <View style={styles.rankTitleRow}>
            <Text style={styles.sectionTitle}>{t('profile.rank')}</Text>
            <TouchableOpacity
              style={styles.rankInfoBtn}
              onPress={() => setRankModalVisible(true)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.rankInfoIcon}>?</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.rankDetailsLink}
              onPress={() => setRankModalVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.rankDetailsLinkText}>{t('profile.rankDetails')}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.rankCard}>
            <Text style={styles.rankValue}>{t(RANK_I18N_KEYS[rank]) ?? rank}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.wallet')}</Text>
          <View style={styles.walletCard}>
            <Text style={styles.walletAddress} selectable>
              {shortenAddress(walletAddress)}
            </Text>
            <Text style={styles.skrBalance}>🪙 {skrBalance} SKR</Text>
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
                  Alert.alert(
                    t('profile.withdraw'),
                    t('profile.withdrawBeta'),
                  )
                }
                activeOpacity={0.8}
              >
                <Text style={styles.walletActionIcon}>↗️</Text>
                <Text style={styles.walletActionText}>{t('profile.withdraw')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.developerOptions')}</Text>
          <View style={styles.developerCard}>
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
                    Alert.alert(
                      t('profile.networkSwitched'),
                      t('profile.networkSwitchedReconnect'),
                      [{ text: t('common.close'), style: 'default' }]
                    );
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
                    Alert.alert(t('common.error'), msg);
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
          </View>
          {airdropToast && (
            <View style={styles.airdropToast}>
              <Text style={styles.airdropToastText}>✓ {t('profile.airdropSuccess')}</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('profile.record')}</Text>
          <View style={styles.winRateCard}>
            <Text style={styles.winRateValue}>{winRate}%</Text>
            <Text style={styles.winRateLabel}>{t('home.winRate')}</Text>
          </View>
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

        {searchingBattles.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('profile.matchingWait')}</Text>
            <Text style={styles.searchingHint}>{t('profile.matchingHint')}</Text>
            {searchingBattles.map((b) => (
              <View key={b.id} style={styles.searchingBattleRow}>
                <Text style={styles.searchingBattleId} numberOfLines={1}>{b.id}</Text>
                <Text style={styles.searchingBattleMeta}>{b.mode ?? '—'} / {Number(b.amount_sol) > 0 ? `${b.amount_sol} SOL` : 'SKR'} 支払い</Text>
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
              <View style={styles.teamCard}>
                <Text style={styles.teamCardLabel}>{t('profile.myTeamCard')}</Text>
                <Text style={styles.teamName}>{teamName || '—'}</Text>
                <Text style={styles.teamMemberCount}>{t('profile.members')}: {memberCount}</Text>
                <Text style={styles.teamWinRate}>勝率: {winRate}%</Text>
              </View>
              <TouchableOpacity style={styles.inviteBtn} onPress={onInviteMember} activeOpacity={0.8}>
                <Text style={styles.inviteBtnText}>{t('profile.inviteMember')}</Text>
              </TouchableOpacity>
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
              <View style={styles.teamPlaceholder}>
                <Text style={styles.teamPlaceholderText}>{t('profile.notInTeam')}</Text>
              </View>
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
                <TouchableOpacity
                  style={[styles.createTeamBtn, creatingTeam && styles.btnDisabled]}
                  onPress={onCreateTeam}
                  activeOpacity={0.8}
                  disabled={creatingTeam}
                >
                  <Text style={styles.createTeamBtnText}>
                    {creatingTeam ? t('profile.creating') : t('profile.createTeam')}
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.joinTeamBtn} onPress={openJoinModal} activeOpacity={0.8}>
                <Text style={styles.joinTeamBtnText}>{t('profile.joinTeam')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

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
              <TouchableOpacity style={styles.modalOkBtn} onPress={onJoinTeamSubmit}>
                <Text style={styles.modalOkText}>{t('profile.join')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={rankModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.rankModalContent}>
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
          </View>
        </View>
      </Modal>

      <Modal transparent visible={historyModalVisible} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.historyModalContent}>
            <Text style={styles.modalTitle}>{t('profile.transactionHistory')}</Text>
            <Text style={styles.modalSubtitle}>{t('profile.skrHistory')}</Text>
            <ScrollView style={styles.historyList}>
              {DUMMY_TX_HISTORY.map((tx) => (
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
              ))}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 28 },
  header: {
    padding: 20,
    paddingTop: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: COLORS.textDim },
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
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 100 },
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
  rankInfoBtn: { padding: 4 },
  rankInfoIcon: { color: COLORS.primary, fontSize: 16, fontWeight: 'bold' },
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
  developerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  developerLabel: { color: COLORS.textDim, fontSize: 14, fontWeight: '600' },
  developerBadgeWrap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  developerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  developerBadgeMainnet: { backgroundColor: 'rgba(0, 243, 255, 0.2)', borderWidth: 1, borderColor: COLORS.primary },
  developerBadgeDevnet: { backgroundColor: 'rgba(192, 57, 43, 0.3)', borderWidth: 1, borderColor: '#c0392b' },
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
    color: '#FFD700',
    fontSize: 28,
    marginTop: 8,
    fontWeight: '900',
    textShadowColor: '#FFD700',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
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
    backgroundColor: '#cc2244',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#aa0022',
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
  historyModalContent: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: COLORS.border, maxHeight: '80%' },
  historyList: { marginTop: 12, maxHeight: 300 },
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
