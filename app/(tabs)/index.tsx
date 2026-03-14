import 'react-native-get-random-values';
import { Buffer } from 'buffer';
global.Buffer = Buffer;

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';

// Solana Mobile Stack (SMS) - Mobile Wallet Adapter
import { createAndSignTransaction } from '../../lib/solana-mwa';
// Supabase: photo upload & battle DB
import { uploadBattlePhoto } from '../../lib/supabase-storage';
import {
  insertBattle,
  updateBattleResult,
  getOneSearchingBattleForMatchmaking,
  updateBattleWithPlayer2,
  fillBattleWithBot,
  getBattleStatus,
  BOT_OPPONENT_PHOTO_URL,
  payBonusToWinningJudges,
} from '../../lib/supabase-battles';
import { addEvolutionBadge, modeToBadgeType } from '../../lib/supabase-monsters';
import { getMonthlyTheme } from '../../lib/supabase-themes';
import { getProfile, incrementProfileSkr } from '../../lib/supabase-profiles';
import { getMyMonsters, type MonsterRow } from '../../lib/supabase-monsters';
import { getMonsterImage, getMonsterImageFromKey } from '../../src/utils/monsterAssets';
import { parseEvolutionMonsterId } from '../../src/utils/evolutionLogic';
import { IS_DEMO_MODE, MONSTER_TYPES } from '../../src/config/gameConfig';
import { useWallet } from '../../contexts/wallet-context';
import { usePartner } from '../../contexts/partner-context';
import { useLocale } from '../../contexts/locale-context';
import { useBgm } from '../../contexts/bgm-context';
import { PracticeResultModal } from '../../components/PracticeResultModal';
import { useRouter } from 'expo-router';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';

import { COLORS, Spacing, Radius } from '../../constants/design';
import { ErrorRetryBanner } from '../../components/ErrorRetryBanner';
import { SafeImage } from '@/components/ui/SafeImage';
import { PressableScale } from '../../components/PressableScale';
import { ConcentricCircleLogo } from '@/components/ConcentricCircleLogo';
import { Screen } from '../../components/ui/Screen';
import { GlassCard } from '../../components/ui/GlassCard';
import { NeonButton } from '../../components/ui/NeonButton';
import { FadeInView } from '../../components/ui/FadeInView';
import { useWalletErrorModal } from '../../hooks/useWalletErrorModal';
import type { WalletErrorKind } from '../../components/WalletErrorModal';
import { useToast } from '../../components/ui/Toast';
import { CameraCaptureOverlay } from '../../components/CameraCaptureOverlay';
import {
  HomeBattleCard,
  HomeSearchingBox,
  HomeModeCards,
  EntryModal,
} from '../../components/home';
import { LiveTicker } from '../../components/LiveTicker';

const RATES: Record<string, { sol: number; skr: number; name: string }> = { 
  STREET:  { sol: 0.01, skr: 50, name: 'STREET SNAP' },
  GALLERY: { sol: 0.05, skr: 100, name: 'ART GALLERY' },
  MUSEUM:  { sol: 0.20, skr: 150, name: 'GRAND MUSEUM' }
};

// Player stats type
type PlayerStats = {
  shooter: { wins: number; battles: number; rate: number; rank: string };
  judge: { correct: number; total: number; rate: number; rank: string };
};

// Monster types for partner display（属性バッジ・報酬用。monster_key から導出する場合は EARTH/DARK/THUNDER も使用）
type MonsterType = 'FIRE' | 'WATER' | 'EARTH' | 'FOREST' | 'EGG' | 'SHADOW' | 'LIGHT' | 'DARK' | 'THUNDER';
type MonsterMood = 'HAPPY' | 'NORMAL' | 'HUNGRY' | 'SLEEPY';

type Monster = {
  id: string;
  name: string;
  imageUri: string;
  level: number;
  type: MonsterType;
  mood: MonsterMood;
  currentExp: number;
  nextLevelExp: number;
  status?: 'EGG' | 'BABY' | 'HATCHED' | 'ADULT';
  /** DB の monster_key（n_fire_01 等）。画像・表示名・属性はこれを優先して一貫させる */
  monster_key?: string | null;
};

// Color by monster type（属性バッジ表示用）
const getMonsterTypeColor = (type: MonsterType) => {
  switch (type) {
    case 'FIRE':
      return '#FF5555';
    case 'WATER':
      return '#5555FF';
    case 'EARTH':
      return '#8B4513';
    case 'FOREST':
      return '#55AA55';
    case 'SHADOW':
      return '#A020F0';
    case 'LIGHT':
      return '#FFD700';
    case 'DARK':
      return '#2C2C2C';
    case 'THUNDER':
      return '#FFD700';
    default:
      return '#999';
  }
};

const VALID_MOODS: MonsterMood[] = ['HAPPY', 'NORMAL', 'HUNGRY', 'SLEEPY'];
function mapMonsterRowToMonster(row: MonsterRow): Monster {
  const mood: MonsterMood = (row.mood && VALID_MOODS.includes(row.mood as MonsterMood)) ? (row.mood as MonsterMood) : 'NORMAL';
  const name = row.name?.trim() || (row.status === 'EGG' ? 'Mystery Egg' : 'Unknown');
  return {
    id: row.id,
    name,
    imageUri: row.image_url || '',
    level: row.level ?? 1,
    type: row.type as MonsterType,
    mood,
    currentExp: row.current_exp ?? 0,
    nextLevelExp: row.next_level_exp ?? 100,
    status: row.status ?? 'EGG',
    monster_key: (row as { monster_key?: string | null }).monster_key ?? null,
  };
}

/** パートナー表示用：monster_key を優先して画像ソースを返す（進化後も正しい画像になる） */
function getPartnerImageSource(partner: Monster): import('react-native').ImageSourcePropType {
  const stage = (partner.status ?? 'EGG') as 'EGG' | 'BABY' | 'HATCHED' | 'ADULT';
  if (stage === 'BABY' || stage === 'HATCHED' || stage === 'ADULT') {
    if (partner.monster_key?.trim()) {
      const parsed = parseEvolutionMonsterId(partner.monster_key);
      const keyStage = parsed?.stage === 'n' ? 'baby' : 'adult';
      return getMonsterImageFromKey(partner.monster_key, keyStage);
    }
  }
  if (stage === 'EGG') {
    return getMonsterImage({
      stage: 'EGG',
      type: partner.type,
      rarity: partner.type === 'LIGHT' ? 'LEGENDARY' : 'COMMON',
    });
  }
  return getMonsterImage({
    stage,
    type: partner.type,
    rarity: partner.status === 'EGG' && partner.type === 'LIGHT' ? 'LEGENDARY' : 'COMMON',
  });
}

