import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  StatusBar,
  Animated,
  FlatList,
  ActivityIndicator,
  ListRenderItem,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  getBattlesForJudge,
  getJudgePairIncluding,
  getActiveBattlesForVoting,
  recordVote,
  recordReport,
  checkExpiredBattles,
} from '../../lib/supabase-battles';
import { showLocalNotification } from '../../lib/notifications';
import type { BattleForVotingRow } from '../../lib/supabase-battles';
import { getProfile, consumeStamina, incrementProfileSkr, incrementTeamScore } from '../../lib/supabase-profiles';
import { useWallet } from '../../contexts/wallet-context';
import { useSystemSettings } from '../../contexts/system-settings-context';
import { useLocale } from '../../contexts/locale-context';
import { getMonthlyTheme } from '../../lib/supabase-themes';
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';
import { PressableScale } from '../../components/PressableScale';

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

const COLORS = {
  bg: '#050508',
  primary: '#00f3ff',
  secondary: '#ff0055',
  success: '#00ff9d',
  text: '#ffffff',
  textDim: '#889bb5',
  border: '#2a2a35',
  gold: '#ffd700',
  lose: '#444',
};

const STAMINA_MAX = 25;

function getRemainingMinutes(createdAt: string): number {
  const end = new Date(new Date(createdAt).getTime() + ONE_HOUR_MS).getTime();
  return Math.max(0, Math.floor((end - Date.now()) / 60000));
}

