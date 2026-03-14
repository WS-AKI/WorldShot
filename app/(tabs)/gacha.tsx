import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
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
import { getMyMonsters, hatchEgg, debugResetAccount, imprintHatchToBaby, evolveWithPhoto, debugRevertToBaby, resetEvolutionBadges, type MonsterRow, type EvolutionBadges } from '@/lib/supabase-monsters';
import { getMonsterImage, getEggImageFromRank, getEggImageForList, getMonsterImageFromKey, type MonsterStage, type MonsterRarity } from '@/src/utils/monsterAssets';
import { MONSTER_ASSETS } from '@/assets/monsterAssets';
import * as ImagePicker from 'expo-image-picker';
import { determineAttributeFromPhotoAsync, getEvolutionCost, canAffordEvolution, INTERNAL_ATTRIBUTE_PREFIX, parseEvolutionMonsterId, checkBadgeEligible, type MonsterAttribute } from '@/src/utils/evolutionLogic';
import { CameraCaptureOverlay } from '@/components/CameraCaptureOverlay';
import { decrementProfileSkr, getProfile } from '@/lib/supabase-profiles';
import { Screen } from '@/components/ui/Screen';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { EvolutionEffectOverlay } from '@/components/EvolutionEffectOverlay';
import { EvolutionEffectOverlayLuxury } from '@/components/EvolutionEffectOverlayLuxury';
import { SafeImage } from '@/components/ui/SafeImage';
import { COLORS, Spacing } from '@/constants/design';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  getCrackLeadMs,
  getHatchTransitionVideoSource,
  getSummonSfxStartDelayMs,
  getSummonVideoConfig,
  getVideoRevealDelayMs,
  HATCH_UR_DURATION_MS,
  normalizeEggRank,
  SUMMON_SOUND_BY_LAYER,
  SUMMON_UR_DURATION_MS,
  type EggRank,
  type SummonSfxLayer,
} from '@/src/config/summon-effects';
import { EvolutionVideoMap, getSrVideoAttribute, getUrEvolutionVideoSource } from '@/src/constants/evolutionVideoMap';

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
const PRIMAL_REX_MONSTER_KEY = 'ur_fire_01'; // 進画フレーム判定用（contain/cover）

type LoopingVideoLayerProps = {
  source: number;
  style?: any;
  loop?: boolean;
  onFinish?: () => void;
  /** Max ms before forcing onFinish (guards against playToEnd not firing). */
  timeoutMs?: number;
};

const DEFAULT_VIDEO_TIMEOUT_MS = 10000;

const PLAY_READY_FALLBACK_MS = 500;

function LoopingVideoLayer({ source, style, loop = true, onFinish, timeoutMs }: LoopingVideoLayerProps) {
  const hasFinishedRef = useRef(false);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasStartedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const player = useVideoPlayer(source, (videoPlayer) => {
    videoPlayer.loop = loop;
    videoPlayer.muted = true;
  });

  const safeFinish = useCallback(() => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    if (timeoutIdRef.current) { clearTimeout(timeoutIdRef.current); timeoutIdRef.current = null; }
    onFinishRef.current?.();
  }, []);

  const startPlayback = useCallback(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    try {
      player.replay();
      player.play();
    } catch { /* noop */ }
  }, [player]);

  // 再生開始: readyToPlay を待つ＋フォールバック遅延（ネイティブが準備できる前に play すると再生されないことがある）
  useEffect(() => {
    hasFinishedRef.current = false;
    hasStartedRef.current = false;
    player.loop = loop;
    player.muted = true;

    const sub = player.addListener('statusChange', (payload: { status: string }) => {
      if (payload.status === 'readyToPlay') startPlayback();
    });
    if (player.status === 'readyToPlay') startPlayback();
    const fallbackId = setTimeout(startPlayback, PLAY_READY_FALLBACK_MS);

    if (!loop) {
      timeoutIdRef.current = setTimeout(safeFinish, timeoutMs ?? DEFAULT_VIDEO_TIMEOUT_MS);
    }

    return () => {
      sub.remove();
      clearTimeout(fallbackId);
      if (timeoutIdRef.current) { clearTimeout(timeoutIdRef.current); timeoutIdRef.current = null; }
    };
  }, [loop, player, source, safeFinish, startPlayback, timeoutMs]);

  useEffect(() => {
    if (loop) return;
    const sub = player.addListener('playToEnd', safeFinish);
    return () => sub.remove();
  }, [loop, player, safeFinish]);

  return (
    <VideoView
      player={player}
      style={style}
      contentFit="cover"
      nativeControls={false}
      fullscreenOptions={{ enable: false }}
      allowsPictureInPicture={false}
    />
  );
}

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

function isResultEgg(monster: ResultMonster | null | undefined): boolean {
  if (!monster) return false;
  // Prefer status because type can be stale in some flows.
  return (monster.status ?? null) === 'EGG';
}

function canAncientHatch(eggRank: string | null | undefined): boolean {
  // Ancient variant is only allowed for UR eggs.
  return normalizeEggRank(eggRank) === 'ur';
}

type ResultHatchPhase = 'idle' | 'analyzing' | 'hatching' | 'done';
/** クイック孵化で手動選択する際の属性（THUNDER → EARTH にマッピング） */
const QUICK_HATCH_ATTRIBUTES: MonsterAttribute[] = ['FIRE', 'WATER', 'EARTH', 'DARK'];

/** デモ用: 孵化時のプレイスタイル統計（battle多→種族01, judge多→種族02）。後でデバッグUIから切り替え予定 */
const DEMO_USER_STATS = { battleCount: 10, judgeCount: 0 };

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

/** 属性の表示ラベル（検出メッセージ用）。t は useLocale().t を渡す */
function getAttributeLabel(t: (key: string) => string, attribute: MonsterAttribute | null | undefined): string {
  if (!attribute) return '—';
  const keyMap: Record<string, string> = {
    FIRE: 'summon.elementFire',
    WATER: 'summon.elementWater',
    EARTH: 'summon.elementEarth',
    LIGHT: 'summon.elementLight',
    THUNDER: 'summon.elementThunder',
    DARK: 'summon.elementDark',
    MYSTERY: '—',
  };
  const key = keyMap[attribute];
  return key ? t(key) : attribute;
}

/** 成長段階に応じた表示名: EGG → Mystery Egg, BABY → [Element] Hatchling, ADULT → [Element] [Species]。monster_key があればその属性で表示。 */
function getDisplayName(row: MonsterRow): string {
  const status = row.status ?? 'EGG';
  let typeKey: string = (row.type && row.type !== 'EGG' ? row.type : 'FIRE');
  if (row.monster_key?.trim()) {
    const parsed = parseEvolutionMonsterId(row.monster_key);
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
        return getEggImageFromRank(row.egg_rank) as { uri: string } | number;
      } catch {
        // フォールバックは従来ロジックに任せる
      }
    }
    // monster_key があれば、段階（n/r/sr/ur）に応じて baby/adult 画像を選択
    if (row.monster_key && (stage === 'BABY' || stage === 'HATCHED' || stage === 'ADULT')) {
      const parsed = parseEvolutionMonsterId(row.monster_key);
      const keyStage = parsed?.stage === 'n' ? 'baby' : 'adult';
      return getMonsterImageFromKey(row.monster_key, keyStage) as { uri: string } | number;
    }
    const src = getMonsterImage({
      stage,
      type: row.type,
      rarity: getRarity(row) as MonsterRarity,
    });
    return (typeof src === 'number' ? src : { uri: (src as { uri?: string }).uri ?? '' }) as { uri: string } | number;
  }
  const url = row.image_url?.trim();
  if (url && url.startsWith('http')) return { uri: url };
  return getMonsterImage({ stage: 'EGG', type: row.type, rarity: 'COMMON' }) as { uri: string } | number;
}

/** 図鑑リスト用：卵は egg2、それ以外は getMonsterImageSource と同じ */
function getMonsterImageSourceForList(row: MonsterRow): { uri: string } | number {
  if ((row.status ?? 'EGG') === 'EGG') {
    return getEggImageForList() as { uri: string } | number;
  }
  return getMonsterImageSource(row);
}

