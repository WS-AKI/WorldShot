import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  View,
  Image,
  Dimensions,
  Pressable,
  FlatList,
  Modal,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
  withDelay,
  withRepeat,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWallet } from '@/contexts/wallet-context';
import { usePartner } from '@/contexts/partner-context';
import { useLocale } from '@/contexts/locale-context';
import { useToast } from '@/components/ui/Toast';
import { DEMO_INITIAL_SKR, GAME_SETTINGS, IS_DEMO_MODE, MONSTER_TYPES } from '@/src/config/gameConfig';
import { getMyMonsters, hatchEgg, debugForceEvolve, debugResetAccount, imprintHatchToBaby, debugRevertToBaby, type MonsterRow } from '@/lib/supabase-monsters';
import { getMonsterImage, getEggImageFromRank, getMonsterImageFromKey, type MonsterStage, type MonsterRarity } from '@/src/utils/monsterAssets';
import { MONSTER_ASSETS } from '@/assets/monsterAssets';
import * as ImagePicker from 'expo-image-picker';
import { getDominantColorFromUri, rgbToElement, type HatchElement } from '@/lib/hatch-color';
import { CameraCaptureOverlay } from '@/components/CameraCaptureOverlay';
import { decrementProfileSkr } from '@/lib/supabase-profiles';
import { Screen } from '@/components/ui/Screen';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { EvolutionEffectOverlay } from '@/components/EvolutionEffectOverlay';
import { COLORS, Spacing } from '@/constants/design';
import { getShowDemoButtonLabels } from '@/lib/demo-ui-prefs';
import { Audio, Video, ResizeMode } from 'expo-av';
import {
  getCrackLeadMs,
  getSummonVideoConfig,
  getVideoRevealDelayMs,
  normalizeEggRank,
  SUMMON_SOUND_BY_LAYER,
  type EggRank,
  type SummonSfxLayer,
} from '@/src/config/summon-effects';

const EGG_IMAGE_URL = 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494?w=800&q=80';
const EGG_PRICE_SKR = 300;
const LEGENDARY_GOLD = '#ffd700';
const LEGENDARY_GLOW = 'rgba(255, 215, 0, 0.4)';
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const TOP_SECTION_HEIGHT = Math.floor(SCREEN_HEIGHT * 0.6);
const EGG_SIZE = Math.min(SCREEN_WIDTH * 0.75, 320);
const ANIM_SHAKE_MS = 800;
const ANIM_FLASH_MS = 1200;
const ANIM_TOTAL_MS = 2500;
const OWNED_ITEM_SIZE = 72;
const EVOLUTION_UR_FIRE_VIDEO = require('@/assets/videos/effects/evolution-ur-fire-ground-cracks-watermarked.mp4');
const EVOLUTION_SR_DARK_VIDEO = require('@/assets/videos/effects/evolution-sr-dark-singularity-watermarked.mp4');
const EVOLUTION_SR_WATER_VIDEO = require('@/assets/videos/effects/evolution-sr-water-spiraling-watermarked.mp4');
const UR_HATCH_TRANSITION_VIDEO = require('@/assets/videos/effects/summon-ur-all-energy-watermarked.mp4');
const PRIMAL_REX_MONSTER_KEY = 'ur_fire_01';

type Phase = 'IDLE' | 'ANIMATING' | 'RESULT';
type AnimationState = 'idle' | 'charging' | 'exploding';

export type Rarity = 'common' | 'rare' | 'legendary';

type ResultMonster = {
  id: string;
  name: string;
  imageUri: string;
  type: string;
  level: number;
  currentExp: number;
  nextLevelExp: number;
  rarity: Rarity;
  egg_rank?: string | null;
  status?: 'EGG' | 'BABY' | 'HATCHED' | 'ADULT';
  monster_key?: string | null;
};

type ResultHatchPhase = 'idle' | 'analyzing' | 'hatching' | 'done';
type DemoMode = 'short' | 'full';
const DEMO_ELEMENT_CYCLE: HatchElement[] = ['FIRE', 'WATER', 'THUNDER', 'DARK'];

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getRarity(row: MonsterRow): Rarity {
  // 新しいロジック: egg_rank を優先的に使用
  if (row.egg_rank) {
    const rank = row.egg_rank.toLowerCase();
    if (rank === 'ur') return 'legendary';
    if (rank === 'sr') return 'rare';
    if (rank === 'r') return 'rare';
    return 'common';
  }
  // フォールバック: 旧ロジック
  if (row.type === 'LIGHT' || row.style === 'MYSTICAL') return 'legendary';
  if (row.type !== 'EGG') return 'rare';
  return 'common';
}

function getRankFromRarity(rarity: Rarity): 'ur' | 'sr' | 'r' | 'n' {
  if (rarity === 'legendary') return 'ur';
  if (rarity === 'rare') return 'sr';
  return 'n';
}

/** 成長段階に応じた表示名: EGG → Mystery Egg, BABY → [Element] Hatchling, ADULT → [Element] [Species] */
function getDisplayName(row: MonsterRow): string {
  const status = row.status ?? 'EGG';
  const typeKey = (row.type && row.type !== 'EGG' ? row.type : 'FIRE') as keyof typeof MONSTER_TYPES;
  const info = MONSTER_TYPES[typeKey] ?? { element: 'Unknown', species: 'Beast' };
  if (status === 'EGG') return 'Mystery Egg';
  if (status === 'BABY' || status === 'HATCHED') return `${info.element} Hatchling`;
  return `${info.element} ${info.species}`;
}

function mapRowToResult(row: MonsterRow): ResultMonster {
  const name = getDisplayName(row);
  return {
    id: row.id,
    name,
    imageUri: row.image_url?.trim() || '',
    type: row.type,
    level: row.level ?? 1,
    currentExp: row.current_exp ?? 0,
    nextLevelExp: row.next_level_exp ?? 100,
    rarity: getRarity(row),
    egg_rank: row.egg_rank ?? null,
    status: row.status ?? 'EGG',
    monster_key: (row as any).monster_key ?? null,
  };
}

/** EGG/BABY/ADULT は常にローカルアセットを優先。DB の image_url（Unsplash）は参照せず、表示が確実にできるようにする。 */
function getMonsterImageSource(row: MonsterRow): { uri: string } | number {
  const stage = (row.status ?? 'EGG') as MonsterStage;
  const useLocal = stage === 'EGG' || stage === 'BABY' || stage === 'HATCHED' || stage === 'ADULT';
  if (useLocal) {
    // 卵は egg_rank を優先してレアリティ別の卵画像を使う（sr なども反映）
    if (stage === 'EGG' && row.egg_rank) {
      try {
        return getEggImageFromRank(row.egg_rank);
      } catch {
        // フォールバックは従来ロジックに任せる
      }
    }
    // monster_key があれば、IDベースの baby/adult 画像を優先して使う
    if (row.monster_key && (stage === 'BABY' || stage === 'HATCHED' || stage === 'ADULT')) {
      const keyStage = stage === 'ADULT' ? 'adult' : 'baby';
      return getMonsterImageFromKey(row.monster_key, keyStage) as { uri: string } | number;
    }
    return getMonsterImage({
      stage,
      type: row.type,
      rarity: getRarity(row) as MonsterRarity,
    }) as { uri: string } | number;
  }
  const url = row.image_url?.trim();
  if (url && url.startsWith('http')) return { uri: url };
  return getMonsterImage({ stage: 'EGG', type: row.type, rarity: 'COMMON' }) as { uri: string } | number;
}

function getResultMonsterImageSource(rm: ResultMonster): { uri: string } | number {
  const stage = (rm.status === 'BABY' || rm.status === 'HATCHED' ? 'BABY' : rm.status === 'ADULT' ? 'ADULT' : 'EGG') as MonsterStage;
  // 結果表示も monster_key があれば ID ベース画像を優先
  if (rm.monster_key && (stage === 'BABY' || stage === 'ADULT')) {
    const keyStage = stage === 'ADULT' ? 'adult' : 'baby';
    return getMonsterImageFromKey(rm.monster_key, keyStage) as { uri: string } | number;
  }
  return getMonsterImage({
    stage,
    type: rm.type,
    rarity: rm.rarity as MonsterRarity,
  }) as { uri: string } | number;
}

function getEvolutionVideoSourceForMonster(monster: MonsterRow | null): number | undefined {
  if (!monster) return undefined;
  const isEvolvableStage = monster.status === 'BABY' || monster.status === 'HATCHED';
  if (!isEvolvableStage) return undefined;
  const key = (monster.monster_key ?? '').toLowerCase();
  const name = (monster.name ?? '').toLowerCase();
  const type = (monster.type ?? '').toUpperCase();
  const rank = normalizeEggRank(monster.egg_rank ?? null);
  const isSrFamily = rank === 'sr' || key.startsWith('sr_');
  const isSrDark = key.startsWith('sr_dark_') || (isSrFamily && type === 'DARK');
  const isSrWater = key.startsWith('sr_water_') || (isSrFamily && type === 'WATER');
  if (isSrDark) return EVOLUTION_SR_DARK_VIDEO;
  if (isSrWater) return EVOLUTION_SR_WATER_VIDEO;
  const isPrimalRex = key === PRIMAL_REX_MONSTER_KEY || name.includes('primal rex');
  const isLegacyUrFire = !key && rank === 'ur' && monster.type === 'FIRE';
  const isLikelyPrimalRexLegacy = !key && !rank && monster.type === 'FIRE' && name.includes('rex');
  if (isPrimalRex || isLegacyUrFire || isLikelyPrimalRexLegacy) return EVOLUTION_UR_FIRE_VIDEO;
  return undefined;
}

function isUrEggRank(rank: string | null | undefined): boolean {
  return normalizeEggRank(rank) === 'ur';
}

function getEvolutionPhaseDurationsMs(monster: MonsterRow): {
  concentration: number;
  transformation: number;
  explosion: number;
} {
  const key = (monster.monster_key ?? '').toLowerCase();
  const type = (monster.type ?? '').toUpperCase();
  const rank = normalizeEggRank(monster.egg_rank ?? null);
  const isSrFamily = rank === 'sr' || key.startsWith('sr_');
  const isSrDark = key.startsWith('sr_dark_') || (isSrFamily && type === 'DARK');
  const isSrWater = key.startsWith('sr_water_') || (isSrFamily && type === 'WATER');
  if (isSrDark) {
    // Dark singularity video is longer; keep it on screen.
    return { concentration: 2400, transformation: 1900, explosion: 1200 };
  }
  if (isSrWater) {
    return { concentration: 2100, transformation: 1600, explosion: 1000 };
  }
  return { concentration: 1500, transformation: 1200, explosion: 800 };
}

/**
 * モンスターごとの「曼荼羅オーラ」設定を返す。
 * - ベース色は擬似的に Street / Gallery / Museum に対応させる。
 * - 形は固定だが、rotation を monster.id ベースのハッシュで少しだけ変えて「世界で1つだけ」感を出す。
 * - LinearGradient を使わずに、背景色とリングの borderColor だけで表現する。
 */