export default function JudgeScreen() {
  const { walletAddress, setSkrBalance: setSkrBalanceInContext, isAdmin } = useWallet();
  const { isMaintenanceMode } = useSystemSettings();
  const { t } = useLocale();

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

  const [monthlyThemeTitle, setMonthlyThemeTitle] = useState<string | null>(null);
  const [monthlyThemeDesc, setMonthlyThemeDesc] = useState<string | null>(null);

  const maintenanceBlock = isMaintenanceMode && !isAdmin;

  useEffect(() => {
    checkExpiredBattles().then((n) => {
      if (n > 0) console.log('[Judge] checkExpiredBattles resolved', n, 'battles');
    });
  }, []);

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

  useEffect(() => {
    if (!walletAddress?.trim()) return;
    getProfile(walletAddress).then((p) => {
      const s = p && typeof (p as { stamina?: number }).stamina === 'number' ? (p as { stamina: number }).stamina : STAMINA_MAX;
      setStamina(Math.max(0, s));
    });
  }, [walletAddress]);

  useFocusEffect(
    useCallback(() => {
      if (!walletAddress?.trim()) return;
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
    getJudgePairIncluding(voteModeBattleId, walletAddress).then((pair) => {
      if (pair) {
        setJudgePair({ a: pair.a.photo_url, b: pair.b.photo_url });
        setJudgePairBattleIds({ a: pair.a.id, b: pair.b.id });
        setIsDemoMode(false);
      } else {
        setVoteModeBattleId(null);
        getActiveBattlesForVoting(walletAddress).then(setBattlesForVoting);
      }
    }).catch(() => setVoteModeBattleId(null));
  }, [voteModeBattleId, walletAddress]);

  const enterDemoMode = useCallback(() => {
    setIsDemoMode(true);
    setJudgePairBattleIds(null);
    const pair = DEMO_PAIRS[demoPairIndex % DEMO_PAIRS.length];
    setJudgePair(pair);
  }, [demoPairIndex]);

  const loadNextDemoPair = useCallback(() => {
    const nextIndex = (demoPairIndex + 1) % DEMO_PAIRS.length;
    setDemoPairIndex(nextIndex);
    const pair = DEMO_PAIRS[nextIndex];
    setJudgePair(pair);
  }, [demoPairIndex]);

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
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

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
              Alert.alert(t('common.reportSent'), t('common.alreadyReported'));
            } else {
              Alert.alert(t('common.error'), t('common.reportFailed'));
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
    const remainingMin = getRemainingMinutes(item.created_at);
    const formationLabel = item.player2_address
      ? `${shortenAddress(item.creator_address)} vs ${shortenAddress(item.player2_address)}`
      : t('judge.waitingOpponent');
    return (
      <View style={styles.battleCard}>
        <Image source={{ uri: item.photo_url }} style={styles.battleCardImage} resizeMode="cover" />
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
            setVoteModeBattleId(item.id);
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('judge.vote')}
        >
          <Text style={styles.voteButtonText}>{t('judge.vote')}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const showListView = voteModeBattleId === null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.judgeContainer}>
        {isAdmin && isMaintenanceMode && (
          <View style={styles.maintenanceBadgeJudge}>
            <Text style={styles.maintenanceBadgeText}>🔧 {t('judge.maintenanceMode')}</Text>
          </View>
        )}
        <View style={styles.judgeHeader}>
          <Text style={styles.judgeTitle}>{t('judge.voteToEarn')}</Text>
          <Text style={styles.judgeSub}>{t('judge.oneJudgeOneSkr')}</Text>
          {monthlyThemeTitle && (
            <View style={styles.themeBox}>
              <Text style={styles.themeLabel}>{t('judge.monthlyTheme')}</Text>
              <Text style={styles.themeTitle}>{monthlyThemeTitle}</Text>
              {monthlyThemeDesc ? (
                <Text style={styles.themeDesc} numberOfLines={2}>{monthlyThemeDesc}</Text>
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
              <View style={styles.listState}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.listStateText}>{t('judge.loading')}</Text>
              </View>
            ) : !walletAddress?.trim() ? (
              <View style={styles.listState}>
                <Text style={styles.listStateText}>{t('judge.connectToSeeBattles')}</Text>
                <PressableScale
                  style={styles.practiceBtn}
                  onPress={() => {
                    enterDemoMode();
                    setVoteModeBattleId('demo');
                  }}
                >
                  <Text style={styles.practiceBtnText}>{t('judge.practiceJudgeDemo')}</Text>
                </PressableScale>
              </View>
            ) : battlesForVoting.length === 0 ? (
              <View style={styles.listState}>
                <Text style={styles.listStateText}>{t('judge.noBattlesNow')}</Text>
                <PressableScale
                  style={styles.practiceBtn}
                  onPress={() => {
                    enterDemoMode();
                    setVoteModeBattleId('demo');
                  }}
                >
                  <Text style={styles.practiceBtnText}>{t('judge.practiceJudgeDemo')}</Text>
                </PressableScale>
              </View>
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
              style={styles.backToListBtn}
              onPress={() => setVoteModeBattleId(null)}
            >
              <Text style={styles.backToListBtnText}>← {t('judge.backToList')}</Text>
            </PressableScale>
            <TouchableOpacity
              style={styles.photoHalf}
              activeOpacity={0.9}
              onPress={() => handleVote('A')}
              disabled={judgeDisabled}
            >
              <Image source={{ uri: judgePair.a }} style={styles.photoImg} resizeMode="cover" />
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
              {lastJudgeResult && (
                <View style={styles.resultOverlay}>
                  <Text style={styles.resultText}>{lastJudgeResult === 'WIN' ? '⭕' : ''}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.vsDivider}>
              <Text style={styles.vsDividerText}>VS</Text>
            </View>
            <TouchableOpacity
              style={styles.photoHalf}
              activeOpacity={0.9}
              onPress={() => handleVote('B')}
              disabled={judgeDisabled}
            >
              <Image source={{ uri: judgePair.b }} style={styles.photoImg} resizeMode="cover" />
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
              {lastJudgeResult && (
                <View style={styles.resultOverlay}>
                  <Text style={styles.resultText}>{lastJudgeResult === 'WIN' ? '⭕' : ''}</Text>
                </View>
              )}
            </TouchableOpacity>
            {lastJudgeResult && !isDemoMode && (
              <View
                style={[
                  styles.toast,
                  { backgroundColor: lastJudgeResult === 'WIN' ? COLORS.success : COLORS.lose },
                ]}
              >
                <Text style={styles.toastText}>
                  {lastJudgeResult === 'WIN' ? t('judge.voteSuccess') : t('judge.voteMiss')}
                </Text>
              </View>
            )}
            {showDemoToast && (
              <Animated.View style={[styles.demoToast, { opacity: toastOpacity }]}>
                <Text style={styles.demoToastTitle}>{demoToastMessage}</Text>
                <Text style={styles.demoToastReward}>{t('judge.skrDemo')}</Text>
              </Animated.View>
            )}
            {/* 練習モード時のみ、画面一番下に「バトルがありません」を表示（練習を妨げない） */}
            {isDemoMode && noPairsAvailable && (
              <View style={styles.noPairsFooter}>
                <Text style={styles.noPairsFooterText}>{t('judge.noBattlesNow')}</Text>
              </View>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 28 },
  judgeContainer: { flex: 1, position: 'relative' },
  judgeHeader: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  judgeTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: COLORS.primary,
    textShadowRadius: 8,
  },
  judgeSub: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 4,
  },
  themeBox: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(0,243,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.4)',
    width: '100%',
  },
  themeLabel: {
    color: COLORS.textDim,
    fontSize: 10,
    marginBottom: 2,
  },
  themeTitle: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: 'bold',
  },
  themeDesc: {
    color: COLORS.textDim,
    fontSize: 11,
    marginTop: 2,
  },
  judgeStamina: { marginTop: 6 },
  judgeStaminaText: { color: COLORS.textDim, fontSize: 11 },
  demoModeBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(191, 0, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(191, 0, 255, 0.5)',
    alignSelf: 'center',
  },
  demoModeBadgeText: { color: '#bf00ff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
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
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  practiceBtnText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
  },
  flatListContent: {
    padding: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  battleCard: {
    backgroundColor: COLORS.border,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  battleCardImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#1a1a1a',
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
    borderRadius: 10,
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
    borderRadius: 8,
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
  noPairsFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    zIndex: 10,
  },
  noPairsFooterText: {
    color: COLORS.textDim,
    fontSize: 12,
    textAlign: 'center',
  },
  photoHalf: { flex: 1, position: 'relative' },
  photoImg: { width: '100%', height: '100%' },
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
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  toastText: { color: '#000', fontWeight: 'bold' },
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
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bf00ff',
  },
  demoBadgeText: {
    color: '#bf00ff',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  demoToast: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    backgroundColor: COLORS.success,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: COLORS.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
    borderWidth: 2,
    borderColor: 'rgba(0,255,157,0.5)',
  },
  demoToastTitle: {
    color: '#000',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 1,
  },
  demoToastReward: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 14,
    marginTop: 4,
    opacity: 0.8,
  },
});