function getResultMonsterImageSource(rm: ResultMonster): { uri: string } | number {
  const stage = (rm.status === 'BABY' || rm.status === 'HATCHED' ? 'BABY' : rm.status === 'ADULT' ? 'ADULT' : 'EGG') as MonsterStage;
  // 図鑑リストと同様、卵は egg2 を表示
  if (stage === 'EGG') {
    return getEggImageForList() as { uri: string } | number;
  }
  // 結果表示も monster_key の段階（n/r/sr/ur）に応じて baby/adult 画像を選択
  if (rm.monster_key && (stage === 'BABY' || stage === 'ADULT')) {
    const parsed = parseEvolutionMonsterId(rm.monster_key);
    const keyStage = parsed?.stage === 'n' ? 'baby' : 'adult';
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
  const parsed = parseEvolutionMonsterId(monster.monster_key ?? '');
  const inferredStage = parsed?.stage ?? normalizeEggRank(monster.egg_rank ?? null);
  if (!inferredStage || inferredStage === 'ur' || inferredStage === 'n') return undefined;

  const inferredAttribute = (parsed?.attribute ?? monster.type ?? '').toLowerCase();

  if (inferredStage === 'r') {
    const srKey = getSrVideoAttribute(inferredAttribute);
    return EvolutionVideoMap.sr[srKey];
  }
  // monster_key が取れない場合でも、sr->ur は属性ベースのフォールバック動画を必ず再生する。
  const speciesId = parsed?.speciesId ?? '02';
  return getUrEvolutionVideoSource(inferredAttribute, speciesId);
}

function getEvolutionFrameModeForMonster(monster: MonsterRow | null): 'cover' | 'contain' {
  if (!monster) return 'cover';
  const key = (monster.monster_key ?? '').toLowerCase();
  const type = (monster.type ?? '').toUpperCase();
  const rank = normalizeEggRank(monster.egg_rank ?? null);
  const isSrFamily = rank === 'sr' || key.startsWith('sr_');
  const isSrDark = key.startsWith('sr_dark_') || (isSrFamily && type === 'DARK');
  const isSrWater = key.startsWith('sr_water_') || (isSrFamily && type === 'WATER');
  const isUrFire01 = key === PRIMAL_REX_MONSTER_KEY || (rank === 'ur' && type === 'FIRE');
  // Show full body for heavy close-up effects.
  if (isSrDark || isSrWater || isUrFire01) return 'contain';
  return 'cover';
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
  const isUrFire01 = key === PRIMAL_REX_MONSTER_KEY || (rank === 'ur' && type === 'FIRE');
  if (isSrDark) {
    // Keep dark effect punchy and prevent visible looping.
    return { concentration: 1700, transformation: 1300, explosion: 850 };
  }
  if (isSrWater) {
    // Keep SR water adult reveal longer for clearer showcase.
    return { concentration: 2900, transformation: 2400, explosion: 1700 };
  }
  if (isUrFire01) {
    // Keep UR fire on screen longer without increasing asset size.
    return { concentration: 2600, transformation: 2100, explosion: 1300 };
  }
  // R→SR / SR→UR: longer phase durations so evolution video plays longer
  const parsed = parseEvolutionMonsterId(monster.monster_key ?? '');
  if (parsed?.stage === 'r') {
    return { concentration: 2600, transformation: 2400, explosion: 1600 };
  }
  if (parsed?.stage === 'sr') {
    return { concentration: 3200, transformation: 2800, explosion: 1800 };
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
  if (rarity === 'legendary') palette = 'museum';
  else if (rarity === 'rare') palette = 'gallery';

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
  const [urEvolutionVideoReplayVisible, setUrEvolutionVideoReplayVisible] = useState(false);
  const [evolveLoading, setEvolveLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [hatchPhase, setHatchPhase] = useState<'idle' | 'shaking' | 'flash' | 'baby'>('idle');
  const [evoPhase, setEvoPhase] = useState<'idle' | 'concentration' | 'transformation' | 'explosion' | 'fanfare'>('idle');
  const [evolvedToAdult, setEvolvedToAdult] = useState(false);
  const [evolutionDetectedAttribute, setEvolutionDetectedAttribute] = useState<MonsterAttribute | null>(null);
  const pendingResultRef = useRef<ResultMonster | null>(null);
  const summonSfxRef = useRef<Record<SummonSfxLayer, Partial<Record<EggRank, ReturnType<typeof createAudioPlayer>>>>>({
    charge: {},
    crack: {},
  });
  const evolutionSfxPlayerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const evolutionVideoEndResolveRef = useRef<(() => void) | null>(null);
  const modalHatchVideoResolveRef = useRef<(() => void) | null>(null);
  const summonSfxTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const summonSfxTokenRef = useRef(0);
  const summonAudioModeReadyRef = useRef(false);

  type HatchFlowStep = 'idle' | 'camera' | 'confirm' | 'analyzing' | 'element' | 'hatching';
  const [hatchFlow, setHatchFlow] = useState<HatchFlowStep>('idle');
  const [hatchPhotoUri, setHatchPhotoUri] = useState<string | null>(null);
  const [hatchDetectedAttribute, setHatchDetectedAttribute] = useState<MonsterAttribute | null>(null);
  const pendingHatchMonsterRef = useRef<MonsterRow | null>(null);

  // ガチャ結果画面からの孵化（Hatch with Photo）
  const [resultHatchPhotoUri, setResultHatchPhotoUri] = useState<string | null>(null);
  const [resultHatchPhase, setResultHatchPhase] = useState<ResultHatchPhase>('idle');
  const [resultHatchDetectedAttribute, setResultHatchDetectedAttribute] = useState<MonsterAttribute | null>(null);
  const [summonVideoSession, setSummonVideoSession] = useState(0);
  const demoElementCycleRef = useRef(0);
  const quickHatchLongPressTriggeredRef = useRef(false);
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
  const fanfareAuraScale = useSharedValue(0.9);
  const fanfareAuraOpacity = useSharedValue(0);
  const fanfareHaloSpin = useSharedValue(0);
  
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
  const DEMO_MS = 1;
  const HATCH_ANALYZE_MS = 700;
  const HATCH_ELEMENT_REVEAL_MS = 400;
  const RESULT_HATCH_ANALYZE_MS = 600;
  /** 孵化後・卵／赤ちゃんの画像表示時間（ms） */
  const HATCH_BABY_DISPLAY_MS = 2500;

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

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  const waitUntil = async (cond: () => boolean, timeoutMs: number, pollMs = 100): Promise<boolean> => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (cond()) return true;
      await wait(pollMs);
    }
    return cond();
  };

  const resultHatchCompletedRef = useRef(false);

  const resetResultHatchFlow = useCallback(() => {
    setResultHatchPhase('idle');
    setResultHatchPhotoUri(null);
    setResultHatchDetectedAttribute(null);
    quickHatchLongPressTriggeredRef.current = false;
    resultHatchCompletedRef.current = false;
  }, []);

  const clearSummonSfxTimers = useCallback(() => {
    summonSfxTimersRef.current.forEach((timer) => clearTimeout(timer));
    summonSfxTimersRef.current = [];
    summonSfxTokenRef.current += 1;
  }, []);

  const stopSummonSfxPlayback = useCallback(async () => {
    const allSounds = [
      ...Object.values(summonSfxRef.current.charge),
      ...Object.values(summonSfxRef.current.crack),
    ].filter(Boolean) as ReturnType<typeof createAudioPlayer>[];
    await Promise.all(allSounds.map(async (sound) => {
      try {
        sound.pause();
        await sound.seekTo(0);
      } catch {
        // noop
      }
    }));
  }, []);

  const stopEvolutionSfxPlayback = useCallback(async () => {
    const player = evolutionSfxPlayerRef.current;
    if (!player) return;
    try {
      player.pause();
    } catch {
      // noop
    }
  }, []);

  const ensureSummonAudioMode = useCallback(async (): Promise<boolean> => {
    if (summonAudioModeReadyRef.current) return true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'duckOthers',
        shouldRouteThroughEarpiece: false,
      });
      summonAudioModeReadyRef.current = true;
      return true;
    } catch {
      // Retry with a minimal payload for wider runtime compatibility.
      try {
        await setAudioModeAsync({ playsInSilentMode: true });
        summonAudioModeReadyRef.current = true;
        return true;
      } catch {
        return false;
      }
    }
  }, []);

  const playSummonSound = useCallback(async (layer: SummonSfxLayer, rank: EggRank) => {
    await ensureSummonAudioMode();
    let cached = summonSfxRef.current[layer][rank];
    // Fallback: if preload failed, build a player on demand.
    if (!cached) {
      try {
        cached = createAudioPlayer(SUMMON_SOUND_BY_LAYER[layer][rank]);
        cached.volume = layer === 'charge' ? 0.95 : 1;
        cached.loop = false;
        summonSfxRef.current[layer][rank] = cached;
      } catch {
        return;
      }
    }
    try {
      await cached.seekTo(0);
      cached.play();
    } catch {
      // One-time retry with a fresh player to recover from stale native handles.
      try {
        const fresh = createAudioPlayer(SUMMON_SOUND_BY_LAYER[layer][rank]);
        fresh.volume = layer === 'charge' ? 0.95 : 1;
        fresh.loop = false;
        summonSfxRef.current[layer][rank] = fresh;
        fresh.play();
      } catch {
        // Ignore audio failures to keep summon flow uninterrupted.
      }
    }
  }, [ensureSummonAudioMode]);

  const playEvolutionSfx = useCallback(async (monster: MonsterRow | null) => {
    if (!monster) return;
    await ensureSummonAudioMode();
    const key = (monster.monster_key ?? '').toLowerCase();
    const type = (monster.type ?? '').toUpperCase();
    const rank = normalizeEggRank(monster.egg_rank ?? null);
    const isSrFamily = rank === 'sr' || key.startsWith('sr_');
    const isSrDark = key.startsWith('sr_dark_') || (isSrFamily && type === 'DARK');
    const isSrWater = key.startsWith('sr_water_') || (isSrFamily && type === 'WATER');
    const isUrFire01 = key === PRIMAL_REX_MONSTER_KEY || (rank === 'ur' && type === 'FIRE');
    const source = isUrFire01
      ? SUMMON_SOUND_BY_LAYER.charge.ur
      : isSrDark
        ? SUMMON_SOUND_BY_LAYER.crack.sr
        : isSrWater
          ? SUMMON_SOUND_BY_LAYER.charge.sr
          : SUMMON_SOUND_BY_LAYER.charge.r;
    try {
      if (evolutionSfxPlayerRef.current) {
        try {
          evolutionSfxPlayerRef.current.pause();
          evolutionSfxPlayerRef.current.remove();
        } catch {
          // noop
        }
      }
      const player = createAudioPlayer(source);
      player.volume = 0.92;
      player.loop = false;
      evolutionSfxPlayerRef.current = player;
      player.play();
    } catch {
      // ignore
    }
  }, [ensureSummonAudioMode]);

  const playSummonSfxForRank = useCallback((rank: EggRank | null) => {
    if (!rank) return;
    clearSummonSfxTimers();
    const token = summonSfxTokenRef.current;
    const sfxStartDelay = getSummonSfxStartDelayMs(rank);
    const crackDelay = Math.max(180, getVideoRevealDelayMs(rank) - getCrackLeadMs(rank));
    const chargeTimer = setTimeout(() => {
      if (summonSfxTokenRef.current !== token) return;
      void playSummonSound('charge', rank);
      const crackTimer = setTimeout(() => {
        if (summonSfxTokenRef.current !== token) return;
        void playSummonSound('crack', rank);
      }, crackDelay);
      summonSfxTimersRef.current.push(crackTimer);
    }, sfxStartDelay);
    summonSfxTimersRef.current.push(chargeTimer);
  }, [clearSummonSfxTimers, playSummonSound]);

  useEffect(() => {
    let cancelled = false;
    const loadSummonSfx = async () => {
      try {
        await ensureSummonAudioMode();
        for (const rank of Object.keys(SUMMON_SOUND_BY_LAYER.charge) as EggRank[]) {
          if (cancelled) return;
          const charge = createAudioPlayer(SUMMON_SOUND_BY_LAYER.charge[rank]);
          charge.volume = 0.95;
          charge.loop = false;
          const crack = createAudioPlayer(SUMMON_SOUND_BY_LAYER.crack[rank]);
          crack.volume = 1;
          crack.loop = false;
          summonSfxRef.current.charge[rank] = charge;
          summonSfxRef.current.crack[rank] = crack;
        }
      } catch {
        // Ignore preload failures; visuals still work.
      }
    };
    loadSummonSfx();
    return () => {
      cancelled = true;
      summonAudioModeReadyRef.current = false;
      clearSummonSfxTimers();
      void stopSummonSfxPlayback();
      void stopEvolutionSfxPlayback();
      const allSounds = [
        ...Object.values(summonSfxRef.current.charge),
        ...Object.values(summonSfxRef.current.crack),
      ].filter(Boolean) as ReturnType<typeof createAudioPlayer>[];
      allSounds.forEach((sound) => {
        try {
          sound.pause();
          sound.remove();
        } catch {
          // noop
        }
      });
      if (evolutionSfxPlayerRef.current) {
        try {
          evolutionSfxPlayerRef.current.pause();
          evolutionSfxPlayerRef.current.remove();
        } catch {
          // noop
        }
      }
    };
  }, [clearSummonSfxTimers, stopSummonSfxPlayback, stopEvolutionSfxPlayback, ensureSummonAudioMode]);

  useEffect(() => {
    // Screen recording can temporarily move app to inactive state.
    // Re-assert audio mode and SFX timing when app returns active mid-summon.
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState !== 'active') return;
      if (phaseRef.current !== 'ANIMATING' || animationState !== 'charging') return;
      const rank = pendingEggRank ?? (pendingRarity ? getRankFromRarity(pendingRarity) : null);
      if (!rank) return;
      void ensureSummonAudioMode();
      playSummonSfxForRank(rank);
    });
    return () => sub.remove();
  }, [animationState, pendingEggRank, pendingRarity, playSummonSfxForRank, ensureSummonAudioMode]);

  useEffect(() => {
    if (evoPhase === 'concentration') {
      void playEvolutionSfx(selectedMonster);
      return;
    }
    if (evoPhase === 'idle' || evoPhase === 'fanfare') {
      void stopEvolutionSfxPlayback();
    }
  }, [evoPhase, selectedMonster, playEvolutionSfx, stopEvolutionSfxPlayback]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState !== 'active') return;
      if (evoPhase === 'idle' || evoPhase === 'fanfare') return;
      void playEvolutionSfx(selectedMonster);
    });
    return () => sub.remove();
  }, [evoPhase, selectedMonster, playEvolutionSfx]);

  // IDLE状態での呼吸アニメーション（egg_mystery.png）
  useEffect(() => {
    if (phase === 'IDLE' && animationState === 'idle') {
      eggPulseScale.value = withRepeat(
        withSequence(
        withTiming(1.05, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      );
    } else {
      eggPulseScale.value = 1;
    }
  }, [phase, animationState]);

  useEffect(() => {
    if (evoPhase === 'fanfare') {
      // Keep reveal stable and readable across all evolutions.
      fanfareScale.value = 0;
      fanfareFlip.value = 0;
      fanfareFloat.value = 0;

      fanfareScale.value = withSequence(
        withSpring(1.02, { damping: 12, stiffness: 140 }),
        withTiming(1, {
          duration: 220 * DEMO_MS,
          easing: Easing.inOut(Easing.cubic),
        })
      );

      // Add subtle non-inverting rotation for richer feel.
      fanfareFlip.value = withSequence(
        withTiming(-4, { duration: 180 * DEMO_MS, easing: Easing.out(Easing.cubic) }),
        withTiming(4, { duration: 260 * DEMO_MS, easing: Easing.inOut(Easing.sin) }),
        withTiming(-2, { duration: 220 * DEMO_MS, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 220 * DEMO_MS, easing: Easing.out(Easing.cubic) })
      );

      fanfareFloat.value = withSequence(
        withTiming(-2, {
          duration: 420 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(2, {
          duration: 420 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(0, {
          duration: 320 * DEMO_MS,
          easing: Easing.inOut(Easing.sin),
        })
      );
      // Add layered aura burst for a more exciting evolution finale.
      fanfareAuraOpacity.value = withSequence(
        withTiming(0.9, { duration: 260 * DEMO_MS, easing: Easing.out(Easing.cubic) }),
        withTiming(0.45, { duration: 380 * DEMO_MS, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.72, { duration: 340 * DEMO_MS, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.5, { duration: 320 * DEMO_MS, easing: Easing.inOut(Easing.sin) })
      );
      fanfareAuraScale.value = withSequence(
        withTiming(0.88, { duration: 120 * DEMO_MS, easing: Easing.out(Easing.cubic) }),
        withTiming(1.08, { duration: 360 * DEMO_MS, easing: Easing.out(Easing.cubic) }),
        withTiming(1.0, { duration: 300 * DEMO_MS, easing: Easing.inOut(Easing.sin) })
      );
      fanfareHaloSpin.value = withRepeat(
        withTiming(360, { duration: 2200 * DEMO_MS, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      fanfareScale.value = 0;
      fanfareFlip.value = 0;
      fanfareFloat.value = 0;
      fanfareAuraScale.value = 0.9;
      fanfareAuraOpacity.value = 0;
      fanfareHaloSpin.value = 0;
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
      return () => {
        setPhase('IDLE');
        setResultMonster(null);
        resetResultHatchFlow();
      };
    }, [loadOwnedMonsters, resetResultHatchFlow])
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
    void stopSummonSfxPlayback();
    setPhase('RESULT');
    setResultMonster(pendingResultRef.current ?? null);
    // Previous hatch states can hide result actions/video on the next summon.
    resetResultHatchFlow();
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
  }, [clearSummonSfxTimers, stopSummonSfxPlayback, loadOwnedMonsters, flashOpacity, containerShakeX, containerShakeY, magicCircleOpacity, magicCircleScale, magicCirclePulse, purpleGlowOpacity, lightningFlashOpacity, eggScale, resetResultHatchFlow]);

  // SR演出: 魔法陣の無限回転（0→360deg のループ）
  const loopMagicCircleRotation = useCallback(() => {
    magicCircleRotation.value = 0;
    magicCircleRotation.value = withRepeat(
      withTiming(360, { duration: 3000, easing: Easing.linear }),
      -1,
      false
    );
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
    if (resultHatchPhase === 'analyzing' || resultHatchPhase === 'hatching') {
      toast.show(t('summon.hatchInProgress'), { title: t('summon.hatchTitle') });
      return;
    }
    clearSummonSfxTimers();
    void stopSummonSfxPlayback();
    resetResultHatchFlow();
    setSummonLoading(true);
    setSummonVideoSession((prev) => prev + 1);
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
  }, [walletAddress, canSummon, skrBalance, clearSummonSfxTimers, stopSummonSfxPlayback, performSummon, runAnimation, triggerHaptics, triggerHapticHeavy, toast, t, resultHatchPhase, resetResultHatchFlow]);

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
                resetResultHatchFlow();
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
  }, [walletAddress, loadOwnedMonsters, setSkrBalance, toast, t, resetResultHatchFlow]);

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
    async (monster: MonsterRow, photoUri: string) => {
      if (!photoUri?.trim()) {
        toast.show(t('summon.hatchFailed'), { title: t('common.error') });
        setHatchPhase('idle');
        setHatchFlow('idle');
        return;
      }
      const isAncient =
        IS_DEMO_MODE && canAncientHatch(monster.egg_rank)
          ? (stableHash(`${monster.id}:${photoUri}:demo`) % 5 === 0)
          : false;

      setHatchPhase('shaking');
      try {
        const monsterId = monster.id;
        if (!monsterId) throw new Error('monster.id is required');

        // 動画ありなら動画終了 or タップで進行。動画なしなら旧来の振動アニメ。
        const hasVideo = !!getHatchTransitionVideoSource(normalizeEggRank(monster.egg_rank ?? null));
        if (hasVideo) {
          // 動画再生中は LoopingVideoLayer の onFinish or タップで modalHatchVideoFinished が呼ばれるのを待つ
          await new Promise<void>((resolve) => {
            modalHatchVideoResolveRef.current = resolve;
          });
        } else {
          const shakeDur = Math.max(80, 160 * DEMO_MS);
          const shakeCycles = 6;
          const shakeSeq = withSequence(
            ...Array.from({ length: shakeCycles }, () =>
              withSequence(withTiming(-8, { duration: shakeDur }), withTiming(8, { duration: shakeDur }))
            ),
            withTiming(0, { duration: 80 })
          );
          modalShakeX.value = shakeSeq;
          await new Promise((r) => setTimeout(r, shakeCycles * shakeDur * 2 + 200));
        }

        setHatchPhase('flash');
        modalFlashOpacity.value = withTiming(1, { duration: 200 });
        await new Promise((r) => setTimeout(r, 400));
        modalFlashOpacity.value = withTiming(0, { duration: 300 });
        setHatchPhase('baby');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await new Promise((r) => setTimeout(r, 800));
        const profile = !IS_DEMO_MODE && walletAddress ? await getProfile(walletAddress) : null;
        const userStats = profile != null
          ? { battleCount: profile.battles_count ?? 0, judgeCount: 0 }
          : DEMO_USER_STATS;
        const ok = await imprintHatchToBaby(monsterId, photoUri, { isAncient, userStats });
        if (ok) {
          const list = await getMyMonsters(walletAddress ?? '');
          const updated = list.find((m) => m.id === monster.id) ?? list[0];
          setSelectedMonster(updated ?? null);
          loadOwnedMonsters();
          toast.show(
            isAncient ? t('summon.hatchSuccessAncient') : t('summon.hatchSuccess'),
            { title: t('summon.hatchTitle') }
          );
          await new Promise((r) => setTimeout(r, 1200));
        } else {
          toast.show(t('summon.hatchUpdateFailed'), { title: t('common.error') });
        }
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('summon.hatchFailed'), { title: t('common.error') });
      } finally {
        setHatchPhase('idle');
        setHatchFlow('idle');
        setHatchPhotoUri(null);
        setHatchDetectedAttribute(null);
        pendingHatchMonsterRef.current = null;
      }
    },
    [walletAddress, modalShakeX, modalFlashOpacity, loadOwnedMonsters, toast, t]
  );

  const handleHatchUsePhoto = useCallback(async () => {
    if (!hatchPhotoUri?.trim() || !pendingHatchMonsterRef.current) {
      if (!hatchPhotoUri?.trim()) toast.show(t('summon.hatchFailed'), { title: t('common.error') });
      return;
    }
    setHatchFlow('analyzing');
    const monster = pendingHatchMonsterRef.current;
    await new Promise((r) => setTimeout(r, HATCH_ANALYZE_MS));
    let attribute: MonsterAttribute;
    try {
      attribute = await determineAttributeFromPhotoAsync(hatchPhotoUri);
    } catch (e) {
      toast.show(t('summon.hatchFailed'), { title: t('common.error') });
      setHatchFlow('idle');
      return;
    }
    setHatchDetectedAttribute(attribute);
    setHatchFlow('element');
    await new Promise((r) => setTimeout(r, HATCH_ELEMENT_REVEAL_MS));
    setDetailModalVisible(true);
    setSelectedMonster(monster);
    setHatchFlow('hatching');
    await runImprintHatchAnimation(monster, hatchPhotoUri);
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
    if (quickHatchLongPressTriggeredRef.current) {
      quickHatchLongPressTriggeredRef.current = false;
      return;
    }
    if (!isResultEgg(resultMonster)) return;
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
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

  const startQuickResultHatch = useCallback((attribute: MonsterAttribute | 'THUNDER') => {
    if (!isResultEgg(resultMonster)) return;
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    quickHatchLongPressTriggeredRef.current = false;
    const mapped: MonsterAttribute = attribute === 'THUNDER' ? 'EARTH' : attribute;
    const photoUri = `${INTERNAL_ATTRIBUTE_PREFIX}${mapped}`;
    setResultHatchPhotoUri(photoUri);
    setResultHatchDetectedAttribute(mapped);
    setResultHatchPhase('hatching');
  }, [resultMonster, walletAddress, toast, t]);

  const handleQuickResultHatchLongPress = useCallback(() => {
    if (!IS_DEMO_MODE && !__DEV__) return;
    if (!isResultEgg(resultMonster)) return;
    if (!walletAddress?.trim()) {
      toast.show(t('summon.connectWalletFirst'), { title: t('common.error') });
      return;
    }
    quickHatchLongPressTriggeredRef.current = true;
    Alert.alert(
      t('summon.chooseElementTitle'),
      t('summon.chooseElementMessage'),
      [
        { text: t('summon.elementFire'), onPress: () => startQuickResultHatch('FIRE' as MonsterAttribute) },
        { text: t('summon.elementWater'), onPress: () => startQuickResultHatch('WATER' as MonsterAttribute) },
        { text: t('summon.elementThunder'), onPress: () => startQuickResultHatch('THUNDER') },
        { text: t('summon.elementDark'), onPress: () => startQuickResultHatch('DARK' as MonsterAttribute) },
        {
          text: t('common.cancel'),
          style: 'cancel',
          onPress: () => {
            quickHatchLongPressTriggeredRef.current = false;
          },
        },
      ]
    );
  }, [resultMonster, walletAddress, startQuickResultHatch, toast, t]);

  // 解析完了後（シーカー）→ 孵化演出 → imprintHatchToBaby
  useEffect(() => {
    if (resultHatchPhase !== 'analyzing' || !resultHatchPhotoUri?.trim() || !resultMonster) return;
    let cancelled = false;
    (async () => {
      await new Promise((r) => setTimeout(r, RESULT_HATCH_ANALYZE_MS));
      if (cancelled) return;
      try {
        const attribute = await determineAttributeFromPhotoAsync(resultHatchPhotoUri);
        if (cancelled) return;
        setResultHatchDetectedAttribute(attribute);
        setResultHatchPhase('hatching');
      } catch (e) {
        if (!cancelled) {
          setResultHatchPhase('idle');
          setResultHatchPhotoUri(null);
          setResultHatchDetectedAttribute(null);
          toast.show(t('summon.hatchFailed'), { title: t('common.error') });
        }
      }
    })();
    return () => { cancelled = true; };
  }, [resultHatchPhase, resultHatchPhotoUri, resultMonster, RESULT_HATCH_ANALYZE_MS, toast, t]);

  const onResultHatchFlashDone = useCallback(async () => {
    if (resultHatchCompletedRef.current) return;
    resultHatchCompletedRef.current = true;
    if (!resultMonster || !walletAddress?.trim()) return;
    if (!resultHatchPhotoUri?.trim()) {
      toast.show(t('summon.hatchFailed'), { title: t('common.error') });
      setResultHatchPhase('idle');
      setResultHatchPhotoUri(null);
      setResultHatchDetectedAttribute(null);
      return;
    }
    const isAncient =
      IS_DEMO_MODE && canAncientHatch(resultMonster.egg_rank)
        ? (stableHash(`${resultMonster.id}:${resultHatchPhotoUri}:demo`) % 5 === 0)
        : false;
    const profile = !IS_DEMO_MODE && walletAddress ? await getProfile(walletAddress) : null;
    const userStats = profile != null
      ? { battleCount: profile.battles_count ?? 0, judgeCount: 0 }
      : DEMO_USER_STATS;
    const ok = await imprintHatchToBaby(resultMonster.id, resultHatchPhotoUri, { isAncient, userStats });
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
    setResultHatchDetectedAttribute(null);
  }, [resultMonster, resultHatchPhotoUri, walletAddress, loadOwnedMonsters, toast, t]);

  const resultHatchVideoNotifiedRef = useRef(false);
  const onResultHatchVideoFinished = useCallback(() => {
    if (resultHatchVideoNotifiedRef.current) return;
    resultHatchVideoNotifiedRef.current = true;
    resultHatchFlashOpacity.value = withSequence(
      withTiming(1, { duration: 250 }),
      withTiming(0, { duration: 300 }, (finished) => {
        if (finished) runOnJS(onResultHatchFlashDone)();
      })
    );
  }, [resultHatchFlashOpacity, onResultHatchFlashDone]);

  const runResultHatchAnimation = useCallback(() => {
    if (!resultMonster || !resultHatchPhotoUri || !walletAddress?.trim()) return;
    resultHatchCompletedRef.current = false;
    resultHatchVideoNotifiedRef.current = false;

    if (resultHatchTransitionVideo) {
      // 動画ありの場合: 動画再生中は揺らし、動画終了で onResultHatchVideoFinished が走る。
      const shakeDur = 80;
      const shakeSeq = withSequence(
        ...Array.from({ length: 12 }, () =>
          withSequence(withTiming(-8, { duration: shakeDur }), withTiming(8, { duration: shakeDur }))
        ),
        withTiming(0, { duration: 100 })
      );
      resultHatchShakeX.value = shakeSeq;
      return;
    }

    // 動画なしの場合: 旧来の揺れ → タイマー → flash
    const shakeDur = 80;
    const shakeSeq = withSequence(
      ...Array.from({ length: 6 }, () =>
        withSequence(withTiming(-10, { duration: shakeDur }), withTiming(10, { duration: shakeDur }))
      ),
      withTiming(0, { duration: 100 })
    );
    resultHatchShakeX.value = shakeSeq;
    resultHatchFlashOpacity.value = withDelay(
      HATCH_BABY_DISPLAY_MS,
      withSequence(
        withTiming(1, { duration: 250 }),
        withTiming(0, { duration: 300 }, (finished) => {
          if (finished) runOnJS(onResultHatchFlashDone)();
        })
      )
    );
  }, [resultMonster, resultHatchPhotoUri, walletAddress, resultHatchShakeX, resultHatchFlashOpacity, onResultHatchFlashDone, resultHatchTransitionVideo, onResultHatchVideoFinished]);

  useEffect(() => {
    if (resultHatchPhase !== 'hatching') return;
    runResultHatchAnimation();
  }, [resultHatchPhase, runResultHatchAnimation]);

  const waitForActiveDuration = useCallback((durationMs: number) => {
    return new Promise<void>((resolve) => {
      let elapsed = 0;
      let lastTs = Date.now();
      const interval = setInterval(() => {
        const now = Date.now();
        const delta = now - lastTs;
        lastTs = now;
        if (AppState.currentState === 'active') {
          elapsed += delta;
        }
        if (elapsed >= durationMs) {
          clearInterval(interval);
          resolve();
        }
      }, 50);
    });
  }, []);

  const evolveMonster = useCallback(async (monster: MonsterRow) => {
    const parsed = parseEvolutionMonsterId(monster.monster_key ?? '');
    const canEvolve = parsed != null && parsed.stage !== 'ur';
    if (!monster || !canEvolve || !walletAddress?.trim()) return;

    const badges = monster.evolution_badges ?? { normal: 0, silver: 0, gold: 0 };
    const { eligible, reason } = checkBadgeEligible(badges, parsed!.stage, IS_DEMO_MODE);
    if (!eligible) {
      const needTotal = reason.startsWith('need_total:') ? parseInt(reason.split(':')[1], 10) : 0;
      const needSilver = reason.startsWith('need_silver:') ? parseInt(reason.split(':')[1], 10) : 0;
      const needGold = reason.startsWith('need_gold:') ? parseInt(reason.split(':')[1], 10) : 0;
      if (needGold > 0) {
        toast.show(t('badge.notEligibleGold', { count: String(needGold) }), { title: t('badge.progress') });
      } else if (needSilver > 0) {
        toast.show(t('badge.notEligibleSilver', { count: String(needSilver) }), { title: t('badge.progress') });
      } else {
        toast.show(t('badge.notEligibleTotal', { count: String(needTotal) }), { title: t('badge.progress') });
      }
      return;
    }
    const cost = getEvolutionCost(monster.monster_key ?? '');
    const skipValidation = IS_DEMO_MODE;
    if (!skipValidation && cost > 0 && skrBalance < cost) {
      toast.show(t('summon.insufficientSkr', { amount: String(cost), balance: String(skrBalance) }), { title: t('common.error') });
      return;
    }
    setEvolveLoading(true);
    const isFinalEvolution = parsed?.stage === 'sr';
    setEvolvedToAdult(isFinalEvolution);
    setEvoPhase('concentration');
    const hasVideo = getEvolutionVideoSourceForMonster(monster) != null;
    const waitForVideoEnd = () => new Promise<void>((resolve) => {
      evolutionVideoEndResolveRef.current = resolve;
    });
    try {
      if (hasVideo) {
        // 動画が終わったら次フェーズへ進める（動画自体は1回のみ再生）。
        await waitForVideoEnd();
        setEvoPhase('transformation');
        await waitForActiveDuration(420 * DEMO_MS);
        setEvoPhase('explosion');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        await waitForActiveDuration(320 * DEMO_MS);
        setEvoPhase('fanfare');
      } else {
        const phaseDurations = getEvolutionPhaseDurationsMs(monster);
        await waitForActiveDuration(phaseDurations.concentration * DEMO_MS);
        setEvoPhase('transformation');
        await waitForActiveDuration(phaseDurations.transformation * DEMO_MS);
        setEvoPhase('explosion');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        await waitForActiveDuration(phaseDurations.explosion * DEMO_MS);
        setEvoPhase('fanfare');
      }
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
      const evolveResult = await evolveWithPhoto(monster.id);
      if (evolveResult.success) {
        resetEvolutionBadges(monster.id).catch(() => {});
        await loadOwnedMonsters();
        const list = await getMyMonsters(walletAddress);
        const updated = list.find((m) => m.id === monster.id) ?? null;
        if (updated) setSelectedMonster(updated);
        const newName = updated?.name?.trim() || 'Elder Monster';
        toast.show(t('summon.evolutionComplete', { name: newName }), { title: t('summon.evolutionCompleteTitle') });
      } else {
        toast.show(evolveResult.message ?? t('summon.evolutionFailed'), { title: t('common.error') });
      }
      await waitForActiveDuration(isFinalEvolution ? 3000 * DEMO_MS : 2000 * DEMO_MS);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('summon.evolutionFailed'), { title: t('common.error') });
    } finally {
      setEvoPhase('idle');
      setEvolvedToAdult(false);
      setEvolutionDetectedAttribute(null);
      setEvolveLoading(false);
    }
  }, [walletAddress, skrBalance, setSkrBalance, loadOwnedMonsters, toast, t, waitForActiveDuration]);

  const handleEvolve = useCallback(async () => {
    if (!selectedMonster) return;
    const parsed = parseEvolutionMonsterId(selectedMonster.monster_key ?? '');
    const canEvolve = parsed != null && parsed.stage !== 'ur';
    if (!canEvolve || !walletAddress?.trim()) return;

    const badges = selectedMonster.evolution_badges ?? { normal: 0, silver: 0, gold: 0 };
    const { eligible } = checkBadgeEligible(badges, parsed!.stage, IS_DEMO_MODE);
    if (!eligible) {
      await evolveMonster(selectedMonster);
      return;
    }
    await evolveMonster(selectedMonster);
  }, [selectedMonster, walletAddress, evolveMonster]);

  const handleRevertToBaby = useCallback(async () => {
    if (!selectedMonster) return;
    const parsed = parseEvolutionMonsterId(selectedMonster.monster_key ?? '');
    if (parsed?.stage !== 'ur') return;
    try {
      if (!walletAddress) {
        toast.show(t('summon.evolutionRevertFailed'), { title: t('common.error') });
        return;
      }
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
    const float = fanfareFloat.value;
    const rotateZ = fanfareFlip.value;
    return {
      transform: [
        { rotateZ: `${rotateZ}deg` },
        { translateY: float },
        { scale: 0.97 + fanfareScale.value * 0.06 },
      ],
    };
  });
  const fanfareAuraStyle = useAnimatedStyle(() => ({
    opacity: fanfareAuraOpacity.value,
    transform: [{ scale: fanfareAuraScale.value }],
  }));
  const fanfareHaloSpinStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${fanfareHaloSpin.value}deg` }],
  }));

  const showLegendaryUI = GAME_SETTINGS.force_legendary_animation;
  const summonVideoConfig = getSummonVideoConfig(pendingEggRank, pendingRarity);
  const hasSummonVideo = summonVideoConfig !== null;
  const evolutionVideoSource = getEvolutionVideoSourceForMonster(selectedMonster);
  const evolutionFrameMode = getEvolutionFrameModeForMonster(selectedMonster);
  const resultHatchTransitionVideo = getHatchTransitionVideoSource(normalizeEggRank(resultMonster?.egg_rank));
  const modalHatchTransitionVideo = getHatchTransitionVideoSource(normalizeEggRank(selectedMonster?.egg_rank));
  const showModalHatchVideo =
    (hatchPhase === 'shaking' || hatchPhase === 'flash' || hatchPhase === 'baby') &&
    selectedMonster?.status === 'EGG' &&
    !!modalHatchTransitionVideo;
  const isResultHatchBusy = resultHatchPhase === 'analyzing' || resultHatchPhase === 'hatching';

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
        <SafeImage
          source={getMonsterImageSourceForList(item)}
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
                style={[styles.headerResetBtn, resetLoading && styles.resetHistoryBtnDisabled]}
                onPress={handleResetHistory}
                disabled={resetLoading}
              >
                <Text style={styles.headerResetBtnText}>{resetLoading ? '...' : t('summon.resetTitle')}</Text>
              </Pressable>
            </View>
          )}
        </View>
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
              <SafeImage source={MONSTER_ASSETS.mystery} style={styles.eggImage} resizeMode="contain" />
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
                <LoopingVideoLayer
                  key={`summon-${summonVideoSession}-${pendingEggRank ?? pendingRarity ?? 'fallback'}`}
                  source={summonVideoConfig.source}
                  style={[styles.summonVideo, { opacity: summonVideoConfig.opacity }]}
                  loop={false}
                  timeoutMs={SUMMON_UR_DURATION_MS}
                />
              </View>
            )}
            {/* SR演出: 魔法陣（卵の背面・z-index低） */}
            {pendingRarity === 'rare' && !hasSummonVideo && (
              <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Animated.Image
                  source={MONSTER_ASSETS.effects.magicCircle}
                  style={[styles.magicCircleImage, magicCircleStyle]}
                  resizeMode="contain"
                />
              </Animated.View>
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
                <SafeImage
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
            {/* 孵化演出: analyzing / hatching 中はフルスクリーンオーバーレイを1つだけ表示 */}
            {resultHatchPhase === 'analyzing' && (
              <View style={styles.resultHatchOverlay} pointerEvents="none">
                <View style={styles.resultHatchAnalyzingCard}>
                  <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 12 }} />
                  <Text style={styles.resultHatchAnalyzingTitle}>{t('summon.analyzingEssence')}</Text>
                  <Text style={styles.resultHatchAnalyzingSub}>{t('summon.detectingElement')}</Text>
                </View>
              </View>
            )}

            {resultHatchPhase === 'hatching' && (
              <>
                {resultHatchTransitionVideo && (
                  <Pressable
                    style={[StyleSheet.absoluteFill, styles.resultHatchVideoOverlay]}
                    onPress={onResultHatchVideoFinished}
                  >
                    <LoopingVideoLayer
                      key={`result-hatch-${resultMonster.id}-${resultHatchTransitionVideo}`}
                      source={resultHatchTransitionVideo}
                      style={styles.resultHatchVideo}
                      loop={false}
                      onFinish={onResultHatchVideoFinished}
                      timeoutMs={HATCH_UR_DURATION_MS}
                    />
                    <Text style={styles.tapToSkipHint}>{t('common.tapToSkip') || 'Tap to skip'}</Text>
                  </Pressable>
                )}
                <Animated.View style={[StyleSheet.absoluteFill, styles.resultHatchFlash, resultHatchFlashStyle]} pointerEvents="none" />
              </>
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
              <Animated.View
                style={[
                  styles.resultImageWrap,
                  resultMonster.rarity === 'common' && styles.resultImageWrapCommon,
                  resultMonster.rarity === 'rare' && styles.resultImageWrapRare,
                  resultMonster.rarity === 'legendary' && styles.resultImageWrapLegendary,
                  resultHatchPhase === 'hatching' && resultHatchShakeStyle,
                ]}
              >
                <View style={styles.resultImageInner}>
                  <SafeImage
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
                {isResultEgg(resultMonster) && resultHatchPhase === 'idle' && (
                  <NeonButton
                    style={styles.hatchWithPhotoBtn}
                    onPress={handleResultHatchWithPhoto}
                    onLongPress={IS_DEMO_MODE || __DEV__ ? handleQuickResultHatchLongPress : undefined}
                  >
                    <Text style={styles.againBtnText}>{t('summon.hatchWithPhotoCta')}</Text>
                  </NeonButton>
                )}
                <NeonButton
                  style={[styles.againBtn, (summonLoading || isResultHatchBusy) && styles.summonBtnDisabled]}
                  onPress={() => startSummon(true)}
                  disabled={summonLoading || isResultHatchBusy}
                >
                  <Text style={styles.againBtnText}>{summonLoading ? '...' : t('summon.summonAgain', { cost: String(EGG_PRICE_SKR) })}</Text>
                </NeonButton>
                <Pressable
                  style={styles.backToGateBtn}
                  onPress={() => {
                    setPhase('IDLE');
                    setResultMonster(null);
                    resetResultHatchFlow();
                  }}
                  disabled={summonLoading}
                >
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
        onRequestClose={() => {
          if (hatchPhase !== 'idle' || evoPhase !== 'idle') return;
          setDetailModalVisible(false);
          setHatchPhase('idle');
          setEvoPhase('idle');
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (hatchPhase !== 'idle' || evoPhase !== 'idle') return;
            setDetailModalVisible(false);
            setHatchPhase('idle');
            setEvoPhase('idle');
          }}
        >
          {selectedMonster && (
            <>
              {evoPhase === 'fanfare' && (
                <View
                  style={[StyleSheet.absoluteFill, styles.evoFullScreenPhase, evolvedToAdult && styles.fanfareMax]}
                  pointerEvents="auto"
                >
                  <View style={[styles.fanfareOverlay, evolvedToAdult && styles.fanfareOverlayMax]} />
                  <View style={styles.fanfarePattern} pointerEvents="none">
                    <View style={styles.fanfarePatternRing} />
                    <View style={styles.fanfarePatternRingOuter} />
                  </View>
                  <Animated.View style={[styles.fanfareContentWrap, fanfareAnimatedStyle]}>
                    <Animated.View style={[styles.fanfareAuraRing, fanfareAuraStyle]} />
                    <Animated.View style={[styles.fanfareAuraRingOuter, fanfareAuraStyle, fanfareHaloSpinStyle]} />
                    <SafeImage
                      key={`fanfare-${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                      source={getMonsterImageSourceForList(selectedMonster)}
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
                <Pressable
                  style={[StyleSheet.absoluteFill, styles.evoFullScreenPhase]}
                  onPress={() => {
                    evolutionVideoEndResolveRef.current?.();
                    evolutionVideoEndResolveRef.current = null;
                  }}
                >
                  {evolutionVideoSource != null ? (
                    <EvolutionEffectOverlay
                      key={`evo-video-${evolutionVideoSource}`}
                      phase={evoPhase as 'concentration' | 'transformation' | 'explosion'}
                      videoSource={evolutionVideoSource}
                      clarity="high"
                      frameMode={evolutionFrameMode}
                      onVideoEnd={() => {
                        evolutionVideoEndResolveRef.current?.();
                        evolutionVideoEndResolveRef.current = null;
                      }}
                    />
                  ) : (
                    <EvolutionEffectOverlayLuxury
                      key={`evo-luxury-n2r-${selectedMonster?.id ?? 'none'}`}
                      phase={evoPhase as 'concentration' | 'transformation' | 'explosion'}
                    />
                  )}
                </Pressable>
              )}
            </>
          )}
          {/* フルスクリーン孵化動画（modalBox の外） */}
          {selectedMonster && evoPhase === 'idle' && showModalHatchVideo && modalHatchTransitionVideo && (
            <Pressable
              style={[StyleSheet.absoluteFill, styles.modalHatchVideoFullscreen]}
              onPress={() => {
                modalHatchVideoResolveRef.current?.();
                modalHatchVideoResolveRef.current = null;
              }}
            >
              <LoopingVideoLayer
                key={`modal-hatch-${modalHatchTransitionVideo}`}
                source={modalHatchTransitionVideo}
                style={StyleSheet.absoluteFill}
                loop={false}
                timeoutMs={HATCH_UR_DURATION_MS}
                onFinish={() => {
                  modalHatchVideoResolveRef.current?.();
                  modalHatchVideoResolveRef.current = null;
                }}
              />
              <Text style={styles.tapToSkipHint}>{t('common.tapToSkip') || 'Tap to skip'}</Text>
            </Pressable>
          )}
          {/* 進化中・孵化動画中はカード本体を隠す */}
          {selectedMonster && evoPhase === 'idle' && !showModalHatchVideo && (
            <Pressable style={styles.modalBox} onPress={(e) => e.stopPropagation()}>
              <>
                {hatchPhase === 'flash' && (
                  <Animated.View style={[StyleSheet.absoluteFill, styles.hatchFlash, modalFlashAnimatedStyle]} pointerEvents="none" />
                )}
                {hatchPhase === 'idle' && (
                <>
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
                          <SafeImage
                            key={`${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                            source={getMonsterImageSourceForList(selectedMonster)}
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
                {selectedMonster.status !== 'EGG' && (() => {
                  const parsed = parseEvolutionMonsterId(selectedMonster.monster_key ?? '');
                  const canEvolve = parsed != null && parsed.stage !== 'ur';
                  if (canEvolve) {
                    const evolutionCost = getEvolutionCost(selectedMonster.monster_key ?? '');
                    const badges: EvolutionBadges = selectedMonster.evolution_badges ?? { normal: 0, silver: 0, gold: 0 };
                    const { eligible, reason } = checkBadgeEligible(badges, parsed!.stage, IS_DEMO_MODE);
                    const evolveDisabled = evolveLoading || !eligible;
                    const badgeHint = (() => {
                      if (eligible) return t('badge.eligible');
                      if (reason.startsWith('need_gold:')) return t('badge.notEligibleGold', { count: reason.split(':')[1] });
                      if (reason.startsWith('need_silver:')) return t('badge.notEligibleSilver', { count: reason.split(':')[1] });
                      if (reason.startsWith('need_total:')) return t('badge.notEligibleTotal', { count: reason.split(':')[1] });
                      return '';
                    })();
                    return (
                      <>
                        {/* バッジ進捗 */}
                        <View style={styles.badgeProgressRow}>
                          <Text style={styles.badgeProgressLabel}>{t('badge.progress')}</Text>
                          <View style={styles.badgeCountRow}>
                            <View style={styles.badgeChip}>
                              <Text style={styles.badgeChipIcon}>⬜</Text>
                              <Text style={styles.badgeChipCount}>{badges.normal}</Text>
                            </View>
                            <View style={styles.badgeChip}>
                              <Text style={styles.badgeChipIcon}>🥈</Text>
                              <Text style={styles.badgeChipCount}>{badges.silver}</Text>
                            </View>
                            <View style={styles.badgeChip}>
                              <Text style={styles.badgeChipIcon}>🥇</Text>
                              <Text style={styles.badgeChipCount}>{badges.gold}</Text>
                            </View>
                          </View>
                        </View>
                        <Text style={[styles.evolveInsufficientHint, eligible && styles.badgeEligibleHint]}>
                          {badgeHint}
                        </Text>
                        {evolutionCost > 0 && (
                          <Text style={styles.evolveCostText}>
                            {t('summon.evolutionRequiredSkr', { amount: String(evolutionCost) })}
                          </Text>
                        )}
                        <NeonButton
                          style={[styles.modalBtn, evolveDisabled && styles.summonBtnDisabled]}
                          onPress={handleEvolve}
                          disabled={evolveDisabled}
                        >
                          <Text style={styles.modalBtnText}>
                            {evolveLoading ? '...' : 'Evolve'}
                          </Text>
                        </NeonButton>
                      </>
                    );
                  }
                  if (parsed?.stage === 'ur') {
                    return (
                      <>
                        <Text style={styles.modalMaxed}>⭐ {t('badge.hallOfFame')} ⭐</Text>
                        <Text style={styles.hallOfFameDesc}>{t('badge.hallOfFameDesc')}</Text>
                        <NeonButton
                          style={[styles.modalBtn, evolveLoading && styles.summonBtnDisabled]}
                          onPress={() => setUrEvolutionVideoReplayVisible(true)}
                          disabled={evolveLoading}
                        >
                          <Text style={styles.modalBtnText}>{evolveLoading ? '...' : (t('badge.watchEvolutionVideo') ?? 'Watch Evolution Video')}</Text>
                        </NeonButton>
                      </>
                    );
                  }
                  return null;
                })()}
                <Pressable style={styles.modalClose} onPress={() => { setDetailModalVisible(false); setHatchPhase('idle'); setEvoPhase('idle'); setUrEvolutionVideoReplayVisible(false); }}>
                  <Text style={styles.backIdleText}>Close</Text>
                </Pressable>
                </>
                )}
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
                const ringSize = SCREEN_WIDTH * 0.88;
                const innerRingSize = SCREEN_WIDTH * 0.72;
                const imgSize = SCREEN_WIDTH * 0.65;
                return (
                  <View style={[styles.fullViewAura, { backgroundColor: aura.bgColor }]}>
                    <View
                      style={[
                        styles.fullViewRingOuter,
                        {
                          width: ringSize,
                          height: ringSize,
                          borderRadius: ringSize / 2,
                          borderColor: aura.outerColor,
                          transform: [{ rotate: `${aura.outerRotation}deg` }],
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.fullViewRingInner,
                        {
                          width: innerRingSize,
                          height: innerRingSize,
                          borderRadius: innerRingSize / 2,
                          borderColor: aura.innerColor,
                          transform: [{ rotate: `${aura.innerRotation}deg` }],
                        },
                      ]}
                    />
                    <View style={styles.fullViewCenter}>
                      <SafeImage
                        key={`full-${selectedMonster.id}-${selectedMonster.status}-${selectedMonster.image_url ?? ''}`}
                        source={getMonsterImageSourceForList(selectedMonster)}
                        style={[styles.fullViewImage, { width: imgSize, height: imgSize }]}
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

      {/* ---------- UR: 進化動画の再視聴 ---------- */}
      {selectedMonster && (() => {
        const parsed = parseEvolutionMonsterId(selectedMonster.monster_key ?? '');
        if (parsed?.stage !== 'ur') return null;
        const urVideoSource = getUrEvolutionVideoSource(parsed.attribute, parsed.speciesId);
        return (
          <Modal
            visible={urEvolutionVideoReplayVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setUrEvolutionVideoReplayVisible(false)}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setUrEvolutionVideoReplayVisible(false)}
            >
              <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} pointerEvents="box-none">
                <LoopingVideoLayer
                  key={`ur-replay-${selectedMonster.id}-${urVideoSource}`}
                  source={urVideoSource}
                  style={[StyleSheet.absoluteFill, { opacity: 1 }]}
                  loop={false}
                  onFinish={() => setUrEvolutionVideoReplayVisible(false)}
                />
                <View style={{ position: 'absolute', top: 48, left: 16, right: 16, alignItems: 'flex-end' }} pointerEvents="box-none">
                  <Pressable onPress={() => setUrEvolutionVideoReplayVisible(false)} hitSlop={12}>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{t('common.close')}</Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </Modal>
        );
      })()}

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
              <SafeImage source={{ uri: hatchPhotoUri }} style={styles.hatchConfirmPreview} resizeMode="cover" />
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
            <Text style={styles.hatchOverlayTitle}>{t('summon.detectedAttributeEnergy', { attribute: getAttributeLabel(t, hatchDetectedAttribute) })}</Text>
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
    backgroundColor: 'rgba(0,0,0,0.98)',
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
    zIndex: 10,
    backgroundColor: '#000',
  },
  modalHatchVideoFullscreen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    zIndex: 20,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  tapToSkipHint: {
    position: 'absolute',
    bottom: 60,
    alignSelf: 'center',
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  modalHatchVideo: {
    width: '100%',
    height: '100%',
    opacity: 1,
  },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 12 },
  modalImage: { width: 120, height: 120, borderRadius: 60, backgroundColor: COLORS.border },
  modalStat: { color: COLORS.textDim, fontSize: 13, marginBottom: 20 },
  evolveCostText: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginBottom: 4 },
  evolveInsufficientHint: { color: COLORS.secondary, fontSize: 12, marginBottom: 8, textAlign: 'center' as const },
  badgeEligibleHint: { color: '#00ff9d' },
  badgeProgressRow: { width: '100%', marginBottom: 8, alignItems: 'center' as const },
  badgeProgressLabel: { color: '#aaa', fontSize: 11, marginBottom: 4 },
  badgeCountRow: { flexDirection: 'row' as const, gap: 10 },
  badgeChip: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 3, backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeChipIcon: { fontSize: 14 },
  badgeChipCount: { color: '#fff', fontSize: 13, fontWeight: '700' as const },
  hallOfFameDesc: { color: '#ffd700', fontSize: 12, textAlign: 'center' as const, marginBottom: 8 },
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
    backgroundColor: 'rgba(0,0,0,0.85)',
  },
  fullViewRingOuter: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  fullViewRingInner: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  fullViewCenter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullViewImage: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(20,20,30,0.95)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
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
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    zIndex: 20,
  },
  fanfareMax: { backgroundColor: 'rgba(10,5,12,0.96)' },
  fanfareOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,5,12,0.92)', justifyContent: 'center', alignItems: 'center' },
  fanfareOverlayMax: { backgroundColor: 'transparent' },
  fanfarePattern: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fanfarePatternRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(0,243,255,0.12)',
  },
  fanfarePatternRingOuter: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,215,0,0.06)',
  },
  fanfareContentWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  fanfareAuraRing: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 2,
    borderColor: 'rgba(80,40,120,0.7)',
    backgroundColor: 'rgba(26,10,26,0.55)',
    shadowColor: '#00f3ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
  },
  fanfareAuraRingOuter: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    borderWidth: 1.5,
    borderColor: 'rgba(0,243,255,0.22)',
    backgroundColor: 'transparent',
  },
  fanfareMonsterImage: {
    width: '85%',
    maxWidth: 320,
    aspectRatio: 1,
    borderRadius: 28,
    backgroundColor: 'rgba(18,8,22,0.95)',
    borderWidth: 2,
    borderColor: 'rgba(100,60,140,0.85)',
    marginBottom: 16,
    shadowColor: '#00f3ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  fanfareMonsterName: {
    color: '#e8e6e9',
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
  fanfareBackBtnText: { color: '#0a050c', fontWeight: '800', fontSize: 14, textAlign: 'center' },
  fanfareTaglineShort: {
    marginTop: 14,
    color: 'rgba(0,243,255,0.95)',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  fanfareTaglineLong: {
    marginTop: 6,
    color: 'rgba(160,150,170,0.9)',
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