function getMonsterAuraConfig(row: MonsterRow) {
  const rarity = getRarity(row);
  // ur = Museum, sr = Gallery, それ以外 = Street という簡易マッピング
  let palette: 'street' | 'gallery' | 'museum' = 'street';
  if (rarity === 'UR' || rarity === 'LEGENDARY') palette = 'museum';
  else if (rarity === 'SR' || rarity === 'RARE') palette = 'gallery';

  let bgColor = '#001018';
  let outerColor = 'rgba(0,243,255,0.7)';
  let innerColor = 'rgba(0,243,255,0.4)';

  switch (palette) {
    case 'street':
      bgColor = '#001018';
      outerColor = 'rgba(0,243,255,0.7)';
      innerColor = 'rgba(0,243,255,0.4)';
      break;
    case 'gallery':
      bgColor = '#130013';
      outerColor = 'rgba(191,0,255,0.7)';
      innerColor = 'rgba(255,0,200,0.45)';
      break;
    case 'museum':
      bgColor = '#171000';
      outerColor = 'rgba(255,215,0,0.7)';
      innerColor = 'rgba(255,184,0,0.45)';
      break;
  }

  const seedSource = row.id || row.image_url || `${row.created_at}`;
  let hash = 0;
  for (let i = 0; i < seedSource.length; i++) {
    hash = (hash * 31 + seedSource.charCodeAt(i)) | 0;
  }
  const outerRotation = (hash % 40) - 20; // -20〜19度
  const innerRotation = ((hash >> 3) % 60) - 30; // -30〜29度

  return {
    bgColor,
    outerColor,
    innerColor,
    outerRotation,
    innerRotation,
    palette,
  };
}