/** パートナー表示用：monster_key から属性を導出（fire/dark 等の整合性を保つ） */
function getPartnerDisplayType(partner: Monster): MonsterType {
  if (partner.monster_key?.trim()) {
    const parsed = parseEvolutionMonsterId(partner.monster_key);
    if (parsed?.attribute) {
      const attrUpper = parsed.attribute.toUpperCase();
      if (attrUpper in MONSTER_TYPES) return attrUpper as MonsterType;
    }
  }
  return partner.type;
}

/** パートナー表示用：monster_key を優先した表示名（EGG/BABY/ADULT で一貫） */
function getPartnerDisplayName(partner: Monster): string {
  const status = partner.status ?? 'EGG';
  let typeKey: string = (partner.type && partner.type !== 'EGG' ? partner.type : 'FIRE');
  if (partner.monster_key?.trim()) {
    const parsed = parseEvolutionMonsterId(partner.monster_key);
    if (parsed?.attribute) {
      const attrUpper = parsed.attribute.toUpperCase();
      if (attrUpper in MONSTER_TYPES) typeKey = attrUpper;
    }
  }
  const info = MONSTER_TYPES[typeKey] ?? { element: 'Unknown', species: 'Beast' };
  if (status === 'EGG') return 'Mystery Egg';
  if (status === 'BABY' || status === 'HATCHED') return `${info.element} Hatchling`;
  return `${info.element} ${info.species}`;
}

const TIER_KEYS: Record<string, string> = {
  STREET: 'home.tierStreet',
  GALLERY: 'home.tierGallery',
  MUSEUM: 'home.tierMuseum',
};

/** 属性相性ごとの報酬ボーナス（報酬係数）。勝敗には一切影響させない。 */
type BattleMode = 'STREET' | 'GALLERY' | 'MUSEUM';

const ELEMENT_MATCH_BONUS: Record<
  BattleMode,
  Partial<
    Record<
      Exclude<MonsterType, 'EGG'>,
      { winBonus: number; loseBonus: number }
    >
  >
> = {
  STREET: {
    FIRE: { winBonus: 0.05, loseBonus: 0.02 },
    LIGHT: { winBonus: 0.05, loseBonus: 0.02 },
  },
  GALLERY: {
    WATER: { winBonus: 0.05, loseBonus: 0.02 },
    FOREST: { winBonus: 0.05, loseBonus: 0.02 },
  },
  MUSEUM: {
    LIGHT: { winBonus: 0.05, loseBonus: 0.02 },
    SHADOW: { winBonus: 0.05, loseBonus: 0.02 },
  },
};

const MAX_BONUS_MULTIPLIER = 0.08; // 属性＋進化ボーナスの合計上限（+8%）

const getStageBonus = (status?: Monster['status']): { winBonus: number; loseBonus: number } => {
  if (status === 'ADULT') {
    return { winBonus: 0.03, loseBonus: 0.02 };
  }
  if (status === 'BABY' || status === 'HATCHED') {
    return { winBonus: 0.0, loseBonus: 0.01 };
  }
  return { winBonus: 0, loseBonus: 0 };
};

const computeRewardMultiplier = (
  mode: BattleMode | null,
  partner: Monster | null,
  didWin: boolean
): number => {
  if (!mode || !partner) return 1;

  let bonus = 0;

  // 属性相性ボーナス（EGG 以外）。表示と一致させるため monster_key 由来の表示用 type を使用
  const displayType = getPartnerDisplayType(partner);
  if (displayType !== 'EGG') {
    const elemBonus = ELEMENT_MATCH_BONUS[mode]?.[displayType as Exclude<MonsterType, 'EGG'>];
    if (elemBonus) {
      bonus += didWin ? elemBonus.winBonus : elemBonus.loseBonus;
    }
  }

  // 進化段階ボーナス
  const stageBonus = getStageBonus(partner.status);
  bonus += didWin ? stageBonus.winBonus : stageBonus.loseBonus;

  if (bonus > MAX_BONUS_MULTIPLIER) bonus = MAX_BONUS_MULTIPLIER;

  return 1 + bonus;
};

