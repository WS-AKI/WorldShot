import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  Animated,
  FlatList,
  ListRenderItem,
  Alert,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AnimatedReanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SafeImage } from '@/components/ui/SafeImage';
import {
  getBattlesForJudge,
  getJudgePairIncluding,
  getActiveBattlesForVoting,
  getLatestMyBattlePhotoForJudge,
  recordVote,
  recordReport,
  checkExpiredBattles,
} from '../../lib/supabase-battles';
import { showLocalNotification } from '../../lib/notifications';
import type { BattleForVotingRow } from '../../lib/supabase-battles';
import { getProfile, consumeStamina, incrementProfileSkr, incrementTeamScore, claimDailyBonus } from '../../lib/supabase-profiles';
import { useWallet } from '../../contexts/wallet-context';
import { useSystemSettings } from '../../contexts/system-settings-context';
import { useLocale } from '../../contexts/locale-context';
import { getMonthlyTheme } from '../../lib/supabase-themes';
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';
import { PressableScale } from '../../components/PressableScale';
import { Screen } from '../../components/ui/Screen';
import { GlassCard } from '../../components/ui/GlassCard';
import { NeonButton } from '../../components/ui/NeonButton';
import { SkeletonLine, SkeletonBlock } from '../../components/ui/Skeleton';
import { FadeInView } from '../../components/ui/FadeInView';
import { useToast } from '../../components/ui/Toast';
import { ObeliskFrame } from '../../components/ui/ObeliskFrame';
import { EmptyState } from '../../components/EmptyState';
import { SkrEarnedPop } from '../../components/SkrEarnedPop';
import { COLORS, Spacing, Radius } from '../../constants/design';
import { useRouter } from 'expo-router';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function shortenAddress(addr: string | null | undefined): string {
  if (!addr || addr.length < 12) return addr ?? '—';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const MODE_LABEL_KEYS: Record<string, string> = {
  STREET: 'judge.tierNeonStreet',
  GALLERY: 'judge.tierCyberGallery',
  WORLD: 'judge.tierWorldPremiere',
  MUSEUM: 'judge.tierWorldPremiere',
  searching: '—',
  active: '—',
};

// Demo images: 10 practice pairs (テーマに寄せた写真 VS 写真)
const DEMO_PAIRS = [
  // STREET SNAP
  { a: 'https://images.unsplash.com/photo-1491884662610-dfcd28f30cf8?w=800&q=80', b: 'https://images.unsplash.com/photo-1496307042754-b4aa456c4a2d?w=800&q=80' },
  { a: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80', b: 'https://images.unsplash.com/photo-1494783367193-149034c05e8f?w=800&q=80' },
  // GALLERY / ART
  { a: 'https://images.unsplash.com/photo-1526498460520-4c246339dccb?w=800&q=80', b: 'https://images.unsplash.com/photo-1519710164239-da123dc03ef4?w=800&q=80' },
  { a: 'https://images.unsplash.com/photo-1526498460520-4c246339dccb?w=800&q=80', b: 'https://images.unsplash.com/photo-1519710164239-da123dc03ef4?w=800&q=80' },
  // SWEETS
  { a: 'https://images.unsplash.com/photo-1514996937319-344454492b37?w=800&q=80', b: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=80' },
  { a: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&q=80', b: 'https://images.unsplash.com/photo-1464306076886-da185f6a9d05?w=800&q=80' },
  // COFFEE / CAFE
  { a: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=80', b: 'https://images.unsplash.com/photo-1459755486867-b55449bb39ff?w=800&q=80' },
  { a: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=80', b: 'https://images.unsplash.com/photo-1459755486867-b55449bb39ff?w=800&q=80' },
  // SKY / CITY LIGHTS
  { a: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800&q=80', b: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&q=80' },
  { a: 'https://images.unsplash.com/photo-1500534314211-0a24cd03f2c0?w=800&q=80', b: 'https://images.unsplash.com/photo-1491884662610-dfcd28f30cf8?w=800&q=80' },
];

const DEMO_IMAGES = [
  'https://picsum.photos/seed/demo1/600/800',
  'https://picsum.photos/seed/demo2/600/800',
];

const VOTE_SUCCESS_KEYS = ['judge.voteCast', 'judge.niceEye', 'judge.greatChoice', 'judge.goodTaste'];

const STAMINA_MAX = 25;

function getRemainingMinutes(createdAt: string): number {
  const end = new Date(new Date(createdAt).getTime() + ONE_HOUR_MS).getTime();
  return Math.max(0, Math.floor((end - Date.now()) / 60000));
}

export default function JudgeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { walletAddress, setSkrBalance: setSkrBalanceInContext, isAdmin, connectWallet } = useWallet();
  const { isMaintenanceMode } = useSystemSettings();
  const { t } = useLocale();
  const toast = useToast();

  const [battlesForVoting, setBattlesForVoting] = useState<BattleForVotingRow[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [voteModeBattleId, setVoteModeBattleId] = useState<string | null>(null);

  const [judgePair, setJudgePair] = useState<{ a: string; b: string }>({
    a: DEMO_IMAGES[0],
    b: DEMO_IMAGES[1],
  });
  const [judgePairBattleIds, setJudgePairBattleIds] = useState<{ a: string; b: string } | null>(null);
  const [lastJudgeResult, setLastJudgeResult] = useState<'WIN' | 'LOSE' | null>(null);
  const [stamina, setStamina] = useState(STAMINA_MAX);
  const [noPairsAvailable, setNoPairsAvailable] = useState(false);
  const [pairLoading, setPairLoading] = useState(false);

  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoPairIndex, setDemoPairIndex] = useState(0);
  const [demoToastMessage, setDemoToastMessage] = useState('');
  const [showDemoToast, setShowDemoToast] = useState(false);
  const [listLoadError, setListLoadError] = useState(false);
  const toastOpacity = useState(new Animated.Value(0))[0];
  const [showSkrPop, setShowSkrPop] = useState(false);
  const [myDemoPhotoUrl, setMyDemoPhotoUrl] = useState<string | null>(null);

  const voteScaleA = useSharedValue(1);
  const voteScaleB = useSharedValue(1);
  const voteFlashA = useSharedValue(0);
  const voteFlashB = useSharedValue(0);
  const photoAAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: voteScaleA.value }],
  }));
  const photoBAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: voteScaleB.value }],
  }));
  const photoFlashAStyle = useAnimatedStyle(() => ({
    opacity: voteFlashA.value,
  }));
  const photoFlashBStyle = useAnimatedStyle(() => ({
    opacity: voteFlashB.value,
  }));
  const runVotePulse = (choice: 'A' | 'B') => {
    const sv = choice === 'A' ? voteScaleA : voteScaleB;
    const fv = choice === 'A' ? voteFlashA : voteFlashB;
    sv.value = withSequence(
      withTiming(0.98, { duration: 50 }),
      withTiming(1.06, { duration: 90 }),
      withSpring(1, { damping: 12, stiffness: 280 })
    );
    fv.value = withSequence(
      withTiming(0.9, { duration: 80 }),
      withTiming(0.2, { duration: 120 }),
      withTiming(0, { duration: 220 })
    );
  };

  const [monthlyThemeTitle, setMonthlyThemeTitle] = useState<string | null>(null);
  const [monthlyThemeDesc, setMonthlyThemeDesc] = useState<string | null>(null);

  const maintenanceBlock = false;

  useEffect(() => {
    checkExpiredBattles().then((n) => {
      if (__DEV__ && n > 0) console.log('[Judge] checkExpiredBattles resolved', n, 'battles');
    });
  }, []);

  // ログインボーナス: Judge タブフォーカス時に1日1回スタミナ回復＋進化時間短縮
  useFocusEffect(
    useCallback(() => {
      if (!walletAddress?.trim()) return;
      claimDailyBonus(walletAddress).then((r) => {
        if (r.claimed && r.stamina != null) {
          setStamina(r.stamina);
          toast.show(t('dailyBonus.message'), { title: t('dailyBonus.title') });
        }
      });
    }, [walletAddress, toast, t])
  );

  // 今月のテーマを Supabase から1回だけ取得して表示用に保持
  useEffect(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    getMonthlyTheme(ym)
      .then((row) => {
        if (row) {
          setMonthlyThemeTitle(row.title);
          setMonthlyThemeDesc(row.description);
        } else {
          setMonthlyThemeTitle(null);
          setMonthlyThemeDesc(null);
        }
      })
      .catch(() => {
        setMonthlyThemeTitle(null);
        setMonthlyThemeDesc(null);
      });
  }, []);

  const loadBattlesList = useCallback(() => {
    if (!walletAddress?.trim()) {
      setBattlesForVoting([]);
      return;
    }
    setListLoadError(false);
    setListLoading(true);
    getActiveBattlesForVoting(walletAddress)
      .then((list) => {
        setBattlesForVoting(list);
      })
      .catch(() => {
        setBattlesForVoting([]);
        setListLoadError(true);
      })
      .finally(() => setListLoading(false));
  }, [walletAddress]);

  useEffect(() => {
    loadBattlesList();
  }, [loadBattlesList]);

  useFocusEffect(
    useCallback(() => {
      if (!walletAddress?.trim()) return;
      loadBattlesList();
    }, [walletAddress, loadBattlesList])
  );

  useEffect(() => {
    if (!walletAddress?.trim()) return;
    getProfile(walletAddress).then((p) => {
      const s = p && typeof (p as { stamina?: number }).stamina === 'number' ? (p as { stamina: number }).stamina : STAMINA_MAX;
      setStamina(Math.max(0, s));
    });
  }, [walletAddress]);

  useEffect(() => {
    if (!walletAddress?.trim()) {
      setMyDemoPhotoUrl(null);
      return;
    }
    getLatestMyBattlePhotoForJudge(walletAddress)
      .then((url) => setMyDemoPhotoUrl(url))
      .catch(() => setMyDemoPhotoUrl(null));
  }, [walletAddress]);

  const lastProfileFetchRef = useRef<number>(0);
  const PROFILE_REFETCH_MIN_MS = 8000;
  useFocusEffect(
    useCallback(() => {
      if (!walletAddress?.trim()) return;
      const now = Date.now();
      if (now - lastProfileFetchRef.current < PROFILE_REFETCH_MIN_MS) return;
      lastProfileFetchRef.current = now;
      getProfile(walletAddress).then((p) => {
        const s = p && typeof (p as { stamina?: number }).stamina === 'number' ? (p as { stamina: number }).stamina : STAMINA_MAX;
        setStamina(Math.max(0, s));
      });
    }, [walletAddress])
  );

  // 一覧表示時: ペアを取得（自分のバトル除外・未投票のみ）。2件未満なら待機画面用フラグ
  useEffect(() => {
    if (voteModeBattleId) return;
    if (!walletAddress?.trim()) {
      enterDemoMode();
      return;
    }
    setPairLoading(true);
    setNoPairsAvailable(false);
    getBattlesForJudge(walletAddress)
      .then((pair) => {
        if (pair) {
          setJudgePair({ a: pair.a.photo_url, b: pair.b.photo_url });
          setJudgePairBattleIds({ a: pair.a.id, b: pair.b.id });
          setIsDemoMode(false);
          setNoPairsAvailable(false);
        } else {
          // 実バトルが無い場合でも、常にデモモードで練習できるようにする
          setNoPairsAvailable(true);
          enterDemoMode();
        }
      })
      .catch(() => {
        setNoPairsAvailable(true);
        enterDemoMode();
      })
      .finally(() => setPairLoading(false));
  }, [walletAddress, voteModeBattleId]);

  // カードの VOTE タップで投票画面に入ったとき: そのバトルを含むペアを取得（自分のバトルは除外）
  useEffect(() => {
    // 'demo' はデモ用 ID なので、実バトル取得ロジックはスキップする
    if (!voteModeBattleId || voteModeBattleId === 'demo' || !walletAddress?.trim()) return;
    setNoPairsAvailable(false);
    setPairLoading(true);
    setJudgePairBattleIds(null);
    getJudgePairIncluding(voteModeBattleId, walletAddress)
      .then((pair) => {
        if (pair) {
          setJudgePair({ a: pair.a.photo_url, b: pair.b.photo_url });
          setJudgePairBattleIds({ a: pair.a.id, b: pair.b.id });
          setIsDemoMode(false);
        } else {
          setVoteModeBattleId(null);
          getActiveBattlesForVoting(walletAddress).then(setBattlesForVoting);
        }
      })
      .catch(() => setVoteModeBattleId(null))
      .finally(() => setPairLoading(false));
  }, [voteModeBattleId, walletAddress]);

  const enterDemoMode = useCallback(() => {
    setIsDemoMode(true);
    setJudgePairBattleIds(null);
    const pair = DEMO_PAIRS[demoPairIndex % DEMO_PAIRS.length];
    if (myDemoPhotoUrl?.trim()) {
      setJudgePair({ a: myDemoPhotoUrl, b: pair.b });
      return;
    }
    setJudgePair(pair);
  }, [demoPairIndex, myDemoPhotoUrl]);

  const loadNextDemoPair = useCallback(() => {
    const nextIndex = (demoPairIndex + 1) % DEMO_PAIRS.length;
    setDemoPairIndex(nextIndex);
    const pair = DEMO_PAIRS[nextIndex];
    if (myDemoPhotoUrl?.trim()) {
      setJudgePair({ a: myDemoPhotoUrl, b: pair.b });
      return;
    }
    setJudgePair(pair);
  }, [demoPairIndex, myDemoPhotoUrl]);

  const loadNextJudgePair = () => {
    if (isDemoMode) {
      loadNextDemoPair();
      return;
    }
    if (!walletAddress?.trim()) {
      enterDemoMode();
      return;
    }
    getBattlesForJudge(walletAddress)
      .then((pair) => {
        if (pair) {
          setJudgePair({ a: pair.a.photo_url, b: pair.b.photo_url });
          setJudgePairBattleIds({ a: pair.a.id, b: pair.b.id });
          setNoPairsAvailable(false);
        } else {
          setNoPairsAvailable(true);
          setJudgePairBattleIds(null);
          enterDemoMode();
        }
      })
      .catch(() => {
        setNoPairsAvailable(true);
        enterDemoMode();
      });
  };

  const showDemoSuccessToast = () => {
    const key = VOTE_SUCCESS_KEYS[Math.floor(Math.random() * VOTE_SUCCESS_KEYS.length)];
    setDemoToastMessage(t(key));
    setShowDemoToast(true);
    
    // Animate toast
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(800),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => {
      setShowDemoToast(false);
    });
  };

  const handleVote = async (choice: 'A' | 'B') => {
    if (stamina <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (isDemoMode) {
      setStamina((s) => s - 1);
      showDemoSuccessToast();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLastJudgeResult('WIN');
      setTimeout(() => {
        setLastJudgeResult(null);
        loadNextDemoPair();
      }, 1000);
      return;
    }

    const battleId =
      judgePairBattleIds && choice === 'A'
        ? judgePairBattleIds.a
        : judgePairBattleIds && choice === 'B'
          ? judgePairBattleIds.b
          : null;

    if (!walletAddress || !battleId) {
      setLastJudgeResult('LOSE');
      setTimeout(() => { setLastJudgeResult(null); loadNextJudgePair(); }, 800);
      return;
    }

    const ok = await recordVote(battleId, walletAddress, choice);
    if (!ok) {
      setLastJudgeResult('LOSE');
      setTimeout(() => { setLastJudgeResult(null); loadNextJudgePair(); }, 800);
      return;
    }

    const { ok: staminaOk, remaining } = await consumeStamina(walletAddress);
    if (staminaOk) setStamina(remaining);
    await incrementProfileSkr(walletAddress, 1);
    setSkrBalanceInContext((p: number) => p + 1);
    setShowSkrPop(true);
    const profile = await getProfile(walletAddress);
    if (profile?.team_id) await incrementTeamScore(profile.team_id, 1);
    showLocalNotification(t('judge.voteCast'), t('judge.voteSuccess'));
    setLastJudgeResult('WIN');
    setTimeout(() => {
      setLastJudgeResult(null);
      loadNextJudgePair();
    }, 800);
  };

  const handleReport = (battleId: string) => {
    if (!walletAddress?.trim()) return;
    Alert.alert(
      t('judge.reportTitle'),
      t('judge.reportConfirm'),
      [
        { text: t('judge.cancelBtn'), style: 'cancel' },
        {
          text: t('judge.reportBtn'),
          style: 'destructive',
          onPress: async () => {
            const res = await recordReport(battleId, walletAddress);
            if (res.ok) {
              loadNextJudgePair();
            } else if (res.alreadyReported) {
              toast.show(t('common.alreadyReported'), { title: t('common.reportSent') });
            } else {
              toast.show(t('common.reportFailed'), { title: t('common.error') });
            }
          },
        },
      ]
    );
  };

  const staminaEmpty = stamina <= 0;
  const judgeDisabled = maintenanceBlock || staminaEmpty;

  const renderBattleCard: ListRenderItem<BattleForVotingRow> = ({ item }) => {
    const themeKey = MODE_LABEL_KEYS[item.mode];
    const themeName = themeKey ? t(themeKey) : item.mode;
    const isPractice = item.tx_signature === 'demo-sig';
    const remainingMin = getRemainingMinutes(item.created_at);
    const formationLabel = item.player2_address
      ? `${shortenAddress(item.creator_address)} vs ${shortenAddress(item.player2_address)}`
      : t('judge.waitingOpponent');
    return (
      <GlassCard style={styles.battleCard}>
        <SafeImage source={{ uri: item.photo_url ?? '' }} style={styles.battleCardImage} resizeMode="cover" />
        {isPractice && (
          <View style={styles.practiceBadge}>
            <Text style={styles.practiceBadgeText}>{t('judge.practiceTag')}</Text>
          </View>
        )}
        <View style={styles.battleCardInfo}>
          <Text style={styles.battleCardTheme}>{themeName}</Text>
          <Text style={styles.battleCardFormation}>{formationLabel}</Text>
          <Text style={styles.battleCardTime}>
            {t('judge.remainingMin', { count: remainingMin })}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.voteButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setPairLoading(true);
            setJudgePairBattleIds(null);
            setVoteModeBattleId(item.id);
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('judge.vote')}
        >
          <Text style={styles.voteButtonText}>{t('judge.vote')}</Text>
        </TouchableOpacity>
      </GlassCard>
    );
  };

  const showListView = voteModeBattleId === null;

  return (
    <Screen>
      <FadeInView>
      <View style={styles.judgeContainer}>
        <View style={[styles.judgeHeader, { paddingTop: Math.max(Spacing.lg, insets.top) }]}>
          <View style={styles.judgeTitleRow} pointerEvents="none">
            <Text style={[styles.judgeTitle, styles.judgeTitleCentered]}>{t('judge.voteToEarn')}</Text>
          </View>
          <Text style={styles.judgeSub}>{t('judge.oneJudgeOneSkr')}</Text>
          {monthlyThemeTitle && (
            <View style={styles.themeInline}>
              <Text style={styles.themeInlineLabel}>{t('judge.monthlyTheme')}</Text>
              <Text style={styles.themeInlineTitle} numberOfLines={1}>{monthlyThemeTitle}</Text>
              {monthlyThemeDesc ? (
                <Text style={styles.themeInlineDesc} numberOfLines={1}>{monthlyThemeDesc}</Text>
              ) : null}
            </View>
          )}
          <View style={styles.judgeStamina}>
            <Text style={styles.judgeStaminaText}>{t('judge.stamina')}: {stamina}/{STAMINA_MAX}</Text>
          </View>
          {!showListView && isDemoMode && (
            <View style={styles.demoModeBadge}>
              <Text style={styles.demoModeBadgeText}>{t('judge.practiceModeBadge')}</Text>
            </View>
          )}
        </View>

        {showListView ? (
          <>
            {listLoadError && walletAddress?.trim() && (
              <ErrorRetryBanner
                message={t('common.networkError')}
                retryLabel={t('common.retry')}
                onRetry={loadBattlesList}
              />
            )}
            {listLoading ? (
              <View style={styles.skeletonList}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={styles.skeletonCard}>
                    <SkeletonBlock width="100%" height={200} borderRadius={0} delay={i * 120} />
                    <View style={styles.skeletonCardInfo}>
                      <SkeletonLine width="60%" height={16} delay={i * 120} />
                      <SkeletonLine width="90%" height={11} style={{ marginTop: 8 }} delay={i * 120 + 80} />
                      <SkeletonLine width="40%" height={11} style={{ marginTop: 6 }} delay={i * 120 + 160} />
                    </View>
                    <SkeletonBlock width="100%" height={44} style={{ marginHorizontal: 12, marginBottom: 12 }} delay={i * 120 + 200} />
                  </View>
                ))}
              </View>
            ) : !walletAddress?.trim() ? (
              <EmptyState
                icon="📲"
                title={t('emptyState.connectToVote')}
                subtitle={t('emptyState.connectToVoteSub')}
                actionLabel={t('common.connectWallet')}
                onAction={() => connectWallet()}
              />
            ) : battlesForVoting.length === 0 ? (
              <EmptyState
                icon="⚔️"
                title={t('emptyState.noBattlesYet')}
                subtitle={t('emptyState.noBattlesYetSub')}
                actionLabel={t('emptyState.joinFirstBattle')}
                onAction={() => router.push('/(tabs)')}
              />
            ) : (
              <FlatList
                data={battlesForVoting}
                keyExtractor={(item) => item.id}
                renderItem={renderBattleCard}
                contentContainerStyle={styles.flatListContent}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        ) : (
          <>
            {pairLoading && (
              <View style={styles.voteLoadingOverlay}>
                <Text style={styles.voteLoadingText}>{t('common.loading')}</Text>
              </View>
            )}
            {/* 本番モードでペアが無いときだけオーバーレイ表示。練習モードでは出さず、下にメッセージを出す */}
            {noPairsAvailable && walletAddress?.trim() && !isDemoMode && (
              <View style={styles.noPairsOverlay}>
                <Text style={styles.noPairsTitle}>{t('judge.noBattlesWait')}</Text>
                <Text style={styles.noPairsSub}>{t('judge.noBattlesWaitSub')}</Text>
              </View>
            )}
            {staminaEmpty && !maintenanceBlock && (
              <View style={styles.staminaLockOverlay}>
                <Text style={styles.staminaLockTitle}>{t('judge.staminaEmpty')}</Text>
                <Text style={styles.staminaLockSub}>{t('judge.staminaEmptySub')}</Text>
              </View>
            )}
            <PressableScale
              style={[styles.backToListBtn, { top: Math.max(50, insets.top + 8) }]}
              onPress={() => setVoteModeBattleId(null)}
            >
              <Text style={styles.backToListBtnText}>← {t('judge.backToList')}</Text>
            </PressableScale>
            <ScrollView
              style={styles.voteScrollView}
              contentContainerStyle={styles.voteScrollContent}
              showsVerticalScrollIndicator={false}
            >
            <AnimatedReanimated.View style={[styles.photoHalf, photoAAnimatedStyle]}>
              <TouchableOpacity
                style={styles.photoTouchArea}
                activeOpacity={0.9}
                onPress={() => {
                  if (!judgeDisabled) {
                    runVotePulse('A');
                    handleVote('A');
                  }
                }}
                disabled={judgeDisabled}
              >
                <ObeliskFrame
                  state={judgeDisabled ? 'idle' : 'active'}
                  imageSource={{ uri: judgePair.a }}
                  width={SCREEN_WIDTH * 0.7}
                  height={SCREEN_WIDTH * 0.9}
                />
                <AnimatedReanimated.View
                  pointerEvents="none"
                  style={[styles.voteFlashOverlay, photoFlashAStyle]}
                />
                <View style={styles.photoLabelBox}>
                  <Text style={styles.photoLabel}>A</Text>
                </View>
                {judgePairBattleIds && !isDemoMode && walletAddress?.trim() && (
                  <TouchableOpacity
                    style={styles.reportBtn}
                    onPress={() => handleReport(judgePairBattleIds.a)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.reportBtnText}>⚠️ {t('common.report')}</Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </AnimatedReanimated.View>
            <View style={styles.vsDivider}>
              <Text style={styles.vsDividerText}>VS</Text>
            </View>
            <AnimatedReanimated.View style={[styles.photoHalf, photoBAnimatedStyle]}>
              <TouchableOpacity
                style={styles.photoTouchArea}
                activeOpacity={0.9}
                onPress={() => {
                  if (!judgeDisabled) {
                    runVotePulse('B');
                    handleVote('B');
                  }
                }}
                disabled={judgeDisabled}
              >
                <ObeliskFrame
                  state={judgeDisabled ? 'idle' : 'active'}
                  imageSource={{ uri: judgePair.b }}
                  width={SCREEN_WIDTH * 0.7}
                  height={SCREEN_WIDTH * 0.9}
                />
                <AnimatedReanimated.View
                  pointerEvents="none"
                  style={[styles.voteFlashOverlay, photoFlashBStyle]}
                />
                <View style={[styles.photoLabelBox, { backgroundColor: COLORS.secondary }]}>
                  <Text style={styles.photoLabel}>B</Text>
                </View>
                {judgePairBattleIds && !isDemoMode && walletAddress?.trim() && (
                  <TouchableOpacity
                    style={styles.reportBtn}
                    onPress={() => handleReport(judgePairBattleIds.b)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.reportBtnText}>⚠️ {t('common.report')}</Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </AnimatedReanimated.View>
            <SkrEarnedPop
              amount={1}
              visible={showSkrPop}
              onHide={() => setShowSkrPop(false)}
            />
            {lastJudgeResult && !isDemoMode && (
              <View
                style={[
                  styles.toast,
                  lastJudgeResult === 'WIN' ? styles.toastWin : styles.toastLose,
                ]}
              >
                <Text style={styles.toastTitle}>
                  {lastJudgeResult === 'WIN' ? t('judge.voteSuccess') : t('judge.voteMiss')}
                </Text>
                {lastJudgeResult === 'WIN' && (
                  <Text style={styles.toastReward}>+1 SKR</Text>
                )}
              </View>
            )}
            {showDemoToast && (
              <Animated.View style={[styles.demoToast, styles.toastWin, { opacity: toastOpacity }]}>
                <Text style={styles.toastTitle}>{demoToastMessage}</Text>
                <Text style={styles.toastReward}>{t('judge.skrDemo')}</Text>
              </Animated.View>
            )}
            {/* 練習モード時のみ、写真の下に「バトルがありません」を表示（重ならないようフッターとして配置） */}
            {isDemoMode && noPairsAvailable && (
              <View style={styles.noPairsFooter}>
                <Text style={styles.noPairsFooterText}>{t('judge.noBattlesNow')}</Text>
              </View>
            )}
            </ScrollView>
          </>
        )}
      </View>
      </FadeInView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  judgeContainer: { flex: 1, position: 'relative', paddingVertical: Spacing.lg },
  judgeHeader: {
    position: 'relative',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    width: '100%',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  judgeTitleRow: {
    position: 'relative',
    width: '100%',
    minHeight: 36,
    justifyContent: 'center',
  },
  judgeTitle: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: COLORS.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  judgeTitleCentered: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    zIndex: 0,
  },
  judgeSub: { color: COLORS.textDim, fontSize: 13, marginTop: 4, letterSpacing: 0.5 },
  themeInline: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(0,243,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.4)',
    width: '100%',
  },
  themeInlineLabel: {
    color: COLORS.textDim,
    fontSize: 10,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  themeInlineTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  themeInlineDesc: {
    color: COLORS.textDim,
    fontSize: 10,
    marginTop: 3,
  },
  judgeStamina: { marginTop: 6 },
  judgeStaminaText: { color: COLORS.textDim, fontSize: 11 },
  demoModeBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(191, 0, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(191, 0, 255, 0.5)',
    alignSelf: 'center',
  },
  demoModeBadgeText: { color: COLORS.purple, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  listState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  listStateText: {
    color: COLORS.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 16,
  },
  practiceBtn: {
    marginTop: 16,
  },
  flatListContent: {
    padding: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: 32,
  },
  skeletonList: {
    padding: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: 32,
  },
  skeletonCard: {
    marginBottom: 16,
    borderRadius: Radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: COLORS.cardBg,
  },
  skeletonCardInfo: {
    padding: 12,
  },
  battleCard: {
    backgroundColor: COLORS.border,
    borderRadius: Radius.md,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  battleCardImage: {
    width: '100%',
    height: 200,
    backgroundColor: COLORS.cardBg,
  },
  practiceBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,200,180,0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  practiceBadgeText: {
    color: COLORS.bg,
    fontSize: 11,
    fontWeight: '700',
  },
  battleCardInfo: {
    padding: 12,
  },
  battleCardTheme: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  battleCardFormation: {
    color: COLORS.textDim,
    fontSize: 11,
    marginTop: 4,
  },
  battleCardTime: {
    color: COLORS.textDim,
    fontSize: 12,
    marginTop: 4,
  },
  voteButton: {
    marginHorizontal: 12,
    marginBottom: 12,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  voteButtonText: {
    color: '#000',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 1,
  },
  backToListBtn: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 15,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: Radius.sm,
  },
  backToListBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  staminaLockOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '30%',
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    zIndex: 20,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  staminaLockTitle: {
    color: COLORS.secondary,
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 8,
    textShadowColor: COLORS.secondary,
    textShadowRadius: 10,
  },
  staminaLockSub: { color: COLORS.textDim, fontSize: 14 },
  noPairsOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '25%',
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    zIndex: 18,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  noPairsTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 12,
  },
  noPairsSub: { color: COLORS.textDim, fontSize: 14, textAlign: 'center' },
  voteLoadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '25%',
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    zIndex: 19,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  voteLoadingText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  noPairsFooter: {
    marginTop: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  noPairsFooterText: {
    color: COLORS.textDim,
    fontSize: 12,
    textAlign: 'center',
  },
  voteScrollView: { flex: 1 },
  voteScrollContent: { paddingBottom: 40, flexGrow: 1 },
  photoHalf: { flex: 1, minHeight: 200, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  photoTouchArea: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  voteFlashOverlay: {
    position: 'absolute',
    width: '78%',
    height: '82%',
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderColor: 'rgba(0,243,255,0.85)',
    backgroundColor: 'rgba(0,243,255,0.16)',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
  },
  photoImg: { width: '100%', height: '100%' },
  obeliskFrame: {
    width: '78%',
    height: '82%',
    borderRadius: Radius.lg,
    padding: 3,
    backgroundColor: 'rgba(0,0,0,0.9)',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
  },
  obeliskInner: {
    flex: 1,
    borderRadius: Radius.lg - 2,
    overflow: 'hidden',
    backgroundColor: '#050509',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  photoLabelBox: {
    position: 'absolute',
    top: 20,
    left: 20,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
  },
  photoLabel: { color: '#000', fontWeight: 'bold' },
  reportBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  reportBtnText: { color: COLORS.secondary, fontSize: 11, fontWeight: '600' },
  vsDivider: {
    height: 40,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: COLORS.border,
  },
  vsDividerText: {
    color: COLORS.text,
    fontWeight: '900',
    fontStyle: 'italic',
    fontSize: 20,
  },
  resultOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultText: { fontSize: 80 },
  toast: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    minWidth: 190,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  toastWin: {
    backgroundColor: 'rgba(0,0,0,0.92)',
    borderColor: 'rgba(0,243,255,0.8)',
    shadowColor: COLORS.primary,
  },
  toastLose: {
    backgroundColor: 'rgba(0,0,0,0.92)',
    borderColor: 'rgba(255,107,107,0.78)',
    shadowColor: COLORS.lose,
  },
  toastTitle: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 0.6,
  },
  toastReward: {
    marginTop: 3,
    color: COLORS.primary,
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  maintenanceBadgeJudge: {
    position: 'absolute',
    top: 50,
    left: 12,
    right: 12,
    zIndex: 15,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,215,0,0.2)',
    borderWidth: 1,
    borderColor: COLORS.gold,
    alignItems: 'center',
  },
  maintenanceBadgeText: { color: COLORS.gold, fontSize: 12, fontWeight: 'bold' },
  // Demo Mode styles
  demoBadge: {
    marginTop: 6,
    backgroundColor: 'rgba(191, 0, 255, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: COLORS.purple,
  },
  demoBadgeText: {
    color: COLORS.purple,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  demoToast: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    alignItems: 'center',
  },
});