export default function GachaScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const toast = useToast();
  const { walletAddress, skrBalance, setSkrBalance } = useWallet();
  const { activeMonsterId, setActiveMonsterId } = usePartner();
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [summonLoading, setSummonLoading] = useState(false);
  const [ownedMonsters, setOwnedMonsters] = useState<MonsterRow[]>([]);
  const [resultMonster, setResultMonster] = useState<ResultMonster | null>(null);
  const [selectedMonster, setSelectedMonster] = useState<MonsterRow | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [fullViewVisible, setFullViewVisible] = useState(false);
  const [evolveLoading, setEvolveLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [hatchPhase, setHatchPhase] = useState<'idle' | 'shaking' | 'flash' | 'baby'>('idle');
  const [evoPhase, setEvoPhase] = useState<'idle' | 'concentration' | 'transformation' | 'explosion' | 'fanfare'>('idle');
  const [evolvedToAdult, setEvolvedToAdult] = useState(false);
  const pendingResultRef = useRef<ResultMonster | null>(null);
  const summonSfxRef = useRef<Record<SummonSfxLayer, Partial<Record<EggRank, Audio.Sound>>>>({
    charge: {},
    crack: {},
  });
  const summonSfxTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  type HatchFlowStep = 'idle' | 'camera' | 'confirm' | 'analyzing' | 'element' | 'hatching';
  const [hatchFlow, setHatchFlow] = useState<HatchFlowStep>('idle');
  const [hatchPhotoUri, setHatchPhotoUri] = useState<string | null>(null);
  const [hatchDetectedElement, setHatchDetectedElement] = useState<HatchElement | null>(null);
  const pendingHatchMonsterRef = useRef<MonsterRow | null>(null);

  // ガチャ結果画面からの孵化（Hatch with Photo）
  const [resultHatchPhotoUri, setResultHatchPhotoUri] = useState<string | null>(null);
  const [resultHatchPhase, setResultHatchPhase] = useState<ResultHatchPhase>('idle');
  const [resultHatchElement, setResultHatchElement] = useState<HatchElement | null>(null);
  const demoElementCycleRef = useRef(0);
  const [demoSequenceRunning, setDemoSequenceRunning] = useState(false);
  const [demoSequenceLabel, setDemoSequenceLabel] = useState('');
  const [demoSequenceStep, setDemoSequenceStep] = useState(0);
  const [demoElapsedSec, setDemoElapsedSec] = useState(0);
  const [demoSequenceMode, setDemoSequenceMode] = useState<DemoMode>('short');
  const [showDemoButtonLabels, setShowDemoButtonLabels] = useState(true);
  const resultHatchShakeX = useSharedValue(0);
  const resultHatchFlashOpacity = useSharedValue(0);

  const shakeX = useSharedValue(0);
  const shakeY = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const modalShakeX = useSharedValue(0);
  const modalFlashOpacity = useSharedValue(0);
  const fanfareScale = useSharedValue(0);
  const fanfareFlip = useSharedValue(0);
  const fanfareFloat = useSharedValue(0);
  
  // ガチャ演出用のアニメーション値
  const [animationState, setAnimationState] = useState<AnimationState>('idle');
  const [pendingRarity, setPendingRarity] = useState<Rarity | null>(null);
  const [pendingEggRank, setPendingEggRank] = useState<EggRank | null>(null);
  const eggPulseScale = useSharedValue(1);
  const eggRotation = useSharedValue(0);
  const containerShakeX = useSharedValue(0);
  const containerShakeY = useSharedValue(0);
  const magicCircleRotation = useSharedValue(0);
  const magicCircleOpacity = useSharedValue(0);
  const magicCircleScale = useSharedValue(0.5);
  const magicCirclePulse = useSharedValue(0);
  const purpleGlowOpacity = useSharedValue(0);
  const lightningFlashOpacity = useSharedValue(0);
  const eggScale = useSharedValue(1);
  const DEMO_MS = IS_DEMO_MODE ? 0.5 : 1;
  const HATCH_ANALYZE_MS = IS_DEMO_MODE ? 1400 : 2500;
  const HATCH_ELEMENT_REVEAL_MS = IS_DEMO_MODE ? 900 : 1500;
  const RESULT_HATCH_ANALYZE_MS = IS_DEMO_MODE ? 1200 : 1800;

  const phaseRef = useRef<Phase>(phase);
  const resultMonsterRef = useRef<ResultMonster | null>(resultMonster);
  const resultHatchPhaseRef = useRef<ResultHatchPhase>(resultHatchPhase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    resultMonsterRef.current = resultMonster;
  }, [resultMonster]);
  useEffect(() => {
    resultHatchPhaseRef.current = resultHatchPhase;
  }, [resultHatchPhase]);

  useEffect(() => {
    if (!demoSequenceRunning) {
      setDemoElapsedSec(0);
      return;
    }
    const timer = setInterval(() => {
      setDemoElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [demoSequenceRunning]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getShowDemoButtonLabels().then((visible) => {
        if (active) setShowDemoButtonLabels(visible);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  const waitUntil = async (cond: () => boolean, timeoutMs: number, pollMs = 100): Promise<boolean> => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (cond()) return true;
      await wait(pollMs);
    }
    return cond();
  };

  const clearSummonSfxTimers = useCallback(() => {
    summonSfxTimersRef.current.forEach((timer) => clearTimeout(timer));
    summonSfxTimersRef.current = [];
  }, []);

  const playSummonSound = useCallback(async (layer: SummonSfxLayer, rank: EggRank) => {
    const cached = summonSfxRef.current[layer][rank];
    if (!cached) return;
    try {
      await cached.setPositionAsync(0);
      await cached.playAsync();
    } catch {
      // Ignore audio failures to keep summon flow uninterrupted.
    }
  }, []);

  const playSummonSfxForRank = useCallback((rank: EggRank | null) => {
    if (!rank) return;
    clearSummonSfxTimers();
    void playSummonSound('charge', rank);
    const crackDelay = Math.max(180, getVideoRevealDelayMs(rank) - getCrackLeadMs(rank));
    const crackTimer = setTimeout(() => {
      void playSummonSound('crack', rank);
    }, crackDelay);
    summonSfxTimersRef.current.push(crackTimer);
  }, [clearSummonSfxTimers, playSummonSound]);

  useEffect(() => {
    let cancelled = false;
    const loadSummonSfx = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          interruptionModeIOS: 1,
          shouldDuckAndroid: true,
          interruptionModeAndroid: 1,
          playThroughEarpieceAndroid: false,
        });
        for (const rank of Object.keys(SUMMON_SOUND_BY_LAYER.charge) as EggRank[]) {
          if (cancelled) return;
          const charge = await Audio.Sound.createAsync(SUMMON_SOUND_BY_LAYER.charge[rank], { shouldPlay: false, volume: 0.95 });
          const crack = await Audio.Sound.createAsync(SUMMON_SOUND_BY_LAYER.crack[rank], { shouldPlay: false, volume: 1 });
          summonSfxRef.current.charge[rank] = charge.sound;
          summonSfxRef.current.crack[rank] = crack.sound;
        }
      } catch {
        // Ignore preload failures; visuals still work.
      }
    };
    loadSummonSfx();
    return () => {
      cancelled = true;
      clearSummonSfxTimers();
      const allSounds = [
        ...Object.values(summonSfxRef.current.charge),
        ...Object.values(summonSfxRef.current.crack),
      ].filter(Boolean) as Audio.Sound[];
      allSounds.forEach((sound) => {
        sound.unloadAsync().catch(() => undefined);
      });
    };
  }, [clearSummonSfxTimers]);

  // IDLE状態での呼吸アニメーション（egg_mystery.png）
  useEffect(() => {
    if (phase === 'IDLE' && animationState === 'idle') {
      eggPulseScale.value = withSequence(
        withTiming(1.05, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) })
      );
      const loop = () => {
        eggPulseScale.value = withSequence(
          withTiming(1.05, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }, (finished) => {
            if (finished && phase === 'IDLE' && animationState === 'idle') {
              runOnJS(loop)();
            }
          })
        );
      };
      loop();
    } else {
      eggPulseScale.value = 1;
    }
  }, [phase, animationState]);

  useEffect(() => {
    if (evoPhase === 'fanfare') {
      // 進化クライマックス: 一方向に加速回転 → 最後にパチっと止まる
      fanfareScale.value = 0;
      fanfareFlip.value = 0;
      fanfareFloat.value = 0;

      // 少し膨らんでから気持ちよく収束
      fanfareScale.value = withSequence(
        withSpring(1.05, { damping: 10, stiffness: 140 }),
        withTiming(1, {
          duration: 220 * DEMO_MS,
          easing: Easing.inOut(Easing.cubic),
        })
      );

      // 0 → 720deg まで一方向に加速回転 → 最後に 0deg へスナップ
      fanfareFlip.value = withSequence(
        withTiming(720, {
          duration: 1400 * DEMO_MS,
          easing: Easing.in(Easing.quad),
        }),
        withTiming(0, {
          duration: 90 * DEMO_MS,
          easing: Easing.out(Easing.cubic),
        })
      );

      // わずかな上下浮遊で「生きている」感じを足す（左右ブレなし）
      fanfareFloat.value = withSequence(
        withTiming(-4, {
          duration: 600 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(4, {
          duration: 600 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(0, {
          duration: 420 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        })
      );
    } else {
      fanfareScale.value = 0;
      fanfareFlip.value = 0;
      fanfareFloat.value = 0;
    }
  }, [evoPhase, DEMO_MS]);

  const loadOwnedMonsters = useCallback(async () => {
    if (!walletAddress?.trim()) {
      setOwnedMonsters([]);
      return;
    }
    const list = await getMyMonsters(walletAddress);
    setOwnedMonsters(list);
  }, [walletAddress]);

  useEffect(() => {
    loadOwnedMonsters();
  }, [loadOwnedMonsters]);

  useEffect(() => {
    if (ownedMonsters.length === 1 && activeMonsterId == null) {
      setActiveMonsterId(ownedMonsters[0].id);
    }
  }, [ownedMonsters, activeMonsterId, setActiveMonsterId]);

  useFocusEffect(
    useCallback(() => {
      loadOwnedMonsters();
    }, [loadOwnedMonsters])
  );

  const isFirstFree = ownedMonsters.length === 0;
  const canSummon = isFirstFree || skrBalance >= EGG_PRICE_SKR;

  const performSummon = useCallback(async (): Promise<ResultMonster | null> => {
    if (!walletAddress?.trim()) return null;
    const list = await getMyMonsters(walletAddress);
    const firstFree = list.length === 0;
    if (!firstFree && skrBalance < EGG_PRICE_SKR) return null;
    if (!firstFree) {
      if (IS_DEMO_MODE) {
        setSkrBalance((prev: number) => prev - EGG_PRICE_SKR);
      } else {
        const ok = await decrementProfileSkr(walletAddress, EGG_PRICE_SKR);
        if (!ok) return null;
        setSkrBalance((prev: number) => prev - EGG_PRICE_SKR);
      }
    }
    const inserted = await hatchEgg(walletAddress);
    if (!inserted) return null;
    const list2 = await getMyMonsters(walletAddress);
    const latest = list2[0];
    return latest ? mapRowToResult(latest) : null;
  }, [walletAddress, skrBalance, setSkrBalance]);

  const triggerHaptics = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);
  const triggerHapticHeavy = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const startShowResult = useCallback(() => {
    clearSummonSfxTimers();
    setPhase('RESULT');
    setResultMonster(pendingResultRef.current ?? null);
    setAnimationState('idle');
    flashOpacity.value = withTiming(0, { duration: 300 });
    containerShakeX.value = withTiming(0, { duration: 300 });
    containerShakeY.value = withTiming(0, { duration: 300 });
    magicCircleOpacity.value = withTiming(0, { duration: 300 });
    magicCircleScale.value = withTiming(0.5, { duration: 300 });
    magicCirclePulse.value = 0;
    purpleGlowOpacity.value = withTiming(0, { duration: 300 });
    lightningFlashOpacity.value = withTiming(0, { duration: 300 });
    eggScale.value = withTiming(1, { duration: 300 });
    loadOwnedMonsters();
  }, [clearSummonSfxTimers, loadOwnedMonsters, flashOpacity, containerShakeX, containerShakeY, magicCircleOpacity, magicCircleScale, magicCirclePulse, purpleGlowOpacity, lightningFlashOpacity, eggScale]);

  // SR演出: 魔法陣の無限回転（0→360deg のループ）
  const loopMagicCircleRotation = useCallback(() => {
    magicCircleRotation.value = 0;
    magicCircleRotation.value = withTiming(360, { duration: 3000, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(loopMagicCircleRotation)();
    });
  }, []);

  // SR演出: "Mystic Awakening" - 魔法陣画像、紫のオーラ、優雅な開放
  const runSRAnimation = useCallback(() => {
    setAnimationState('charging');
    
    // 初期: 透明度0, スケール0.5 → 卵が揺れ始めると同時にフェードイン＋拡大
    magicCircleOpacity.value = 0;
    magicCircleScale.value = 0.5;
    magicCircleOpacity.value = withTiming(1, { duration: 800 });
    magicCircleScale.value = withTiming(1, { duration: 800 });
    
    // 常にゆっくり回転（Linear）
    loopMagicCircleRotation();
    
    // 神秘的な明滅（Pulsating）
    magicCirclePulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
    
    // 紫のオーラの明滅
    purpleGlowOpacity.value = withSequence(
      withTiming(0.8, { duration: 400 }),
      withTiming(0.3, { duration: 400 }),
      withTiming(0.8, { duration: 400 }),
      withTiming(0.3, { duration: 400 }),
      withTiming(1, { duration: 600 })
    );
    
    // 優雅な振動
    const gentleShake = withSequence(
      withTiming(-4, { duration: 100 }),
      withTiming(4, { duration: 100 }),
      withTiming(-3, { duration: 100 }),
      withTiming(3, { duration: 100 }),
      withTiming(0, { duration: 100 })
    );
    shakeX.value = withSequence(gentleShake, gentleShake, gentleShake);
    
    // 光が溢れる（紫/白フラッシュ）→ 卵が割れてSRモンスター登場
    flashOpacity.value = withDelay(
      2000,
      withSequence(
        withTiming(0.6, { duration: 300, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: 200 }),
        withTiming(0.8, { duration: 400, easing: Easing.out(Easing.ease) }, (finished) => {
          if (finished) {
            runOnJS(setAnimationState)('exploding');
            runOnJS(startShowResult)();
          }
        })
      )
    );
  }, [magicCircleOpacity, magicCircleScale, magicCircleRotation, magicCirclePulse, purpleGlowOpacity, shakeX, flashOpacity, startShowResult, loopMagicCircleRotation]);

  // UR演出: "Primal Chaos" - 激しい振動、稲妻、爆発的開放
  const runURAnimation = useCallback(() => {
    setAnimationState('charging');
    
    // 激しい振動（画面全体）
    const violentShake = () => {
      const randomX = (Math.random() - 0.5) * 20;
      const randomY = (Math.random() - 0.5) * 20;
      return withTiming(randomX, { duration: 50, easing: Easing.linear });
    };
    
    const violentShakeY = () => {
      const randomY = (Math.random() - 0.5) * 20;
      return withTiming(randomY, { duration: 50, easing: Easing.linear });
    };
    
    const shakeSequence = Array.from({ length: 20 }, () => ({
      x: violentShake(),
      y: violentShakeY(),
    }));
    
    containerShakeX.value = withSequence(...shakeSequence.map(s => s.x), withTiming(0, { duration: 100 }));
    containerShakeY.value = withSequence(...shakeSequence.map(s => s.y), withTiming(0, { duration: 100 }));
    shakeX.value = withSequence(...shakeSequence.map(s => s.x), withTiming(0, { duration: 100 }));
    shakeY.value = withSequence(...shakeSequence.map(s => s.y), withTiming(0, { duration: 100 }));
    
    // 稲妻エフェクト（短間隔の白フラッシュ）
    lightningFlashOpacity.value = withSequence(
      withTiming(1, { duration: 50 }),
      withTiming(0, { duration: 100 }),
      withTiming(1, { duration: 50 }),
      withTiming(0, { duration: 150 }),
      withTiming(1, { duration: 50 }),
      withTiming(0, { duration: 100 }),
      withTiming(1, { duration: 50 }),
      withTiming(0, { duration: 200 })
    );
    
    // 限界まで膨張
    eggScale.value = withSequence(
      withTiming(1.1, { duration: 800 }),
      withTiming(1.15, { duration: 400 }),
      withTiming(1.2, { duration: 300 })
    );
    
    // 爆発的開放
    flashOpacity.value = withDelay(
      1500,
      withSequence(
        withTiming(1, { duration: 200, easing: Easing.out(Easing.ease) }, (finished) => {
          if (finished) {
            runOnJS(setAnimationState)('exploding');
            runOnJS(startShowResult)();
          }
        })
      )
    );
  }, [containerShakeX, containerShakeY, shakeX, shakeY, lightningFlashOpacity, eggScale, flashOpacity, startShowResult]);

  // Normal/Rare演出: 通常の振動
  const runNormalAnimation = useCallback(() => {
    setAnimationState('charging');
    const shakeDuration = 60;
    const shakeCount = Math.floor(ANIM_SHAKE_MS / (shakeDuration * 2));
    const shakeSeq = withSequence(
      ...Array.from({ length: shakeCount }, (_, i) =>
        i % 2 === 0 ? withTiming(-14, { duration: shakeDuration, easing: Easing.linear }) : withTiming(14, { duration: shakeDuration, easing: Easing.linear })
      )
    );
    shakeX.value = withSequence(
      shakeSeq,
      withTiming(0, { duration: 80 })
    );
    flashOpacity.value = withDelay(
      ANIM_SHAKE_MS,
      withTiming(1, { duration: ANIM_FLASH_MS, easing: Easing.out(Easing.ease) }, (finished) => {
        if (finished) {
          runOnJS(setAnimationState)('exploding');
          runOnJS(startShowResult)();
        }
      })
    );
  }, [shakeX, flashOpacity, startShowResult]);

  // 動画演出用: 余計な重ね演出を使わず、動画のみで見せる
  const runVideoOnlyAnimation = useCallback((rank: EggRank | null) => {
    setAnimationState('charging');
    playSummonSfxForRank(rank);
    shakeX.value = withTiming(0, { duration: 120 });
    shakeY.value = withTiming(0, { duration: 120 });
    containerShakeX.value = withTiming(0, { duration: 120 });
    containerShakeY.value = withTiming(0, { duration: 120 });
    magicCircleOpacity.value = withTiming(0, { duration: 120 });
    purpleGlowOpacity.value = withTiming(0, { duration: 120 });
    lightningFlashOpacity.value = withTiming(0, { duration: 120 });
    eggScale.value = withTiming(1, { duration: 120 });
    flashOpacity.value = withDelay(
      getVideoRevealDelayMs(rank),
      withTiming(1, { duration: 220, easing: Easing.out(Easing.ease) }, (finished) => {
        if (finished) {
          runOnJS(setAnimationState)('exploding');
          runOnJS(startShowResult)();
        }
      })
    );
  }, [playSummonSfxForRank, shakeX, shakeY, containerShakeX, containerShakeY, magicCircleOpacity, purpleGlowOpacity, lightningFlashOpacity, eggScale, flashOpacity, startShowResult]);

  const runAnimation = useCallback((rarity: Rarity, rank: EggRank | null) => {
    // アニメーション値をリセット
    shakeX.value = 0;
    shakeY.value = 0;
    flashOpacity.value = 0;
    containerShakeX.value = 0;
    containerShakeY.value = 0;
    magicCircleOpacity.value = 0;
    magicCircleScale.value = 0.5;
    magicCircleRotation.value = 0;
    magicCirclePulse.value = 0;
    purpleGlowOpacity.value = 0;
    lightningFlashOpacity.value = 0;
    eggScale.value = 1;
    
    // egg_rank が分かる場合は動画1本演出を優先（重ねない）
    if (rank === 'ur' || rank === 'sr' || rank === 'r' || rank === 'n') {
      runVideoOnlyAnimation(rank);
      return;
    }

    // レアリティに応じてフォールバック
    if (rarity === 'legendary') {
      runURAnimation();
    } else if (rarity === 'rare') {
      runSRAnimation();
    } else {
      runNormalAnimation();
    }
  }, [runVideoOnlyAnimation, runURAnimation, runSRAnimation, runNormalAnimation, shakeX, shakeY, flashOpacity, containerShakeX, containerShakeY, magicCircleOpacity, magicCircleScale, magicCircleRotation, magicCirclePulse, purpleGlowOpacity, lightningFlashOpacity, eggScale]);

  const startSummon = useCallback(async (isAgain: boolean) => {
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    if (isAgain && skrBalance < EGG_PRICE_SKR) {
      toast.show(t('summon.insufficientSkr', { amount: String(EGG_PRICE_SKR), balance: String(skrBalance) }), { title: t('profile.insufficientBalance') });
      return;
    }
    if (!isAgain && !canSummon) {
      toast.show(t('summon.insufficientSkr', { amount: String(EGG_PRICE_SKR), balance: String(skrBalance) }), { title: t('profile.insufficientBalance') });
      return;
    }
    setSummonLoading(true);
    shakeX.value = 0;
    flashOpacity.value = 0;
    pendingResultRef.current = null;
    setResultMonster(null);
    const hapticInterval = setInterval(() => {
      triggerHaptics();
    }, 200);
    const heavyTimeout = setTimeout(() => {
      clearInterval(hapticInterval);
      triggerHapticHeavy();
    }, ANIM_SHAKE_MS);
    try {
      setPhase('ANIMATING');
      setAnimationState('charging');
      setPendingRarity(null);
      setPendingEggRank(null);
      const monster = await performSummon();
      pendingResultRef.current = monster;
      if (monster) {
        setPendingRarity(monster.rarity);
        setPendingEggRank(normalizeEggRank(monster.egg_rank));
        // レアリティに応じたハプティクス
        if (monster.rarity === 'legendary') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        } else if (monster.rarity === 'rare') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        const rank = normalizeEggRank(monster.egg_rank) ?? getRankFromRarity(monster.rarity);
        runAnimation(monster.rarity, rank);
      } else {
        setPhase('IDLE');
        setAnimationState('idle');
        toast.show(t('summon.summonFailed'), { title: t('common.error') });
      }
    } catch (e) {
      if (__DEV__) console.error('[Gacha] startSummon error:', e);
      setPhase('IDLE');
      setResultMonster(null);
      toast.show(e instanceof Error ? e.message : t('summon.summonFailedMessage'), { title: t('common.error') });
    } finally {
      setSummonLoading(false);
      setTimeout(() => {
        clearInterval(hapticInterval);
        clearTimeout(heavyTimeout);
      }, ANIM_SHAKE_MS + 100);
    }
  }, [walletAddress, canSummon, skrBalance, performSummon, runAnimation, triggerHaptics, triggerHapticHeavy, toast, t]);

  const handleResetHistory = useCallback(() => {
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    Alert.alert(
      t('summon.resetAlertTitle'),
      t('summon.resetAlertMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('summon.resetTitle'),
          style: 'destructive',
          onPress: async () => {
            setResetLoading(true);
            try {
              const ok = await debugResetAccount(walletAddress);
              if (ok) {
                await loadOwnedMonsters();
                setPhase('IDLE');
                setResultMonster(null);
                setSelectedMonster(null);
                setDetailModalVisible(false);
                if (IS_DEMO_MODE) setSkrBalance(DEMO_INITIAL_SKR);
                toast.show(t('summon.resetDone'), { title: t('summon.resetTitle') });
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } else {
                toast.show(t('summon.resetFailed'), { title: t('common.error') });
              }
            } catch (e) {
              if (__DEV__) console.error('[Gacha] reset error:', e);
              toast.show(e instanceof Error ? e.message : t('summon.resetFailedMessage'), { title: t('common.error') });
            } finally {
              setResetLoading(false);
            }
          },
        },
      ]
    );
  }, [walletAddress, loadOwnedMonsters, setSkrBalance, toast, t]);

  const handleSetAsPartner = useCallback(() => {
    if (selectedMonster) {
      setActiveMonsterId(selectedMonster.id);
      setDetailModalVisible(false);
      setSelectedMonster(null);
      toast.show(t('summon.setAsPartner'), { title: t('tabs.summon') });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [selectedMonster, setActiveMonsterId, toast]);

  const openHatchCamera = useCallback(() => {
    if (!selectedMonster || selectedMonster.status !== 'EGG' || !walletAddress?.trim()) return;
    pendingHatchMonsterRef.current = selectedMonster;
    setDetailModalVisible(false);
    setHatchFlow('camera');
  }, [selectedMonster, walletAddress]);

  const runImprintHatchAnimation = useCallback(
    async (monster: MonsterRow, element: HatchElement) => {
      // Demo reproducibility: no randomness in hatch rarity reveal.
      const isAncient = IS_DEMO_MODE ? (stableHash(`${monster.id}:${element}:demo`) % 5 === 0) : false;

      setHatchPhase('shaking');
      try {
        const shakeDur = Math.max(60, 120 * DEMO_MS);
        const shakeSeq = withSequence(
          ...Array.from({ length: 5 }, () =>
            withSequence(withTiming(-8, { duration: shakeDur }), withTiming(8, { duration: shakeDur }))
          ),
          withTiming(0, { duration: 80 })
        );
        modalShakeX.value = shakeSeq;
        await new Promise((r) => setTimeout(r, 5 * shakeDur * 2 + 100));
        setHatchPhase('flash');
        modalFlashOpacity.value = withTiming(1, { duration: 200 });
        await new Promise((r) => setTimeout(r, 400 * DEMO_MS));
        modalFlashOpacity.value = withTiming(0, { duration: 300 });
        setHatchPhase('baby');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await new Promise((r) => setTimeout(r, 400));
        const ok = await imprintHatchToBaby(monster.id, element, { isAncient });
        if (ok) {
          const list = await getMyMonsters(walletAddress);
          const updated = list.find((m) => m.id === monster.id) ?? list[0];
          setSelectedMonster(updated ?? null);
          loadOwnedMonsters();
          toast.show(
            isAncient ? t('summon.hatchSuccessAncient') : t('summon.hatchSuccess'),
            { title: t('summon.hatchTitle') }
          );
          await new Promise((r) => setTimeout(r, 600));
        } else {
          toast.show(t('summon.hatchUpdateFailed'), { title: t('common.error') });
        }
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('summon.hatchFailed'), { title: t('common.error') });
      } finally {
        setHatchPhase('idle');
        setHatchFlow('idle');
        setHatchPhotoUri(null);
        setHatchDetectedElement(null);
        pendingHatchMonsterRef.current = null;
      }
    },
    [walletAddress, modalShakeX, modalFlashOpacity, loadOwnedMonsters, toast, t]
  );

  const handleHatchUsePhoto = useCallback(async () => {
    if (!hatchPhotoUri || !pendingHatchMonsterRef.current) return;
    setHatchFlow('analyzing');
    const monster = pendingHatchMonsterRef.current;
    const analyzeMs = HATCH_ANALYZE_MS;
    await new Promise((r) => setTimeout(r, analyzeMs));
    try {
      const rgb = await getDominantColorFromUri(hatchPhotoUri);
      const element = rgbToElement(rgb);
      setHatchDetectedElement(element);
      setHatchFlow('element');
      await new Promise((r) => setTimeout(r, HATCH_ELEMENT_REVEAL_MS));
      setDetailModalVisible(true);
      setSelectedMonster(monster);
      setHatchFlow('hatching');
      await runImprintHatchAnimation(monster, element);
    } catch (e) {
      if (__DEV__) console.warn('[Gacha] hatch color analysis failed:', e);
      // 解析失敗時: デモは自動フォールバック、通常時は手動選択
      if (IS_DEMO_MODE) {
        const idx = demoElementCycleRef.current % DEMO_ELEMENT_CYCLE.length;
        const fallbackElement = DEMO_ELEMENT_CYCLE[idx];
        demoElementCycleRef.current += 1;
        toast.show(t('summon.autoElementFallback', { element: fallbackElement }), { title: t('summon.hatchTitle') });
        setHatchFlow('hatching');
        await runImprintHatchAnimation(monster, fallbackElement);
        return;
      }
      Alert.alert(
        t('summon.chooseElementTitle'),
        t('summon.chooseElementMessage'),
        [
          { text: t('summon.elementFire'), onPress: () => runImprintHatchAnimation(monster, 'FIRE') },
          { text: t('summon.elementWater'), onPress: () => runImprintHatchAnimation(monster, 'WATER') },
          { text: t('summon.elementThunder'), onPress: () => runImprintHatchAnimation(monster, 'THUNDER') },
          { text: t('summon.elementDark'), onPress: () => runImprintHatchAnimation(monster, 'DARK') },
          {
            text: t('common.cancel'),
            style: 'cancel',
            onPress: () => {
              setHatchFlow('idle');
              setHatchPhotoUri(null);
              pendingHatchMonsterRef.current = null;
            },
          },
        ]
      );
    }
  }, [hatchPhotoUri, runImprintHatchAnimation, HATCH_ANALYZE_MS, HATCH_ELEMENT_REVEAL_MS, toast, t]);

  const handleHatchCancelCamera = useCallback(() => {
    setHatchFlow('idle');
    setHatchPhotoUri(null);
    pendingHatchMonsterRef.current = null;
    setDetailModalVisible(true);
  }, []);

  const handleHatchRetake = useCallback(() => {
    setHatchPhotoUri(null);
    setHatchFlow('camera');
  }, []);

  // ガチャ結果画面: Hatch with Photo（カメラ or アルバム）
  const handleResultHatchWithPhoto = useCallback(async () => {
    if (!resultMonster || resultMonster.type !== 'EGG' || !walletAddress?.trim()) return;
    Alert.alert(
      t('summon.hatchWithPhotoTitle'),
      t('summon.hatchWithPhotoMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('home.camera'),
          onPress: async () => {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
              toast.show(t('summon.cameraPermissionRequired'), { title: t('common.error') });
              return;
            }
            const result = await ImagePicker.launchCameraAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.8,
            });
            if (!result.canceled && result.assets[0]?.uri) {
              setResultHatchPhotoUri(result.assets[0].uri);
              setResultHatchPhase('analyzing');
            }
          },
        },
        {
          text: t('home.gallery'),
          onPress: async () => {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
              toast.show(t('summon.libraryPermissionRequired'), { title: t('common.error') });
              return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.8,
            });
            if (!result.canceled && result.assets[0]?.uri) {
              setResultHatchPhotoUri(result.assets[0].uri);
              setResultHatchPhase('analyzing');
            }
          },
        },
      ]
    );
  }, [resultMonster, walletAddress, toast, t]);

  // 解析完了後 → 孵化演出 → imprintHatchToBaby → 結果を Baby に更新
  useEffect(() => {
    if (resultHatchPhase !== 'analyzing' || !resultHatchPhotoUri || !resultMonster) return;
    let cancelled = false;
    (async () => {
      await new Promise((r) => setTimeout(r, RESULT_HATCH_ANALYZE_MS));
      if (cancelled) return;
      try {
        const rgb = await getDominantColorFromUri(resultHatchPhotoUri);
        const element = rgbToElement(rgb);
        setResultHatchElement(element);
        setResultHatchPhase('hatching');
      } catch (e) {
        if (__DEV__) console.warn('[Gacha] result hatch color analysis failed:', e);
        if (IS_DEMO_MODE) {
          const idx = demoElementCycleRef.current % DEMO_ELEMENT_CYCLE.length;
          const fallbackElement = DEMO_ELEMENT_CYCLE[idx];
          demoElementCycleRef.current += 1;
          setResultHatchElement(fallbackElement);
          toast.show(t('summon.autoElementFallback', { element: fallbackElement }), { title: t('summon.hatchTitle') });
          setResultHatchPhase('hatching');
          return;
        }
        // 解析失敗時も、プレイヤーに属性を選んでもらう
        Alert.alert(
          t('summon.chooseElementTitle'),
          t('summon.chooseElementMessage'),
          [
            { text: t('summon.elementFire'), onPress: () => { setResultHatchElement('FIRE'); setResultHatchPhase('hatching'); } },
            { text: t('summon.elementWater'), onPress: () => { setResultHatchElement('WATER'); setResultHatchPhase('hatching'); } },
            { text: t('summon.elementThunder'), onPress: () => { setResultHatchElement('THUNDER'); setResultHatchPhase('hatching'); } },
            { text: t('summon.elementDark'), onPress: () => { setResultHatchElement('DARK'); setResultHatchPhase('hatching'); } },
            {
              text: t('common.cancel'),
              style: 'cancel',
              onPress: () => {
                setResultHatchPhase('idle');
                setResultHatchPhotoUri(null);
              },
            },
          ]
        );
      }
    })();
    return () => { cancelled = true; };
  }, [resultHatchPhase, resultHatchPhotoUri, resultMonster, RESULT_HATCH_ANALYZE_MS, toast, t]);

  const onResultHatchFlashDone = useCallback(async () => {
    if (!resultMonster || resultHatchElement === null || !walletAddress?.trim()) return;
    const isAncient = IS_DEMO_MODE ? (stableHash(`${resultMonster.id}:${resultHatchElement}:demo`) % 5 === 0) : false;
    const ok = await imprintHatchToBaby(resultMonster.id, resultHatchElement, { isAncient });
    if (ok) {
      const list = await getMyMonsters(walletAddress);
      const updated = list.find((m) => m.id === resultMonster.id);
      if (updated) setResultMonster(mapRowToResult(updated));
      setResultHatchPhase('done');
      loadOwnedMonsters();
      toast.show(
        isAncient ? t('summon.hatchSuccessAncient') : t('summon.hatchSuccess'),
        { title: t('summon.hatchTitle') }
      );
    } else {
      toast.show(t('summon.hatchUpdateFailed'), { title: t('common.error') });
      setResultHatchPhase('idle');
    }
    setResultHatchPhotoUri(null);
    setResultHatchElement(null);
  }, [resultMonster, resultHatchElement, walletAddress, loadOwnedMonsters, toast, t]);

  // 孵化演出（揺れ → フラッシュ）→ DB 更新は onResultHatchFlashDone で実行
  const runResultHatchAnimation = useCallback(() => {
    if (!resultMonster || resultHatchElement === null || !walletAddress?.trim()) return;
    const shakeDur = 80;
    const shakeSeq = withSequence(
      ...Array.from({ length: 6 }, () =>
        withSequence(withTiming(-10, { duration: shakeDur }), withTiming(10, { duration: shakeDur }))
      ),
      withTiming(0, { duration: 100 })
    );
    resultHatchShakeX.value = shakeSeq;
    resultHatchFlashOpacity.value = withDelay(
      600,
      withSequence(
        withTiming(1, { duration: 250 }),
        withTiming(0, { duration: 300 }, (finished) => {
          if (finished) runOnJS(onResultHatchFlashDone)();
        })
      )
    );
  }, [resultMonster, resultHatchElement, walletAddress, resultHatchShakeX, resultHatchFlashOpacity, onResultHatchFlashDone]);

  useEffect(() => {
    if (resultHatchPhase !== 'hatching') return;
    runResultHatchAnimation();
  }, [resultHatchPhase, runResultHatchAnimation]);

  const evolveMonster = useCallback(async (monster: MonsterRow) => {
    const status = monster?.status;
    const canEvolve = status === 'BABY' || status === 'HATCHED';
    if (!monster || !canEvolve || status === 'ADULT' || !walletAddress?.trim()) return;
    const cost = GAME_SETTINGS.evolution_cost;
    const skipValidation = IS_DEMO_MODE;
    if (!skipValidation && skrBalance < cost) {
      toast.show(t('summon.insufficientSkr', { amount: String(cost), balance: String(skrBalance) }), { title: t('common.error') });
      return;
    }
    setEvolveLoading(true);
    const isFinalEvolution = status === 'BABY' || status === 'HATCHED';
    setEvolvedToAdult(isFinalEvolution);
    setEvoPhase('concentration');
    try {
      const phaseDurations = getEvolutionPhaseDurationsMs(monster);
      // 進化演出全体を約 7 秒に拡張（収束 → 変容 → 爆発 → ファンファーレ）
      // ① 収束フェーズ: じわっと光が集まり始める
      await new Promise((r) => setTimeout(r, phaseDurations.concentration * DEMO_MS));
      setEvoPhase('transformation');
      await new Promise((r) => setTimeout(r, phaseDurations.transformation * DEMO_MS));
      setEvoPhase('explosion');
      // ② 爆発フェーズ: 短く強いハプティクスで「弾ける」感触
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      await new Promise((r) => setTimeout(r, phaseDurations.explosion * DEMO_MS));
      setEvoPhase('fanfare');
      // ③ 新しい姿が現れる瞬間: 心地いい通知バイブ
      if (isFinalEvolution) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (!skipValidation && cost > 0) {
        const deducted = await decrementProfileSkr(walletAddress, cost);
        if (!deducted) {
          toast.show(t('summon.deductFailed'), { title: t('common.error') });
          return;
        }
        setSkrBalance((p: number) => p - cost);
      }
      const ok = await debugForceEvolve(monster.id, monster.status, monster.name ?? null, 'COOL');
      if (ok) {
        await loadOwnedMonsters();
        const list = await getMyMonsters(walletAddress);
        const updated = list.find((m) => m.id === monster.id) ?? null;
        if (updated) setSelectedMonster(updated);
        const newName = updated?.name?.trim() || 'Elder Monster';
        toast.show(t('summon.evolutionComplete', { name: newName }), { title: t('summon.evolutionCompleteTitle') });
      }
      // 成体姿を見せる余韻（最終進化時は少し長く表示）
      await new Promise((r) => setTimeout(r, isFinalEvolution ? 3000 * DEMO_MS : 2000 * DEMO_MS));
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('summon.evolutionFailed'), { title: t('common.error') });
    } finally {
      setEvoPhase('idle');
      setEvolvedToAdult(false);
      setEvolveLoading(false);
    }
  }, [walletAddress, skrBalance, setSkrBalance, loadOwnedMonsters, toast, t]);

  const handleEvolve = useCallback(async () => {
    if (!selectedMonster) return;
    await evolveMonster(selectedMonster);
  }, [selectedMonster, evolveMonster]);

  const runAutoDemoSequence = useCallback(async (mode: DemoMode = 'short') => {
    if (!IS_DEMO_MODE || demoSequenceRunning) return;
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    setDemoSequenceRunning(true);
    setDemoSequenceMode(mode);
    setDemoSequenceStep(0);
    try {
      let stepCounter = 0;
      const updateDemoStep = (label: string) => {
        stepCounter += 1;
        setDemoSequenceStep(stepCounter);
        setDemoSequenceLabel(label);
      };
      updateDemoStep(t('summon.demoStepPrepare'));
      // Always reset first in demo mode for reproducible recording.
      try {
        await debugResetAccount(walletAddress);
        setSkrBalance(DEMO_INITIAL_SKR);
      } catch {
        // Continue even if reset fails; sequence still attempts to run.
      }
      setDetailModalVisible(false);
      setFullViewVisible(false);
      setHatchFlow('idle');
      setResultHatchPhase('idle');
      setResultHatchPhotoUri(null);
      setResultHatchElement(null);
      setEvoPhase('idle');
      setPhase('IDLE');
      setResultMonster(null);
      await wait(180);

      updateDemoStep(t('summon.demoStepSummon'));
      await startSummon(false);
      const gotResult = await waitUntil(
        () => phaseRef.current === 'RESULT' && resultMonsterRef.current != null,
        10000,
        120
      );
      if (!gotResult) {
        throw new Error(t('summon.demoSequenceTimeoutSummon'));
      }

      let currentResult = resultMonsterRef.current;
      if (currentResult?.status === 'EGG') {
        updateDemoStep(t('summon.demoStepHatch'));
        const idx = demoElementCycleRef.current % DEMO_ELEMENT_CYCLE.length;
        const element = DEMO_ELEMENT_CYCLE[idx];
        demoElementCycleRef.current += 1;
        setResultHatchPhotoUri(EGG_IMAGE_URL);
        setResultHatchElement(element);
        setResultHatchPhase('hatching');
        const hatched = await waitUntil(() => resultHatchPhaseRef.current === 'done', 9000, 120);
        if (!hatched) {
          throw new Error(t('summon.demoSequenceTimeoutHatch'));
        }
        currentResult = resultMonsterRef.current;
      }

      if (currentResult && (currentResult.status === 'BABY' || currentResult.status === 'HATCHED')) {
        updateDemoStep(t('summon.demoStepEvolve'));
        const list = await getMyMonsters(walletAddress);
        const target = list.find((m) => m.id === currentResult?.id) ?? list[0];
        if (target) {
          setSelectedMonster(target);
          setDetailModalVisible(true);
          await wait(220);
          await evolveMonster(target);
          await wait(400);
        }
      }

      if (mode === 'full') {
        updateDemoStep(t('summon.demoStepEncoreSummon'));
        setResultHatchPhase('idle');
        setResultHatchPhotoUri(null);
        setResultHatchElement(null);
        await wait(320);
        await startSummon(true);
        const gotEncoreResult = await waitUntil(
          () => phaseRef.current === 'RESULT' && resultMonsterRef.current != null,
          10000,
          120
        );
        if (!gotEncoreResult) {
          throw new Error(t('summon.demoSequenceTimeoutSummon'));
        }
        const encoreResult = resultMonsterRef.current;
        if (encoreResult?.status === 'EGG') {
          updateDemoStep(t('summon.demoStepEncoreHatch'));
          const idx = demoElementCycleRef.current % DEMO_ELEMENT_CYCLE.length;
          const element = DEMO_ELEMENT_CYCLE[idx];
          demoElementCycleRef.current += 1;
          setResultHatchPhotoUri(EGG_IMAGE_URL);
          setResultHatchElement(element);
          setResultHatchPhase('hatching');
          const encoreHatched = await waitUntil(() => resultHatchPhaseRef.current === 'done', 9000, 120);
          if (!encoreHatched) {
            throw new Error(t('summon.demoSequenceTimeoutHatch'));
          }
        }
        await wait(1200);
      }

      updateDemoStep(t('summon.demoStepDone'));
      toast.show(mode === 'full' ? t('summon.demoSequenceDoneFull') : t('summon.demoSequenceDoneShort'), { title: t('common.success') });
      await wait(900);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('summon.demoSequenceFailed'), { title: t('common.error') });
    } finally {
      setDemoSequenceRunning(false);
      setDemoSequenceLabel('');
      setDemoSequenceStep(0);
    }
  }, [demoSequenceRunning, walletAddress, toast, t, startSummon, evolveMonster, waitUntil, setSkrBalance]);

  const handleRevertToBaby = useCallback(async () => {
    if (!selectedMonster || selectedMonster.status !== 'ADULT') return;
    try {
      setEvolveLoading(true);
      const ok = await debugRevertToBaby(selectedMonster.id);
      if (!ok) {
        toast.show(t('summon.evolutionRevertFailed'), { title: t('common.error') });
        return;
      }
      await loadOwnedMonsters();
      const list = await getMyMonsters(walletAddress);
      const updated = list.find((m) => m.id === selectedMonster.id) ?? null;
      if (updated) setSelectedMonster(updated);
      toast.show(t('summon.evolutionReverted'), { title: t('summon.evolutionRevertTitle') });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('summon.evolutionRevertFailed'), { title: t('common.error') });
    } finally {
      setEvolveLoading(false);
    }
  }, [selectedMonster, walletAddress, loadOwnedMonsters, toast, t]);

  const eggAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shakeX.value },
      { translateY: shakeY.value },
      { scale: eggScale.value },
    ],
  }));

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: containerShakeX.value },
      { translateY: containerShakeY.value },
    ],
  }));

  const idleEggPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: eggPulseScale.value }],
  }));

  const magicCircleStyle = useAnimatedStyle(() => {
    const pulse = 0.88 + 0.12 * magicCirclePulse.value;
    return {
      opacity: magicCircleOpacity.value * pulse,
      transform: [
        { rotate: `${magicCircleRotation.value}deg` },
        { scale: magicCircleScale.value },
      ],
    };
  });

  const purpleGlowStyle = useAnimatedStyle(() => ({
    opacity: purpleGlowOpacity.value,
  }));

  const lightningFlashStyle = useAnimatedStyle(() => ({
    opacity: lightningFlashOpacity.value,
  }));

  const resultHatchShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: resultHatchShakeX.value }],
  }));
  const resultHatchFlashStyle = useAnimatedStyle(() => ({
    opacity: resultHatchFlashOpacity.value,
  }));

  const flashAnimatedStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const modalShakeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: modalShakeX.value }],
  }));

  const modalFlashAnimatedStyle = useAnimatedStyle(() => ({
    opacity: modalFlashOpacity.value,
  }));

  const fanfareAnimatedStyle = useAnimatedStyle(() => {
    // flip 値をそのまま角度(deg)として扱い、一方向の 3D 回転にする
    const rotationDeg = fanfareFlip.value;
    const float = fanfareFloat.value;
    return {
      transform: [
        { perspective: 900 },
        { rotateY: `${rotationDeg}deg` },
        { translateY: float },
        { scale: 0.9 + fanfareScale.value * 0.2 },
      ],
    };
  });

  const showLegendaryUI = GAME_SETTINGS.force_legendary_animation;
  const summonVideoConfig = getSummonVideoConfig(pendingEggRank, pendingRarity);
  const hasSummonVideo = summonVideoConfig !== null;
  const evolutionVideoSource = getEvolutionVideoSourceForMonster(selectedMonster);
  const showUrResultHatchVideo = resultHatchPhase === 'hatching' && isUrEggRank(resultMonster?.egg_rank);
  const showUrModalHatchVideo =
    (hatchPhase === 'shaking' || hatchPhase === 'flash' || hatchPhase === 'baby') &&
    selectedMonster?.status === 'EGG' &&
    isUrEggRank(selectedMonster?.egg_rank);

  const renderOwnedItem = ({ item }: { item: MonsterRow }) => {
    const isActive = item.id === activeMonsterId;
    const displayName = getDisplayName(item);
    return (
      <Pressable
        style={[styles.ownedItem, isActive && styles.ownedItemActive]}
        onPress={() => {
          setSelectedMonster(item);
          setDetailModalVisible(true);
        }}
      >
        <Image
          source={getMonsterImageSource(item)}
          style={styles.ownedItemImage}
          resizeMode="cover"
          resizeMethod="resize"
          fadeDuration={0}
        />
        <View style={styles.ownedItemLabelWrap}>
          <Text style={styles.ownedItemName} numberOfLines={1}>{displayName}</Text>
          {isActive && <Text style={styles.ownedItemBadge}>Partner</Text>}
        </View>
      </Pressable>
    );
  };

  return (
    <Screen>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* ---------- ヘッダー: タイトル + デモ時のみリセット ---------- */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageHeaderTitle}>SUMMON</Text>
          {IS_DEMO_MODE && (
            <View style={styles.headerActionRow}>
              <Pressable
                style={[styles.headerDemoBtn, demoSequenceRunning && styles.resetHistoryBtnDisabled]}
                onPress={() => runAutoDemoSequence('short')}
                disabled={demoSequenceRunning}
              >
                <Text style={styles.headerDemoBtnText}>
                  {showDemoButtonLabels
                    ? (demoSequenceRunning ? t('summon.demoAutoRunning') : t('summon.demoAutoStart'))
                    : (demoSequenceRunning ? '||' : '>')}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.headerDemoBtn, styles.headerDemoBtnSecondary, demoSequenceRunning && styles.resetHistoryBtnDisabled]}
                onPress={() => runAutoDemoSequence('full')}
                disabled={demoSequenceRunning}
              >
                <Text style={[styles.headerDemoBtnText, styles.headerDemoBtnSecondaryText]}>
                  {showDemoButtonLabels
                    ? (demoSequenceRunning ? t('summon.demoAutoRunning') : t('summon.demoAutoStartFull'))
                    : (demoSequenceRunning ? '||' : '>>')}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.headerResetBtn, resetLoading && styles.resetHistoryBtnDisabled]}
                onPress={handleResetHistory}
                disabled={resetLoading || demoSequenceRunning}
              >
                <Text style={styles.headerResetBtnText}>{resetLoading ? '...' : t('summon.resetTitle')}</Text>
              </Pressable>
            </View>
          )}
        </View>
        {IS_DEMO_MODE && demoSequenceRunning && !!demoSequenceLabel && (
          <View style={styles.demoStepBanner}>
            <Text style={styles.demoStepBannerText}>{demoSequenceLabel}</Text>
            <Text style={styles.demoStepBannerMetaText}>
              {(demoSequenceMode === 'full' ? '2-MIN DEMO' : '1-MIN DEMO') + ` · STEP ${demoSequenceStep} · ${demoElapsedSec}s`}
            </Text>
          </View>
        )}
        {/* ---------- 上部エリア: Summon Gate（固定高さ・オーバーラップなし） ---------- */}
        <View style={[styles.topSection, { height: TOP_SECTION_HEIGHT }]}>
        {(phase !== 'ANIMATING' && (phase !== 'RESULT' || !resultMonster)) && (
          <View style={styles.idleWrap}>
            <Text style={styles.subtitle}>First pull free · then 300 SKR</Text>
            <Animated.View
              style={[
                styles.eggWrap,
                showLegendaryUI && styles.eggWrapLegendary,
                idleEggPulseStyle,
              ]}
            >
              <Image source={MONSTER_ASSETS.mystery} style={styles.eggImage} resizeMode="contain" />
            </Animated.View>
            <Text style={styles.costText}>{isFirstFree ? '0 SKR (FREE)' : `${EGG_PRICE_SKR} SKR`}</Text>
            <Text style={styles.balanceText}>Balance: {skrBalance} SKR</Text>
            <NeonButton
              style={[styles.summonBtn, (!canSummon || summonLoading) && styles.summonBtnDisabled]}
              onPress={() => startSummon(false)}
              disabled={!canSummon || summonLoading}
            >
              <Text style={styles.summonBtnText}>{summonLoading ? '...' : 'SUMMON'}</Text>
            </NeonButton>
          </View>
        )}

        {phase === 'ANIMATING' && (
          <Animated.View style={[styles.animWrap, containerAnimatedStyle]} pointerEvents="none">
            {summonVideoConfig && (
              <View style={styles.summonVideoWrap}>
                <Video
                  source={summonVideoConfig.source}
                  style={[styles.summonVideo, { opacity: summonVideoConfig.opacity }]}
                  shouldPlay
                  isLooping
                  isMuted
                  resizeMode={ResizeMode.COVER}
                />
              </View>
            )}
            {/* SR演出: 魔法陣（卵の背面・z-index低） */}
            {pendingRarity === 'rare' && !hasSummonVideo && (
              <Animated.Image
                source={MONSTER_ASSETS.effects.magicCircle}
                style={[styles.magicCircleImage, magicCircleStyle]}
                resizeMode="contain"
                pointerEvents="none"
              />
            )}
            
            {/* SR演出: 紫のオーラ */}
            {pendingRarity === 'rare' && !hasSummonVideo && (
              <Animated.View style={[styles.purpleGlow, purpleGlowStyle]} pointerEvents="none" />
            )}
            
            {/* UR演出: 稲妻フラッシュ（画像なし・コードのみ） */}
            {pendingRarity === 'legendary' && !hasSummonVideo && (
              <Animated.View style={[StyleSheet.absoluteFill, styles.lightningFlash, lightningFlashStyle]} pointerEvents="none" />
            )}
            
            {/* 手前の卵 */}
            {!hasSummonVideo && (
              <Animated.View
                style={[
                  styles.eggWrap,
                  pendingRarity === 'legendary' && styles.eggWrapLegendary,
                  pendingRarity === 'rare' && styles.eggWrapRare,
                  eggAnimatedStyle,
                ]}
              >
                <Image
                  // ガチャ演出中は常にミステリー卵を表示し、レアリティは演出と結果画面で明かす
                  source={MONSTER_ASSETS.mystery}
                  style={styles.eggImage}
                  resizeMode="contain"
                />
              </Animated.View>
            )}
          </Animated.View>
        )}

        {phase === 'RESULT' && resultMonster && (
          <>
            {/* 解析中オーバーレイ: 「Analyzing Essence...」＋ 写真を薄く背景表示 */}
            {resultHatchPhase === 'analyzing' && resultHatchPhotoUri && (
              <View style={styles.resultHatchOverlay} pointerEvents="none">
                <Image source={{ uri: resultHatchPhotoUri }} style={styles.resultHatchPhotoBg} resizeMode="cover" />
                <View style={styles.resultHatchAnalyzingCard}>
                  <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 12 }} />
                  <Text style={styles.resultHatchAnalyzingTitle}>{t('summon.analyzingEssence')}</Text>
                  <Text style={styles.resultHatchAnalyzingSub}>{t('summon.detectingElement')}</Text>
                </View>
              </View>
            )}

            {/* 孵化演出中のフラッシュ */}
            {showUrResultHatchVideo && (
              <View style={styles.resultHatchVideoOverlay} pointerEvents="none">
                <Video
                  source={UR_HATCH_TRANSITION_VIDEO}
                  style={styles.resultHatchVideo}
                  shouldPlay
                  isLooping
                  isMuted
                  resizeMode={ResizeMode.COVER}
                />
              </View>
            )}
            {resultHatchPhase === 'hatching' && !showUrResultHatchVideo && (
              <Animated.View style={[StyleSheet.absoluteFill, styles.resultHatchFlash, resultHatchFlashStyle]} pointerEvents="none" />
            )}

            <ScrollView
              style={styles.resultScroll}
              contentContainerStyle={styles.resultScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.resultTitle}>
                {resultHatchPhase === 'done' ? t('summon.bornFromPhoto') : t('summon.newPartner')}
              </Text>
              {resultMonster.rarity === 'legendary' && (
                <View style={styles.legendaryBadge}>
                  <Text style={styles.legendaryBadgeText}>★ LEGENDARY ★</Text>
                </View>
              )}
              {resultMonster.rarity === 'rare' && (
                <View style={styles.rareBadge}>
                  <Text style={styles.rareBadgeText}>◆ RARE ◆</Text>
                </View>
              )}
              {/* 孵化演出時は卵を揺らす。「この写真から生まれた」演出で写真を薄く背面に表示 */}
              <Animated.View
                style={[
                  styles.resultImageWrap,
                  resultMonster.rarity === 'common' && styles.resultImageWrapCommon,
                  resultMonster.rarity === 'rare' && styles.resultImageWrapRare,
                  resultMonster.rarity === 'legendary' && styles.resultImageWrapLegendary,
                  resultHatchPhase === 'hatching' && resultHatchShakeStyle,
                ]}
              >
                {resultHatchPhotoUri && (resultHatchPhase === 'hatching' || resultHatchPhase === 'done') && (
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Image source={{ uri: resultHatchPhotoUri }} style={styles.resultHatchPhotoFaint} resizeMode="cover" />
                  </View>
                )}
                <View style={styles.resultImageInner}>
                  <Image
                    source={getResultMonsterImageSource(resultMonster)}
                    style={styles.resultImage}
                    resizeMode="cover"
                    resizeMethod="resize"
                    fadeDuration={0}
                  />
                </View>
              </Animated.View>
              <GlassCard style={styles.statsCard}>
                <Text style={styles.monsterName}>{resultMonster.name}</Text>
                <Text style={[styles.statRow, resultMonster.rarity === 'legendary' && styles.statRowLegendary]}>
                  Type: {resultMonster.rarity === 'legendary' ? 'LIGHT (Legendary)' : resultMonster.type}
                </Text>
                <Text style={styles.statRow}>Level: {resultMonster.level}</Text>
                <Text style={styles.statRow}>EXP: {resultMonster.currentExp} / {resultMonster.nextLevelExp}</Text>
              </GlassCard>
              <View style={styles.resultActions}>
                {resultMonster.type === 'EGG' && resultHatchPhase === 'idle' && (
                  <NeonButton style={styles.hatchWithPhotoBtn} onPress={handleResultHatchWithPhoto}>
                    <Text style={styles.againBtnText}>{t('summon.hatchWithPhotoCta')}</Text>
                  </NeonButton>
                )}
                <NeonButton style={[styles.againBtn, summonLoading && styles.summonBtnDisabled]} onPress={() => startSummon(true)} disabled={summonLoading}>
                  <Text style={styles.againBtnText}>{summonLoading ? '...' : t('summon.summonAgain', { cost: String(EGG_PRICE_SKR) })}</Text>
                </NeonButton>
                <Pressable style={styles.backToGateBtn} onPress={() => { setPhase('IDLE'); setResultMonster(null); setResultHatchPhase('idle'); setResultHatchPhotoUri(null); }} disabled={summonLoading}>
                  <Text style={styles.backToGateBtnText}>{t('summon.backToSummon')}</Text>
                </Pressable>
                <Pressable style={[styles.resetOnResultBtn, resetLoading && styles.resetHistoryBtnDisabled]} onPress={handleResetHistory} disabled={resetLoading}>
                  <Text style={styles.resetHistoryBtnText}>{resetLoading ? '...' : 'Reset history'}</Text>
                </Pressable>
              </View>
            </ScrollView>
          </>
        )}

        {phase === 'ANIMATING' && !hasSummonVideo && (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.flashOverlay,
              pendingRarity === 'legendary' && styles.flashOverlayLegendary,
              pendingRarity === 'rare' && styles.flashOverlayRare,
              flashAnimatedStyle,
            ]}
            pointerEvents="none"
          />
        )}
        </View>
        {/* ---------- 下部エリア: Inventory（flex:1 で残り領域・ガチャと重ならない） ---------- */}
        {!detailModalVisible && phase !== 'ANIMATING' && (
        <View style={styles.bottomSection}>
            <Text style={styles.ownedSectionTitle}>My Monsters ({ownedMonsters.length})</Text>
            {ownedMonsters.length === 0 ? (
              <Text style={styles.ownedEmpty}>No Monsters yet. Summon to begin!</Text>
            ) : (
              <FlatList
                data={ownedMonsters}
                keyExtractor={(item) => item.id}
                renderItem={renderOwnedItem}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.ownedListContent}
              />
            )}
        </View>
        )}
      </View>

      {/* ---------- モンスター詳細モーダル（Set Partner / Hatch / Evolve） ---------- */}
      <Modal
        visible={detailModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => { setDetailModalVisible(false); setHatchPhase('idle'); setEvoPhase('idle'); }}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => { setDetailModalVisible(false); setHatchPhase('idle'); setEvoPhase('idle'); }}>
          {selectedMonster && (
            <>
              {evoPhase === 'fanfare' && (
                <View
                  style={[StyleSheet.absoluteFill, styles.evoFullScreenPhase, evolvedToAdult && styles.fanfareMax]}
                  pointerEvents="auto"
                >
                  <View style={[styles.fanfareOverlay, evolvedToAdult && styles.fanfareOverlayMax]} />
                  <Animated.View style={[styles.fanfareContentWrap, fanfareAnimatedStyle]}>
                    <Image
                      key={`fanfare-${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                      source={getMonsterImageSource(selectedMonster)}
                      style={styles.fanfareMonsterImage}
                      resizeMode="contain"
                      resizeMethod="resize"
                      fadeDuration={0}
                    />
                    <Text style={styles.fanfareMonsterName}>{getDisplayName(selectedMonster)}</Text>
                    <NeonButton style={styles.fanfareBackBtn} onPress={() => setEvoPhase('idle')}>
                      <Text style={styles.fanfareBackBtnText}>{t('summon.backToDetails')}</Text>
                    </NeonButton>
                    <Text style={styles.fanfareTaglineShort}>{t('victory.taglineShort')}</Text>
                    <Text style={styles.fanfareTaglineLong}>{t('victory.taglineLong')}</Text>
                  </Animated.View>
                </View>
              )}
              {evoPhase !== 'idle' && evoPhase !== 'fanfare' && (
                <View style={[StyleSheet.absoluteFill, styles.evoFullScreenPhase]} pointerEvents="none">
                  <EvolutionEffectOverlay
                    phase={evoPhase as 'concentration' | 'transformation' | 'explosion'}
                    videoSource={evolutionVideoSource}
                    clarity={evolutionVideoSource ? 'high' : 'normal'}
                  />
                </View>
              )}
            </>
          )}
          {/* 進化中（evoPhase !== 'idle'）はカード本体を隠して、中央のバーが見えないようにする */}
          {selectedMonster && evoPhase === 'idle' && (
            <Pressable style={styles.modalBox} onPress={(e) => e.stopPropagation()}>
              <>
                {hatchPhase === 'flash' && (
                  <Animated.View style={[StyleSheet.absoluteFill, styles.hatchFlash, modalFlashAnimatedStyle]} pointerEvents="none" />
                )}
                {showUrModalHatchVideo && (
                  <View style={styles.modalHatchVideoOverlay} pointerEvents="none">
                    <Video
                      source={UR_HATCH_TRANSITION_VIDEO}
                      style={styles.modalHatchVideo}
                      shouldPlay
                      isLooping
                      isMuted
                      resizeMode={ResizeMode.COVER}
                    />
                  </View>
                )}
                <Text style={styles.modalTitle}>{getDisplayName(selectedMonster)}</Text>
                <Animated.View style={[styles.modalImageWrap, modalShakeAnimatedStyle]}>
                  {(() => {
                    const aura = getMonsterAuraConfig(selectedMonster);
                    return (
                      <View style={[styles.mandalaAura, { backgroundColor: aura.bgColor }]}>
                        <View
                          style={[
                            styles.mandalaRingOuter,
                            {
                              borderColor: aura.outerColor,
                              transform: [{ rotate: `${aura.outerRotation}deg` }],
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.mandalaRingInner,
                            {
                              borderColor: aura.innerColor,
                              transform: [{ rotate: `${aura.innerRotation}deg` }],
                            },
                          ]}
                        />
                        <View style={styles.mandalaCenter}>
                          <Image
                            key={`${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                            source={getMonsterImageSource(selectedMonster)}
                            style={styles.modalImage}
                            resizeMode="cover"
                            resizeMethod="resize"
                            fadeDuration={0}
                          />
                        </View>
                      </View>
                    );
                  })()}
                </Animated.View>
                <Text style={styles.modalStat}>Type: {selectedMonster.type} · {selectedMonster.status}</Text>
                <NeonButton style={styles.modalBtn} onPress={handleSetAsPartner}>
                  <Text style={styles.modalBtnText}>Set as Partner</Text>
                </NeonButton>
                <NeonButton
                  style={styles.modalBtn}
                  onPress={() => setFullViewVisible(true)}
                >
                  <Text style={styles.modalBtnText}>View Full</Text>
                </NeonButton>
                {selectedMonster.status === 'EGG' && (
                  <NeonButton style={styles.modalBtn} onPress={openHatchCamera} disabled={hatchPhase !== 'idle'}>
                    <Text style={styles.modalBtnText}>{hatchPhase !== 'idle' ? '...' : 'Hatch'}</Text>
                  </NeonButton>
                )}
                {(selectedMonster.status === 'BABY' || selectedMonster.status === 'HATCHED') && (
                  <NeonButton
                    style={[styles.modalBtn, evolveLoading && styles.summonBtnDisabled]}
                    onPress={handleEvolve}
                    disabled={evolveLoading}
                  >
                    <Text style={styles.modalBtnText}>{evolveLoading ? '...' : `Evolve (${GAME_SETTINGS.evolution_cost} SKR)`}</Text>
                  </NeonButton>
                )}
                {selectedMonster.status === 'ADULT' && (
                  <>
                    <Text style={styles.modalMaxed}>Max evolution</Text>
                    <NeonButton
                      style={[styles.modalBtn, evolveLoading && styles.summonBtnDisabled]}
                      onPress={handleRevertToBaby}
                      disabled={evolveLoading}
                    >
                      <Text style={styles.modalBtnText}>{evolveLoading ? '...' : 'Revert to Baby'}</Text>
                    </NeonButton>
                  </>
                )}
                <Pressable style={styles.modalClose} onPress={() => { setDetailModalVisible(false); setHatchPhase('idle'); setEvoPhase('idle'); }}>
                  <Text style={styles.backIdleText}>Close</Text>
                </Pressable>
              </>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {/* ---------- Full-screen monster view (tap anywhere to close) ---------- */}
      <Modal
        visible={fullViewVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFullViewVisible(false)}
      >
        <Pressable style={styles.fullViewBackdrop} onPress={() => setFullViewVisible(false)}>
          {selectedMonster && (
            <View style={styles.fullViewBox}>
              {(() => {
                const aura = getMonsterAuraConfig(selectedMonster);
                return (
                  <View style={[styles.fullViewAura, { backgroundColor: aura.bgColor }]}>
                    <View
                      style={[
                        styles.mandalaRingOuter,
                        {
                          borderColor: aura.outerColor,
                          transform: [{ rotate: `${aura.outerRotation}deg` }],
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.mandalaRingInner,
                        {
                          borderColor: aura.innerColor,
                          transform: [{ rotate: `${aura.innerRotation}deg` }],
                        },
                      ]}
                    />
                    <View style={styles.mandalaCenter}>
                      <Image
                        key={`full-${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                        source={getMonsterImageSource(selectedMonster)}
                        style={styles.fullViewImage}
                        resizeMode="contain"
                        resizeMethod="resize"
                        fadeDuration={0}
                      />
                    </View>
                  </View>
                );
              })()}
              <Text style={styles.fullViewName}>{getDisplayName(selectedMonster)}</Text>
              <Text style={styles.fullViewHint}>{t('common.tapToClose') ?? 'Tap anywhere to close'}</Text>
            </View>
          )}
        </Pressable>
      </Modal>

      {/* ---------- Hatch: Camera (expo-camera) ---------- */}
      <CameraCaptureOverlay
        visible={hatchFlow === 'camera'}
        onCapture={(uri) => {
          setHatchPhotoUri(uri);
          setHatchFlow('confirm');
        }}
        onCancel={handleHatchCancelCamera}
        cropAspect1x1={false}
        labels={{
          cancel: 'Cancel',
          takePhoto: 'Take Photo',
          permissionTitle: 'Camera access',
          permissionMessage: 'Allow camera to take a photo for hatch imprinting.',
          permissionButton: 'Allow',
        }}
      />

      {/* ---------- Hatch: Confirm photo (Use this photo / Retake) ---------- */}
      <Modal transparent visible={hatchFlow === 'confirm'} animationType="fade" onRequestClose={handleHatchRetake}>
        <View style={styles.hatchConfirmBackdrop}>
          <View style={styles.hatchConfirmBox}>
            <Text style={styles.hatchConfirmTitle}>{t('summon.useThisPhotoTitle')}</Text>
            {hatchPhotoUri && (
              <Image source={{ uri: hatchPhotoUri }} style={styles.hatchConfirmPreview} resizeMode="cover" />
            )}
            <View style={styles.hatchConfirmActions}>
              <NeonButton style={styles.hatchConfirmBtn} onPress={handleHatchUsePhoto}>
                <Text style={styles.modalBtnText}>{t('summon.useThisPhoto')}</Text>
              </NeonButton>
              <Pressable style={styles.hatchConfirmRetake} onPress={handleHatchRetake}>
                <Text style={styles.hatchConfirmRetakeText}>{t('summon.retake')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ---------- Hatch: Analyzing... ---------- */}
      <Modal transparent visible={hatchFlow === 'analyzing'} animationType="fade">
        <View style={styles.hatchOverlay}>
          <View style={styles.hatchOverlayCard}>
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 16 }} />
            <Text style={styles.hatchOverlayTitle}>{t('summon.analyzing')}</Text>
            <Text style={styles.hatchOverlaySub}>{t('summon.detectingElement')}</Text>
          </View>
        </View>
      </Modal>

      {/* ---------- Hatch: Element Detected ---------- */}
      <Modal transparent visible={hatchFlow === 'element'} animationType="fade">
        <View style={styles.hatchOverlay}>
          <View style={styles.hatchOverlayCard}>
            <Text style={styles.hatchOverlayTitle}>{t('summon.elementDetected', { element: hatchDetectedElement ?? '—' })}</Text>
            <Text style={styles.hatchOverlaySub}>{t('summon.hatchingEgg')}</Text>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050508' },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pageHeaderTitle: { color: COLORS.primary, fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  headerActionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerDemoBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(0,243,255,0.08)',
  },
  headerDemoBtnText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  headerDemoBtnSecondary: {
    borderColor: 'rgba(255,255,255,0.24)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  headerDemoBtnSecondaryText: { color: COLORS.text },
  headerResetBtn: { paddingVertical: 8, paddingHorizontal: 14 },
  headerResetBtnText: { color: COLORS.textDim, fontSize: 14 },
  demoStepBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: 6,
    marginBottom: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,243,255,0.3)',
    backgroundColor: 'rgba(0,243,255,0.08)',
  },
  demoStepBannerText: { color: COLORS.primary, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  demoStepBannerMetaText: { marginTop: 4, color: COLORS.textDim, fontSize: 10, fontWeight: '600', textAlign: 'center' },
  topSection: {
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    overflow: 'hidden',
  },
  idleWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: Spacing.sm },
  title: { color: COLORS.primary, fontSize: 28, fontWeight: '900', letterSpacing: 3, marginBottom: 4 },
  subtitle: { color: COLORS.textDim, fontSize: 13, marginBottom: 16 },
  eggWrap: {
    width: EGG_SIZE,
    height: EGG_SIZE * 0.95,
    marginBottom: Spacing.xl,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(20,20,20,0.8)',
  },
  eggWrapLegendary: {
    borderColor: LEGENDARY_GOLD,
    borderWidth: 3,
    backgroundColor: 'rgba(40,35,0,0.9)',
    shadowColor: LEGENDARY_GOLD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 16,
    elevation: 8,
  },
  eggImage: { width: '100%', height: '100%' },
  costText: { color: COLORS.primary, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  balanceText: { color: COLORS.textDim, fontSize: 12, marginBottom: 20 },
  summonBtn: { minWidth: 200, paddingVertical: 14 },
  summonBtnDisabled: { opacity: 0.5 },
  summonBtnText: { color: '#000', fontWeight: '800', fontSize: 16 },
  animWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summonVideoWrap: {
    ...StyleSheet.absoluteFillObject,
  },
  summonVideo: {
    width: '100%',
    height: '100%',
  },
  flashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
  },
  flashOverlayLegendary: {
    backgroundColor: LEGENDARY_GLOW,
  },
  flashOverlayRare: {
    backgroundColor: 'rgba(147, 51, 234, 0.4)', // 紫のグロー
  },
  magicCircleImage: {
    position: 'absolute',
    width: EGG_SIZE * 1.6,
    height: EGG_SIZE * 1.6,
    top: '50%',
    left: '50%',
    marginLeft: -(EGG_SIZE * 0.8),
    marginTop: -(EGG_SIZE * 0.8),
  },
  purpleGlow: {
    position: 'absolute',
    width: EGG_SIZE * 2,
    height: EGG_SIZE * 2,
    borderRadius: EGG_SIZE,
    backgroundColor: 'rgba(147, 51, 234, 0.3)',
    top: '50%',
    left: '50%',
    marginLeft: -EGG_SIZE,
    marginTop: -EGG_SIZE,
    shadowColor: '#9333ea',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 10,
  },
  lightningFlash: {
    backgroundColor: '#fff',
  },
  eggWrapRare: {
    borderColor: '#9333ea',
    borderWidth: 3,
    backgroundColor: 'rgba(147, 51, 234, 0.1)',
    shadowColor: '#9333ea',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 8,
  },
  legendaryBadgeText: {
    color: LEGENDARY_GOLD,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  resultScroll: { flex: 1 },
  resultScrollContent: { alignItems: 'center', paddingTop: 8, paddingBottom: 16 },
  resultTitle: { color: COLORS.primary, fontSize: 24, fontWeight: '900', marginBottom: 16, letterSpacing: 1 },
  resultImageWrap: {
    width: EGG_SIZE,
    height: EGG_SIZE * 0.95,
    minHeight: 160,
    marginBottom: Spacing.lg,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    backgroundColor: 'rgba(40,35,30,0.95)',
  },
  resultImageWrapCommon: {
    borderColor: 'rgba(255,255,255,0.6)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 6,
  },
  resultImageWrapRare: {
    borderColor: '#7dd3fc',
    borderWidth: 3,
    shadowColor: '#7dd3fc',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 14,
    elevation: 8,
  },
  resultImageWrapLegendary: {
    borderColor: LEGENDARY_GOLD,
    borderWidth: 3,
    shadowColor: LEGENDARY_GOLD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 20,
    elevation: 12,
  },
  resultImageInner: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultHatchOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  resultHatchVideoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    zIndex: 4,
  },
  resultHatchVideo: {
    width: '100%',
    height: '100%',
    opacity: 0.92,
  },
  resultHatchPhotoBg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    opacity: 0.25,
  },
  resultHatchAnalyzingCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 260,
  },
  resultHatchAnalyzingTitle: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
    textAlign: 'center',
  },
  resultHatchAnalyzingSub: {
    color: COLORS.textDim,
    fontSize: 14,
    textAlign: 'center',
  },
  resultHatchFlash: {
    backgroundColor: '#fff',
    zIndex: 5,
  },
  resultHatchPhotoFaint: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    opacity: 0.35,
  },
  hatchWithPhotoBtn: {
    width: '100%',
    paddingVertical: 14,
  },
  legendaryBadge: {
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: LEGENDARY_GLOW,
    borderWidth: 1,
    borderColor: LEGENDARY_GOLD,
  },
  rareBadge: {
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(125, 211, 252, 0.25)',
    borderWidth: 1,
    borderColor: '#7dd3fc',
  },
  rareBadgeText: { color: '#7dd3fc', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  resultImage: { width: '100%', height: '100%', minHeight: 160, backgroundColor: 'rgba(60,50,40,0.9)', borderRadius: 22 },
  statsCard: { width: '100%', padding: Spacing.lg, marginBottom: Spacing.lg },
  monsterName: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 8 },
  statRow: { color: COLORS.textDim, fontSize: 14, marginBottom: 4 },
  statRowLegendary: { color: LEGENDARY_GOLD },
  resultActions: { width: '100%', gap: 10 },
  againBtn: { width: '100%', paddingVertical: 14 },
  againBtnText: { color: '#000', fontWeight: '800', fontSize: 14 },
  backToGateBtn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
  },
  backToGateBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  resetOnResultBtn: { paddingVertical: 10, alignItems: 'center' },
  backIdle: { paddingVertical: 12, paddingHorizontal: 24 },
  backIdleText: { color: COLORS.textDim, fontSize: 14 },
  bottomSection: {
    flex: 1,
    minHeight: 140,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  ownedSectionTitle: { color: COLORS.primary, fontSize: 14, fontWeight: '800', letterSpacing: 1, marginBottom: 12 },
  resetHistoryBtn: { paddingVertical: 6, paddingHorizontal: 12 },
  resetHistoryBtnDisabled: { opacity: 0.5 },
  resetHistoryBtnText: { color: COLORS.textDim, fontSize: 12 },
  ownedEmpty: { color: COLORS.textDim, fontSize: 14, textAlign: 'center', marginTop: 24 },
  ownedListContent: { paddingRight: Spacing.xl },
  ownedItem: {
    width: OWNED_ITEM_SIZE,
    marginRight: 12,
    alignItems: 'center',
  },
  ownedItemActive: { opacity: 1 },
  ownedItemImage: {
    width: OWNED_ITEM_SIZE,
    height: OWNED_ITEM_SIZE,
    borderRadius: OWNED_ITEM_SIZE / 2,
    backgroundColor: COLORS.border,
  },
  ownedItemLabelWrap: { alignItems: 'center', marginTop: 4, maxWidth: OWNED_ITEM_SIZE },
  ownedItemName: { color: COLORS.text, fontSize: 10 },
  ownedItemBadge: { color: COLORS.primary, fontSize: 9, fontWeight: '700', marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalBox: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHatchVideoOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
    overflow: 'hidden',
    zIndex: 1,
    backgroundColor: '#000',
  },
  modalHatchVideo: {
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 12 },
  modalImage: { width: 120, height: 120, borderRadius: 60, backgroundColor: COLORS.border },
  modalStat: { color: COLORS.textDim, fontSize: 13, marginBottom: 20 },
  modalBtn: { width: '100%', paddingVertical: 14, marginBottom: 12 },
  modalBtnText: { color: '#000', fontWeight: '800', fontSize: 14 },
  modalClose: { paddingVertical: 8 },
  modalImageWrap: { marginBottom: 18 },
  mandalaAura: {
    width: 180,
    height: 180,
    borderRadius: 90,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  mandalaRingOuter: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  mandalaRingInner: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderStyle: 'dashed',
  },
  mandalaCenter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullViewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  fullViewBox: {
    width: '100%',
    alignItems: 'center',
  },
  fullViewAura: {
    width: SCREEN_WIDTH * 0.8,
    height: SCREEN_WIDTH * 0.8,
    borderRadius: (SCREEN_WIDTH * 0.8) / 2,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  fullViewImage: {
    width: '80%',
    height: '80%',
    borderRadius: 24,
    overflow: 'hidden',
  },
  fullViewName: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 20,
    textAlign: 'center',
  },
  fullViewHint: {
    color: COLORS.textDim,
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  modalMaxed: { color: COLORS.success, fontSize: 13, fontWeight: '700', marginBottom: 12 },
  hatchFlash: { backgroundColor: '#fff' },
  evoFullScreenPhase: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  fanfareMax: { backgroundColor: 'rgba(0,0,0,0.92)' },
  fanfareOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  fanfareOverlayMax: { backgroundColor: 'transparent' },
  fanfareContentWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  fanfareMonsterImage: {
    width: '85%',
    maxWidth: 320,
    aspectRatio: 1,
    borderRadius: 32,
    backgroundColor: 'rgba(10,10,20,0.9)',
    borderWidth: 2,
    borderColor: LEGENDARY_GOLD,
    marginBottom: 16,
  },
  fanfareMonsterName: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 20,
    textAlign: 'center',
    letterSpacing: 1,
  },
  fanfareBackBtn: {
    minWidth: 220,
    paddingVertical: 14,
    marginTop: 4,
  },
  fanfareBackBtnText: { color: '#000', fontWeight: '800', fontSize: 14, textAlign: 'center' },
  fanfareTaglineShort: {
    marginTop: 14,
    color: LEGENDARY_GOLD,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  fanfareTaglineLong: {
    marginTop: 6,
    color: COLORS.textDim,
    fontSize: 11,
    textAlign: 'center',
  },
  // クリスタルコイン本体
  fanfareCoinOuter: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: LEGENDARY_GOLD,
    backgroundColor: 'rgba(10,10,20,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: LEGENDARY_GOLD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 18,
    elevation: 16,
  },
  fanfareCoinInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'linear-gradient(135deg, #00f3ff, #ff00aa)', // 実際にはネオン感は色で表現
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  fanfareCoinIcon: {
    color: LEGENDARY_GOLD,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 4,
  },
  fanfareCoinGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(0,243,255,0.12)',
  },
  fanfareCoinShadow: {
    position: 'absolute',
    width: 120,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.85)',
    bottom: -40,
  },
  fanfareBadgeText: {
    marginTop: 32,
    color: LEGENDARY_GOLD,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 3,
  },
  fanfareParticles: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' },
  fanfareParticle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: LEGENDARY_GOLD,
    opacity: 0.8,
  },
  evoOverlay: { backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center' },
  evoPhaseText: { color: COLORS.primary, fontSize: 18, fontWeight: '800', letterSpacing: 2, textAlign: 'center', paddingHorizontal: 24 },
  hatchConfirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  hatchConfirmBox: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  hatchConfirmTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 16 },
  hatchConfirmPreview: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginBottom: 20,
    backgroundColor: COLORS.border,
  },
  hatchConfirmActions: { width: '100%', gap: 12, alignItems: 'center' },
  hatchConfirmBtn: { width: '100%', paddingVertical: 14 },
  hatchConfirmRetake: { paddingVertical: 12, paddingHorizontal: 24 },
  hatchConfirmRetakeText: { color: COLORS.textDim, fontSize: 15, fontWeight: '600' },
  hatchOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  hatchOverlayCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 260,
  },
  hatchOverlayTitle: { color: COLORS.primary, fontSize: 20, fontWeight: '900', letterSpacing: 1, marginBottom: 8, textAlign: 'center' },
  hatchOverlaySub: { color: COLORS.textDim, fontSize: 14, textAlign: 'center' },
});