export default function App() {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const { t } = useLocale();
  const toast = useToast();
  const {
    walletAddress,
    solBalance,
    skrBalance,
    setSkrBalance,
    connectWallet: connectWalletCtx,
    refreshBalances,
  } = useWallet();
  
  // 自分の戦績（プロフィールから取得、未取得時はプレースホルダー）
  const [myStats, setMyStats] = useState<PlayerStats>({
    shooter: { wins: 0, battles: 0, rate: 0, rank: '—' },
    judge: { correct: 0, total: 0, rate: 0, rank: '—' },
  });

  const [rivalStats, setRivalStats] = useState<PlayerStats | null>(null);

  // --- 🐉 相棒モンスター（複数所持から activeMonsterId で選択、未選択時は先頭） ---
  const { activeMonsterId } = usePartner();
  const [partner, setPartner] = useState<Monster | null>(null);

  const loadPartner = useCallback(async () => {
    if (!walletAddress?.trim()) {
      setPartner(null);
      return;
    }
    const list = await getMyMonsters(walletAddress);
    const chosen = activeMonsterId
      ? list.find((m) => m.id === activeMonsterId) ?? list[0]
      : list[0];
    setPartner(chosen ? mapMonsterRowToMonster(chosen) : null);
  }, [walletAddress, activeMonsterId]);

  useEffect(() => {
    loadPartner();
  }, [loadPartner]);

  useFocusEffect(
    useCallback(() => {
      loadPartner();
    }, [loadPartner])
  );

  const handlePetMonster = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const messages = [
      t('home.partnerLookingAtYou', { name: partner?.name ?? t('home.partnerDefaultName') }),
      t('home.partnerHappy', { name: partner?.name ?? t('home.partnerDefaultName') }),
      t('home.partnerBattleReady', { name: partner?.name ?? t('home.partnerDefaultName') }),
    ];
    const randomMsg = messages[Math.floor(Math.random() * messages.length)];
    toast.show(randomMsg, { title: t('home.partnerTitle') });
  };

  const [inMatch, setInMatch] = useState(false); 
  const [isSearching, setIsSearching] = useState(false); 
  
  const [myVotes, setMyVotes] = useState(0);    
  const [oppVotes, setOppVotes] = useState(0);
  const [myPhotoUri, setMyPhotoUri] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedMode, setSelectedMode] = useState<string | null>(null);
  const [currentBattleId, setCurrentBattleId] = useState<string | null>(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [monthlyThemeTitle, setMonthlyThemeTitle] = useState<string | null>(null);
  const [monthlyThemeDesc, setMonthlyThemeDesc] = useState<string | null>(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [resultWin, setResultWin] = useState(false);
  const [resultPrizeSkr, setResultPrizeSkr] = useState(0);
  const [walletConnectedToast, setWalletConnectedToast] = useState(false);
  const [themeLoadError, setThemeLoadError] = useState(false);
  const [showCameraOverlay, setShowCameraOverlay] = useState(false);
  const [matchmakingPhase, setMatchmakingPhase] = useState<'payment' | 'matching'>('payment');
  const [botFallbackModalVisible, setBotFallbackModalVisible] = useState(false);
  const resetBattleUiState = useCallback(() => {
    setIsSearching(false);
    setMatchmakingPhase('payment');
    setInMatch(false);
    setCurrentBattleId(null);
    setOpponentPhotoUrl(null);
    setIsRealMatch(false);
    setBotFallbackModalVisible(false);
  }, []);

  const [opponentPhotoUrl, setOpponentPhotoUrl] = useState<string | null>(null);
  const [isRealMatch, setIsRealMatch] = useState<boolean>(false);
  const finishBattleCalledRef = useRef(false);
  /** 撮影者への報酬SKRを profiles に永続化したバトルID（二重付与防止） */
  const prizeCreditedForBattleIdRef = useRef<string | null>(null);
  const pollFailCountRef = useRef(0);
  const POLL_FAIL_THRESHOLD = 5;
  const bgm = useBgm();
  const prevResultModalVisibleRef = useRef(false);

  useEffect(() => {
    // 他タブ利用中に Home の結果モーダルが被さるのを防ぐ。
    if (!isScreenFocused && resultModalVisible) {
      setResultModalVisible(false);
    }
  }, [isScreenFocused, resultModalVisible]);

  useEffect(() => {
    if (resultModalVisible && !prevResultModalVisibleRef.current) {
      prevResultModalVisibleRef.current = true;
      if (resultWin) bgm?.playVictoryJingle();
      else bgm?.playDefeatJingle();
    }
    if (!resultModalVisible) prevResultModalVisibleRef.current = false;
  }, [resultModalVisible, resultWin, bgm]);

  /** MWA のエラーメッセージをユーザー向け種別にマッピング */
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

  // リアルバトル: DB のジャッジ投票をポーリングして表示（Judge タブの投票と連動）
  // 練習モード: デモ用にクライアント側でスコアをシミュレーション
  const POLL_INTERVAL_MS = 1600;
  const FIRST_TO_VOTES = IS_DEMO_MODE ? 1 : 15;
  const BATTLE_TIMEOUT_MS = IS_DEMO_MODE ? 5000 : 15000;
  useEffect(() => {
    if (!inMatch) return;

    const isRealBattle = !!currentBattleId && !practiceMode;

    if (isRealBattle) {
      let cancelled = false;
      pollFailCountRef.current = 0;
      const poll = async () => {
        if (cancelled || !currentBattleId) return;
        try {
          const b = await getBattleStatus(currentBattleId);
          if (cancelled) return;
          pollFailCountRef.current = 0;
          if (!b) return;
          setMyVotes(b.my_votes);
          setOppVotes(b.opp_votes);
          if (b.status === 'completed' && b.result != null) {
            finishBattleCalledRef.current = true;
            resetBattleUiState();
            const didWin = b.result === 'WIN';
            setResultWin(didWin);

            // バトル参加バッジをパートナーモンスターに付与（勝敗問わず）
            const partnerId = activeMonsterId ?? partner?.id ?? null;
            if (partnerId && currentBattleId) {
              const badgeType = modeToBadgeType(selectedMode ?? 'STREET');
              addEvolutionBadge(partnerId, badgeType).catch(() => {});
              const winningSide = didWin ? 'A' : 'B';
              payBonusToWinningJudges(currentBattleId, winningSide).catch(() => {});
            }

            const baseWin = 900;
            const baseLose = 100;
            const multiplier = computeRewardMultiplier(
              (selectedMode ?? 'STREET') as BattleMode,
              partner,
              didWin
            );
            const prize = Math.round((didWin ? baseWin : baseLose) * multiplier);
            setResultPrizeSkr(prize);

            if (!practiceMode && walletAddress && prize > 0 && currentBattleId && prizeCreditedForBattleIdRef.current !== currentBattleId) {
              const ok = await incrementProfileSkr(walletAddress, prize);
              if (ok) prizeCreditedForBattleIdRef.current = currentBattleId;
            }
            if (didWin) {
              setSkrBalance((p: number) => p + prize);
              setMyStats((prev) => ({
                ...prev,
                shooter: {
                  ...prev.shooter,
                  wins: prev.shooter.wins + 1,
                  battles: prev.shooter.battles + 1,
                  rate: Math.round(((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100),
                },
              }));
            } else {
              setMyStats((prev) => ({
                ...prev,
                shooter: {
                  ...prev.shooter,
                  battles: prev.shooter.battles + 1,
                  rate: Math.round((prev.shooter.wins / (prev.shooter.battles + 1)) * 100),
                },
              }));
            }
            setResultModalVisible(true);
            return;
          }
          if (b.my_votes >= FIRST_TO_VOTES || b.opp_votes >= FIRST_TO_VOTES) {
            const isWin = b.my_votes >= b.opp_votes;
            finishBattleCalledRef.current = true;
            try {
              await updateBattleResult({
                battle_id: currentBattleId,
                result: isWin ? 'WIN' : 'LOSE',
                my_votes: b.my_votes,
                opp_votes: b.opp_votes,
              });
            } catch {
              toast.show(t('home.resultSaveFailed'), { title: t('common.error') });
            }
            resetBattleUiState();
            setResultWin(isWin);

            // バトル参加バッジをパートナーモンスターに付与（勝敗問わず）
            const partnerId15 = activeMonsterId ?? partner?.id ?? null;
            if (partnerId15 && currentBattleId) {
              const badgeType15 = modeToBadgeType(selectedMode ?? 'STREET');
              addEvolutionBadge(partnerId15, badgeType15).catch(() => {});
              const winningSide15 = isWin ? 'A' : 'B';
              payBonusToWinningJudges(currentBattleId, winningSide15).catch(() => {});
            }

            const baseWin = 900;
            const baseLose = 100;
            const multiplier = computeRewardMultiplier(
              (selectedMode ?? 'STREET') as BattleMode,
              partner,
              isWin
            );
            const prize = Math.round((isWin ? baseWin : baseLose) * multiplier);
            setResultPrizeSkr(prize);

            if (!practiceMode && walletAddress && prize > 0 && currentBattleId && prizeCreditedForBattleIdRef.current !== currentBattleId) {
              const ok = await incrementProfileSkr(walletAddress, prize);
              if (ok) prizeCreditedForBattleIdRef.current = currentBattleId;
            }
            if (isWin) {
              setSkrBalance((p: number) => p + prize);
              setMyStats((prev) => ({
                ...prev,
                shooter: {
                  ...prev.shooter,
                  wins: prev.shooter.wins + 1,
                  battles: prev.shooter.battles + 1,
                  rate: Math.round(((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100),
                },
              }));
            } else {
              setMyStats((prev) => ({
                ...prev,
                shooter: {
                  ...prev.shooter,
                  battles: prev.shooter.battles + 1,
                  rate: Math.round((prev.shooter.wins / (prev.shooter.battles + 1)) * 100),
                },
              }));
            }
            setResultModalVisible(true);
          }
        } catch {
          if (cancelled) return;
          pollFailCountRef.current += 1;
          if (pollFailCountRef.current >= POLL_FAIL_THRESHOLD) {
            finishBattleCalledRef.current = true;
            resetBattleUiState();
            toast.show(t('home.battleConnectionLost'), { title: t('common.error') });
          }
        }
      };
      const id = setInterval(poll, POLL_INTERVAL_MS);
      poll();
      return () => {
        cancelled = true;
        clearInterval(id);
      };
    }

    // 練習モード: デモ用シミュレーション（スコアはDBに保存しない）
    const interval = setInterval(() => {
      if (!inMatch) return;
      if (Math.random() > 0.5) setMyVotes((p) => p + 1);
      if (Math.random() > 0.5) setOppVotes((p) => p + 1);
    }, 800);
    return () => clearInterval(interval);
  }, [inMatch, currentBattleId, practiceMode, walletAddress, toast, t, resetBattleUiState]);

  // リアルバトル用: タイムアウト（デモ5秒 / 本番15秒）で強制的に結果を確定
  useEffect(() => {
    if (!inMatch || practiceMode || !currentBattleId) return;

    const timeoutId = setTimeout(async () => {
      if (finishBattleCalledRef.current) return;
      try {
        const b = await getBattleStatus(currentBattleId);
        if (!b || b.status === 'completed') return;

        const my = b.my_votes;
        const opp = b.opp_votes;

        let didWin: boolean;
        if (my === opp) {
          didWin = Math.random() > 0.5;
        } else {
          didWin = my > opp;
        }

        finishBattleCalledRef.current = true;
        try {
          await updateBattleResult({
            battle_id: currentBattleId,
            result: didWin ? 'WIN' : 'LOSE',
            my_votes: my,
            opp_votes: opp,
          });
        } catch {
          toast.show(t('home.resultSaveFailed'), { title: t('common.error') });
        }

        resetBattleUiState();
        setResultWin(didWin);

        const partnerIdTimeout = activeMonsterId ?? partner?.id ?? null;
        if (partnerIdTimeout && currentBattleId) {
          addEvolutionBadge(partnerIdTimeout, modeToBadgeType(selectedMode ?? 'STREET')).catch(() => {});
          payBonusToWinningJudges(currentBattleId, didWin ? 'A' : 'B').catch(() => {});
        }

        const baseWin = 900;
        const baseLose = 100;
        const multiplier = computeRewardMultiplier(
          (selectedMode ?? 'STREET') as BattleMode,
          partner,
          didWin
        );
        const prize = Math.round((didWin ? baseWin : baseLose) * multiplier);
        setResultPrizeSkr(prize);

        if (walletAddress && prize > 0 && currentBattleId && prizeCreditedForBattleIdRef.current !== currentBattleId) {
          const ok = await incrementProfileSkr(walletAddress, prize);
          if (ok) prizeCreditedForBattleIdRef.current = currentBattleId;
        }
        if (didWin) {
          setSkrBalance((p: number) => p + prize);
          setMyStats((prev) => ({
            ...prev,
            shooter: {
              ...prev.shooter,
              wins: prev.shooter.wins + 1,
              battles: prev.shooter.battles + 1,
              rate: Math.round(
                ((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100
              ),
            },
          }));
        } else {
          setMyStats((prev) => ({
            ...prev,
            shooter: {
              ...prev.shooter,
              battles: prev.shooter.battles + 1,
              rate: Math.round(
                (prev.shooter.wins / (prev.shooter.battles + 1)) * 100
              ),
            },
          }));
        }
        setResultModalVisible(true);
      } catch {
        if (!finishBattleCalledRef.current) {
          toast.show(t('home.battleConnectionLost'), { title: t('common.error') });
          resetBattleUiState();
        }
      }
    }, BATTLE_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [inMatch, practiceMode, currentBattleId, selectedMode, partner, activeMonsterId, walletAddress, toast, t, setSkrBalance, setMyStats, resetBattleUiState]);

  // 練習モードで 15 点に達したら結果表示
  useEffect(() => {
    if (inMatch && practiceMode && (myVotes >= 15 || oppVotes >= 15)) {
      finishBattle();
    }
  }, [inMatch, practiceMode, myVotes, oppVotes]);

  // ウォレット接続時にプロフィールから戦績を取得
  useEffect(() => {
    if (!walletAddress?.trim()) return;
    getProfile(walletAddress)
      .then((p) => {
        if (!p) return;
        const battles = p.battles_count ?? 0;
        const wins = p.wins ?? 0;
        const rate = battles > 0 ? Math.round((wins / battles) * 100) : 0;
        setMyStats((prev) => ({
          ...prev,
          shooter: {
            wins,
            battles,
            rate,
            rank: p.rank ?? '—',
          },
        }));
      })
      .catch(() => {});
  }, [walletAddress]);

  // 今月のテーマ（バトル用ヘッダー表示）
  const fetchMonthlyTheme = React.useCallback(() => {
    setThemeLoadError(false);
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
        setThemeLoadError(true);
      });
  }, []);

  useEffect(() => {
    fetchMonthlyTheme();
  }, [fetchMonthlyTheme]);

  const connectWallet = async () => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // ハプティック非対応時は無視
    }
    try {
      const { ok, message } = await connectWalletCtx();
      if (!ok) {
        showWalletError({
          message: message ?? undefined,
          kind: mapWalletErrorKind(message),
          onRetry: connectWallet,
        });
        return;
      }
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
      await refreshBalances();
      setWalletConnectedToast(true);
      setTimeout(() => setWalletConnectedToast(false), 2800);
    } catch (e) {
      if (__DEV__) console.error(e);
      showWalletError({
        message: e instanceof Error ? e.message : t('home.connectFailed'),
        kind: 'generic',
        onRetry: connectWallet,
      });
    }
  };

  const handleOpenCamera = () => {
    setShowCameraOverlay(true);
  };

  const handleCameraCapture = (uri: string) => {
    setMyPhotoUri(uri);
    setShowCameraOverlay(false);
  };

  const handleGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (!result.canceled) setMyPhotoUri(result.assets[0].uri);
  };

  const handleEntry = (modeKey: string, practice: boolean = false) => {
    if (!walletAddress && !practice) {
      toast.show(t('home.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    setSelectedMode(modeKey);
    // Keep the last selected photo so users can choose:
    // - reuse immediately, or
    // - retake/select another photo.
    setPracticeMode(practice);
    setModalVisible(true);
  };

  const payEntry = async (currency: 'SOL' | 'SKR') => {
    if (!myPhotoUri) {
      toast.show(t('home.selectPhotoFirst'), { title: t('common.error') });
      return;
    }
    if (!selectedMode) return;

    setIsSearching(true);
    setModalVisible(false);

    try {
      const rate = RATES[selectedMode];
      const amount = currency === 'SOL' ? rate.sol : rate.skr;
      const modeForInsert = selectedMode === 'MUSEUM' ? 'WORLD' : selectedMode;

      // 練習モード: オンチェーン送金はスキップするが、Supabase に保存してジャッジキューに載せる
      if (practiceMode) {
        const creatorAddr = walletAddress ?? 'practice-user';
        const photoUrl = await uploadBattlePhoto(myPhotoUri, creatorAddr);
        const inserted = await insertBattle({
          creator_address: creatorAddr,
          mode: modeForInsert as 'STREET' | 'GALLERY' | 'WORLD',
          amount_sol: 0,
          photo_url: photoUrl,
          tx_signature: 'demo-sig',
          status: 'active',
          tier: 'street',
        });
        setIsSearching(false);
        if (inserted) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast.show(t('home.practiceUploadedToJudge'), { title: t('common.success') });
        } else {
          toast.show(t('home.txOrUploadFailed'), { title: t('common.error') });
        }
        return;
      }

      // 1. 写真を Supabase Storage にアップロード
      if (!walletAddress) throw new Error('Wallet not connected');
      const photoUrl = await uploadBattlePhoto(myPhotoUri, walletAddress);

      // 2. エントリー料を SOL / SKR で送金（Devnet）。デモモード時は仮想SKRで署名スキップ
      let signature: string;
      if (IS_DEMO_MODE) {
        signature = 'demo-sig-virtual-skr';
      } else {
        signature = await createAndSignTransaction({
          currency,
          amount,
        });
      }

      // 3. バトルを DB に登録
      const inserted = await insertBattle({
        creator_address: walletAddress,
        mode: modeForInsert as 'STREET' | 'GALLERY' | 'WORLD',
        amount_sol: currency === 'SOL' ? amount : 0,
        photo_url: photoUrl,
        tx_signature: signature,
      });
      if (!inserted) throw new Error('Failed to create battle');
      setCurrentBattleId(inserted.id);
      await refreshBalances();
      setMatchmakingPhase('matching');
      await startMatchmaking({
        photoUrl,
        battleId: inserted.id,
        mode: modeForInsert as 'STREET' | 'GALLERY' | 'WORLD',
      });
    } catch (error) {
      if (__DEV__) console.error(error);
      toast.show(error instanceof Error ? error.message : t('home.txOrUploadFailed'), { title: t('home.paymentError') });
      setIsSearching(false);
      setMatchmakingPhase('payment');
    }
  };

  const startMatchmaking = async (params: {
    photoUrl: string;
    battleId: string;
    mode: 'STREET' | 'GALLERY' | 'WORLD';
  }) => {
    const searchStart = Date.now();
    const { photoUrl, battleId, mode } = params;
    const walletAddr = walletAddress ?? '';
    let resolvedOpponentPhotoUrl: string | null = null;
    let matchedWithRealPlayer = false;

    try {
      const found = await getOneSearchingBattleForMatchmaking(walletAddr, mode);
      if (found) {
        const claimed = await updateBattleWithPlayer2(found.id, walletAddr, photoUrl);
        if (claimed) {
          const ourUpdated = await updateBattleWithPlayer2(battleId, found.creator_address, found.photo_url);
          if (ourUpdated) {
            resolvedOpponentPhotoUrl = found.photo_url;
            matchedWithRealPlayer = true;
          }
        }
      }
    } catch {
      // Fallback to Bot on any error
    }

    if (resolvedOpponentPhotoUrl === null) {
      const botResult = await fillBattleWithBot(battleId);
      if (botResult.ok) {
        resolvedOpponentPhotoUrl = BOT_OPPONENT_PHOTO_URL;
        setBotFallbackModalVisible(true);
      }
    }

    const elapsed = Date.now() - searchStart;
    const minDisplayMs = 2000;
    if (elapsed < minDisplayMs) {
      await new Promise((r) => setTimeout(r, minDisplayMs - elapsed));
    }

    setOpponentPhotoUrl(resolvedOpponentPhotoUrl);
    setIsRealMatch(matchedWithRealPlayer);
    setMatchmakingPhase('payment');
    setIsSearching(false);
    finishBattleCalledRef.current = false;
    setInMatch(true);
    setMyVotes(0);
    setOppVotes(0);
    setRivalStats({
      shooter: {
        wins: 0,
        battles: 0,
        rate: myStats.shooter.rate + (Math.floor(Math.random() * 10) - 5),
        rank: myStats.shooter.rank,
      },
      judge: { correct: 0, total: 0, rate: 0, rank: '-' },
    });
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // ignore
    }
  };
  const finishBattle = async () => {
    if (finishBattleCalledRef.current) return;
    finishBattleCalledRef.current = true;

    const isWin = myVotes >= oppVotes;
    const battleId = currentBattleId;

    const baseWin = 900;
    const baseLose = 100;
    const multiplier = !practiceMode
      ? computeRewardMultiplier((selectedMode ?? 'STREET') as BattleMode, partner, isWin)
      : 1;
    const prizeSkr = isWin && !practiceMode ? Math.round(baseWin * multiplier) : isWin && practiceMode ? 0 : baseLose;

    if (battleId && !practiceMode) {
      await updateBattleResult({
        battle_id: battleId,
        result: isWin ? 'WIN' : 'LOSE',
        my_votes: myVotes,
        opp_votes: oppVotes,
      });
      setCurrentBattleId(null);
    }
    setInMatch(false);

    if (!practiceMode && walletAddress && prizeSkr > 0 && battleId && prizeCreditedForBattleIdRef.current !== battleId) {
      const ok = await incrementProfileSkr(walletAddress, prizeSkr);
      if (ok) prizeCreditedForBattleIdRef.current = battleId;
    }
    if (isWin && !practiceMode) {
      setSkrBalance((p: number) => p + prizeSkr);
      setMyStats(prev => ({
        ...prev,
        shooter: { ...prev.shooter, wins: prev.shooter.wins + 1, battles: prev.shooter.battles + 1, rate: Math.round(((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100) }
      }));
    } else {
      setMyStats(prev => ({
        ...prev,
        shooter: { ...prev.shooter, battles: prev.shooter.battles + 1, rate: Math.round((prev.shooter.wins / (prev.shooter.battles + 1)) * 100) }
      }));
    }

    setIsSearching(false);
    setMatchmakingPhase('payment');
    setOpponentPhotoUrl(null);
    setIsRealMatch(false);
    setResultWin(isWin);
    setResultPrizeSkr(prizeSkr);
    setResultModalVisible(true);
  };

  const onResultModalClose = () => {
    setResultModalVisible(false);
    finishBattleCalledRef.current = false;
    resetBattleUiState();
  };

  const onResultRetry = () => {
    setResultModalVisible(false);
    finishBattleCalledRef.current = false;
    setMyVotes(0);
    setOppVotes(0);
    resetBattleUiState();
  };

  useFocusEffect(
    useCallback(() => {
      if (!currentBattleId || !inMatch) return;
      getBattleStatus(currentBattleId)
        .then(async (b) => {
          if (b?.status !== 'completed' || b.result == null) return;
          setMyVotes(b.my_votes);
          setOppVotes(b.opp_votes);
          const didWin = b.result === 'WIN';
          setResultWin(didWin);

          const baseWin = 900;
          const baseLose = 100;
          const multiplier = computeRewardMultiplier(
            (selectedMode ?? 'STREET') as BattleMode,
            partner,
            didWin
          );
          const prize = Math.round((didWin ? baseWin : baseLose) * multiplier);
          setResultPrizeSkr(prize);
          resetBattleUiState();
          if (walletAddress && prize > 0 && currentBattleId && prizeCreditedForBattleIdRef.current !== currentBattleId) {
            const ok = await incrementProfileSkr(walletAddress, prize);
            if (ok) prizeCreditedForBattleIdRef.current = currentBattleId;
          }
          if (didWin) {
            setSkrBalance((p: number) => p + prize);
            setMyStats((prev) => ({
              ...prev,
              shooter: {
                ...prev.shooter,
                wins: prev.shooter.wins + 1,
                battles: prev.shooter.battles + 1,
                rate: Math.round(((prev.shooter.wins + 1) / (prev.shooter.battles + 1)) * 100),
              },
            }));
          } else {
            setMyStats((prev) => ({
              ...prev,
              shooter: {
                ...prev.shooter,
                battles: prev.shooter.battles + 1,
                rate: Math.round((prev.shooter.wins / (prev.shooter.battles + 1)) * 100),
              },
            }));
          }
          setResultModalVisible(true);
          finishBattleCalledRef.current = true;
        })
        .catch(() => {});
  }, [currentBattleId, inMatch, resetBattleUiState, walletAddress])
  );

  const renderHome = () => (
    <ScrollView style={styles.scroll}>
      <LiveTicker />
      <View style={styles.hero}>
        <ConcentricCircleLogo size={100} marginBottom={14} />
        <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
        <Text style={styles.heroTagline}>{t('home.heroTagline')}</Text>
        <View style={styles.heroEventPill}>
          <Text style={styles.heroEvent}>{t('home.heroEvent')}</Text>
        </View>
      </View>
      {themeLoadError && (
        <ErrorRetryBanner
          message={t('common.networkError')}
          retryLabel={t('common.retry')}
          onRetry={fetchMonthlyTheme}
        />
      )}
      {walletConnectedToast && (
        <View style={styles.toastBanner}>
          <Text style={styles.toastBannerText}>✓ {t('home.walletConnected')}</Text>
        </View>
      )}
      {!walletAddress ? (
        <View style={styles.connectSection}>
          <Text style={styles.quickStartTitle}>{t('home.tryFirst')}</Text>
          <GlassCard style={styles.practiceFirstCard}>
            <PressableScale
              style={styles.practiceFirstBtn}
              onPress={() => handleEntry('STREET', true)}
              accessibilityRole="button"
              accessibilityLabel={t('home.practiceMode')}
            >
              <Text style={styles.practiceFirstBtnText}>{t('home.practiceMode')}</Text>
              <Text style={styles.practiceFirstBtnSub}>{t('home.practiceModeSub')}</Text>
            </PressableScale>
          </GlassCard>
          <View style={styles.connectDivider}>
            <View style={styles.connectDividerLine} />
            <Text style={styles.connectDividerText}>{t('common.or')}</Text>
            <View style={styles.connectDividerLine} />
          </View>
          <Text style={styles.connectHint}>{t('home.connectHint')}</Text>
          <NeonButton onPress={connectWallet}>
            {t('common.connectWallet')}
          </NeonButton>
          <View style={styles.mwaBadge}>
            <Text style={styles.mwaBadgeText}>⚡ Solana Mobile Wallet Adapter (MWA)</Text>
          </View>
          <TouchableOpacity
            style={styles.recoveryInlineLink}
            onPress={() => router.push('/help-feedback')}
            activeOpacity={0.85}
          >
            <Text style={styles.recoveryInlineLinkText}>{t('home.recoveryHelpCta')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting}>{t('home.welcomeBack')}</Text>
          <Text style={styles.greetingSub}>SOL {solBalance.toFixed(4)} / SKR {skrBalance}</Text>
          <View style={styles.mwaConnectedBadge}>
            <Text style={styles.mwaConnectedBadgeText}>⚡ MWA</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <PressableScale
            style={[styles.profileQuickBtn, styles.secondaryQuickBtn]}
            onPress={() => router.push('/(tabs)/judge')}
            accessibilityRole="button"
            accessibilityLabel={t('tabs.judge')}
          >
            <Text style={[styles.profileQuickBtnText, styles.secondaryQuickBtnText]}>{t('tabs.judge')}</Text>
          </PressableScale>
          <PressableScale
            style={styles.profileQuickBtn}
            onPress={() => router.push('/(tabs)/profile')}
            accessibilityRole="button"
            accessibilityLabel={t('profile.myProfile')}
          >
            <Text style={styles.profileQuickBtnText}>{t('profile.myProfile')}</Text>
          </PressableScale>
        </View>
      </View>

      {/* --- 🐉 追加: 相棒モンスター表示エリア --- */}
      {partner && (
        <PressableScale onPress={handlePetMonster} style={styles.partnerCardWrap}>
          <GlassCard style={styles.partnerCard}>
            <View style={styles.partnerHeader}>
              <View style={[styles.typeBadge, { backgroundColor: getMonsterTypeColor(getPartnerDisplayType(partner)) }]}>
                <Text style={styles.typeText}>{getPartnerDisplayType(partner)}</Text>
              </View>
              {getPartnerDisplayType(partner) !== 'EGG' && (
                <Text style={styles.partnerLevel}>Lv.{partner.level}</Text>
              )}
            </View>
            <View style={styles.partnerBody}>
              <View style={styles.partnerImageContainer}>
                <SafeImage
                  source={getPartnerImageSource(partner)}
                  style={styles.partnerImage}
                  resizeMode="cover"
                />
                <View style={styles.moodBadge}>
                  <Text style={{ fontSize: 12 }}>{partner.mood === 'HAPPY' ? '😊' : '😐'}</Text>
                </View>
              </View>
              <View style={styles.partnerInfo}>
                <Text style={styles.partnerName}>{getPartnerDisplayName(partner)}</Text>
                {getPartnerDisplayType(partner) !== 'EGG' && (
                  <View style={styles.expContainer}>
                    <View style={styles.expBarBg}>
                      <View style={[styles.expBarFill, { width: `${(partner.currentExp / partner.nextLevelExp) * 100}%` }]} />
                    </View>
                    <Text style={styles.expText}>
                      EXP: {partner.currentExp} / {partner.nextLevelExp}
                    </Text>
                  </View>
                )}
                <Text style={styles.partnerMessage}>"Let's take a photo!"</Text>
              </View>
            </View>
          </GlassCard>
        </PressableScale>
      )}

      {monthlyThemeTitle && (
        <GlassCard style={styles.themeBox}>
          <Text style={styles.themeLabel}>{t('home.monthlyTheme')}</Text>
          <Text style={styles.themeTitle}>{monthlyThemeTitle}</Text>
          {monthlyThemeDesc ? (
            <Text style={styles.themeDesc} numberOfLines={2}>{monthlyThemeDesc}</Text>
          ) : null}
        </GlassCard>
      )}

          {inMatch && myPhotoUri ? (
            <HomeBattleCard
              myPhotoUri={myPhotoUri}
              myVotes={myVotes}
              oppVotes={oppVotes}
              rivalRate={rivalStats?.shooter.rate}
              modeLabel={`${selectedMode ? t(TIER_KEYS[selectedMode] ?? 'home.tierStreet') : ''} · ${t('home.you')} vs ${t('home.rival')}`}
              opponentPhotoUrl={opponentPhotoUrl}
              isRealMatch={isRealMatch}
              isMatching={matchmakingPhase === 'matching' && !opponentPhotoUrl}
              labels={{
                battleInProgress: t('home.battleInProgress'),
                rivalRate: t('home.rivalRate'),
                you: t('home.you'),
                rival: t('home.rival'),
                firstTo15: t('home.firstTo15'),
                matchingOpponent: t('home.searchingOpponent'),
              }}
              votesFromJudgeLabel={!practiceMode ? t('home.votesFromJudge') : null}
            />
          ) : isSearching ? (
            <HomeSearchingBox
              phase={matchmakingPhase}
              labels={{
                sendingTx: t('home.sendingTx'),
                confirmInWallet: t('home.confirmInWallet'),
                searchingOpponent: t('home.searchingOpponent'),
              }}
            />
          ) : (
            <HomeModeCards
              rates={RATES}
              tierKeys={TIER_KEYS}
              onEntry={handleEntry}
              onPractice={() => handleEntry('STREET', true)}
              labels={{
                readyToBattle: t('home.readyToBattle'),
                entry: t('home.entry'),
                practiceMode: t('home.practiceMode'),
                practiceTrial: t('home.practiceTrial'),
              }}
              t={t}
            />
          )}
        </>
      )}
    </ScrollView>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Screen>
        <FadeInView>
        {renderHome()}
        </FadeInView>

        {walletErrorModal}

        <CameraCaptureOverlay
          visible={showCameraOverlay}
          onCapture={handleCameraCapture}
          onCancel={() => setShowCameraOverlay(false)}
          labels={{
            cancel: t('camera.cancel'),
            takePhoto: t('camera.takePhoto'),
            permissionTitle: t('camera.permissionTitle'),
            permissionMessage: t('camera.permissionMessage'),
            permissionButton: t('camera.permissionButton'),
          }}
        />

        <PracticeResultModal
          visible={resultModalVisible && isScreenFocused}
          result={resultWin ? 'win' : 'lose'}
          prizeSkr={resultPrizeSkr}
          variant={practiceMode ? 'practice' : 'real'}
          onRetry={onResultRetry}
          onClose={onResultModalClose}
          onCheckProfile={() => {
            onResultModalClose();
            router.push('/(tabs)/profile');
          }}
        />

        <EntryModal
          visible={modalVisible}
          selectedModeName={selectedMode ? RATES[selectedMode].name : ''}
          myPhotoUri={myPhotoUri}
          practiceMode={practiceMode}
          rates={RATES}
          selectedMode={selectedMode}
          onCamera={handleOpenCamera}
          onGallery={handleGallery}
          onPaySol={() => payEntry('SOL')}
          onPaySkr={() => payEntry('SKR')}
          onPracticeSubmit={() => payEntry('SOL')}
          onClose={() => setModalVisible(false)}
          labels={{
            entryBattle: t('home.entryBattle'),
            paymentMethod: t('common.paymentMethod'),
            cancel: t('common.cancel'),
            selectPhoto: t('home.selectPhoto'),
            camera: t('home.camera'),
            gallery: t('home.gallery'),
            practiceMode: t('home.practiceMode'),
          }}
        />

        <Modal
          transparent
          animationType="fade"
          visible={botFallbackModalVisible}
          onRequestClose={() => setBotFallbackModalVisible(false)}
        >
          <View style={styles.botFallbackBackdrop}>
            <View style={styles.botFallbackModal}>
              <Text style={styles.botFallbackTitle}>対戦相手が見つかりませんでした</Text>
              <Text style={styles.botFallbackText}>
                今回は Bot（B）との対戦で開始します。
              </Text>
              <NeonButton onPress={() => setBotFallbackModalVisible(false)}>
                {t('common.close')}
              </NeonButton>
            </View>
          </View>
        </Modal>
      </Screen>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, paddingVertical: Spacing.lg },
  hero: {
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: COLORS.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  heroTagline: { color: COLORS.textDim, fontSize: 13, marginTop: 4, letterSpacing: 0.5 },
  heroEventPill: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  heroEvent: { color: COLORS.border, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' },
  toastBanner: {
    backgroundColor: COLORS.success,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  toastBannerText: { color: '#000', fontWeight: '800', fontSize: 14 },
  connectSection: { alignItems: 'center', marginTop: 8 },
  quickStartTitle: { color: COLORS.textDim, fontSize: 12, fontWeight: 'bold', marginBottom: 12 },
  practiceFirstCard: { width: '100%', marginBottom: Spacing.lg },
  practiceFirstBtn: { width: '100%', minHeight: 44, justifyContent: 'center' },
  practiceFirstBtnText: { color: COLORS.primary, fontWeight: '900', fontSize: 18, letterSpacing: 1 },
  practiceFirstBtnSub: { color: COLORS.textDim, fontSize: 12, marginTop: 6 },
  recoveryInlineLink: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  recoveryInlineLinkText: { color: COLORS.textDim, fontSize: 12, fontWeight: '700' },
  connectDivider: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, width: '100%' },
  connectDividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  connectDividerText: { color: COLORS.textDim, fontSize: 12, marginHorizontal: 12 },
  connectHint: { color: COLORS.textDim, fontSize: 14, marginBottom: 16 },
  mwaBadge: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(153,69,255,0.5)',
    backgroundColor: 'rgba(153,69,255,0.1)',
    alignSelf: 'center',
  },
  mwaBadgeText: {
    color: 'rgba(200,160,255,0.9)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  mwaConnectedBadge: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(153,69,255,0.4)',
    backgroundColor: 'rgba(153,69,255,0.1)',
  },
  mwaConnectedBadgeText: {
    color: 'rgba(200,160,255,0.85)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  headerLeft: { flex: 1, paddingRight: 12 },
  headerActions: { alignItems: 'flex-end', gap: 8 },
  greeting: { color: COLORS.text, fontSize: 18, fontWeight: '900' },
  greetingSub: { color: COLORS.textDim, fontSize: 12, marginTop: 4 },
  profileQuickBtn: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: Radius.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0,243,255,0.08)',
  },
  profileQuickBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  secondaryQuickBtn: {
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  secondaryQuickBtnText: { color: COLORS.text },
  themeBox: { marginBottom: Spacing.md },
  themeLabel: { color: COLORS.textDim, fontSize: 11, marginBottom: 4 },
  themeTitle: { color: COLORS.primary, fontSize: 16, fontWeight: 'bold' },
  themeDesc: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  // --- 🐉 モンスターカード用スタイル ---
  partnerCardWrap: {
    marginBottom: Spacing.md,
  },
  partnerCard: {
    padding: Spacing.lg,
    backgroundColor: 'rgba(30, 30, 30, 0.6)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  partnerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  typeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  partnerLevel: {
    color: COLORS.gold,
    fontWeight: '900',
    fontSize: 16,
    fontStyle: 'italic',
    textShadowColor: 'rgba(255, 215, 0, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  partnerBody: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partnerImageContainer: {
    position: 'relative',
    marginRight: 16,
  },
  partnerImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  moodBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  partnerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  partnerName: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  expContainer: {
    marginBottom: 6,
  },
  expBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    marginBottom: 4,
    overflow: 'hidden',
  },
  expBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  expText: {
    color: COLORS.textDim,
    fontSize: 10,
    textAlign: 'right',
  },
  partnerMessage: {
    color: COLORS.textDim,
    fontSize: 12,
    fontStyle: 'italic',
  },
  botFallbackBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  botFallbackModal: {
    width: '100%',
    maxWidth: 360,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBg,
    gap: Spacing.md,
  },
  botFallbackTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  botFallbackText: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});