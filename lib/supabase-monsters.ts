/**
 * Supabase: モンスター（相棒・卵）の取得・ガチャ
 * シーカーシステム: 孵化・進化は evolutionLogic の確定ロジックを使用（ランダム排出なし）
 */
import { supabase } from './supabase';
import { EVOLUTION_STAGES, type EvolutionStageKey, type MonsterStyle } from '@/constants/evolution';
import { MONSTER_DB, selectMonster, parseMonsterId } from '@/src/constants/monsterData';
import { MONSTER_REGISTRY } from '@/src/config/monsterRegistry';
import { IS_DEMO_MODE } from '@/src/config/gameConfig';
import {
  determineInitialMonsterAsync,
  attemptEvolution,
  determineAttributeFromPhoto,
  determineAttributeFromPhotoAsync,
  toRegistryMonsterId,
  fromRegistryMonsterId,
  parseEvolutionMonsterId,
  type MonsterAttribute,
  type UserPlayStats,
} from '@/src/utils/evolutionLogic';
export type MonsterStatus = 'EGG' | 'HATCHED' | 'BABY' | 'ADULT';
export type MonsterType = 'FIRE' | 'WATER' | 'EARTH' | 'FOREST' | 'EGG' | 'SHADOW' | 'LIGHT' | 'THUNDER' | 'DARK';

export type { MonsterStyle };

export type MonsterRow = {
  id: string;
  created_at: string;
  owner_wallet: string;
  status: MonsterStatus;
  type: MonsterType;
  image_url: string;
  name: string | null;
  level: number | null;
  current_exp: number | null;
  next_level_exp: number | null;
  mood: string | null;
  /** 見た目の方向性（COOL / CUTE / MYSTICAL）。将来の画像生成用。 */
  style?: MonsterStyle | string | null;
  /** True when hatched by long-term user (registration_days >= USER_REGISTRATION_DAYS). */
  is_ancient?: boolean | null;
  /** モンスターキー（例: ur_fire_01）。ランク×属性×ID の組み合わせを保存 */
  monster_key?: string | null;
  /** 卵のランク（ur/sr/r/n）。ガチャ時に決定、ハッチまで保持 */
  egg_rank?: string | null;
  /** バトル参加で獲得した進化バッジ数。進化完了・リセット時にゼロリセット */
  evolution_badges?: EvolutionBadges | null;
};

/** 進化バッジ。バトルランク別に蓄積する。 */
export type EvolutionBadges = {
  normal: number;
  silver: number;
  gold: number;
};

const EGG_IMAGE_URL = 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494';

/** Registry の element (小文字) を MonsterType に変換 */
function elementToMonsterType(element: string): MonsterType {
  const lower = element.toLowerCase();
  const map: Record<string, MonsterType> = {
    fire: 'FIRE',
    water: 'WATER',
    earth: 'EARTH',
    thunder: 'THUNDER',
    dark: 'DARK',
    light: 'LIGHT',
    forest: 'FOREST',
    shadow: 'DARK',
  };
  return map[lower] ?? 'FIRE';
}

/**
 * 指定ウォレットが所有するモンスター一覧を取得（最新順）
 */
export async function getMyMonsters(walletAddr: string): Promise<MonsterRow[]> {
  const addr = walletAddr?.trim();
  if (!addr) return [];

  const { data, error } = await supabase
    .from('monsters')
    .select('*')
    .eq('owner_wallet', addr)
    .order('created_at', { ascending: false });

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('getMyMonsters error:', error);
    return [];
  }
  return (data ?? []) as MonsterRow[];
}

/**
 * ガチャ実行：卵を1つ購入して monsters に INSERT
 * シーカーシステム: ランク抽選は行わず、卵は常に中立状態で作成。
 * 孵化時に写真から確定で N 段階のモンスターが決まる。
 */
export async function hatchEgg(
  walletAddr: string,
  _options?: { forceLegendary?: boolean }
): Promise<{ id: string } | null> {
  const addr = walletAddr?.trim();
  if (!addr) return null;

  const { data, error } = await supabase
    .from('monsters')
    .insert({
      owner_wallet: addr,
      status: 'EGG',
      type: 'EGG',
      image_url: EGG_IMAGE_URL,
      style: 'COOL',
      egg_rank: 'n', // シーカー: 孵化時に写真で確定するため固定
    })
    .select('id')
    .single();

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('hatchEgg error:', error);
    return null;
  }
  return data as { id: string };
}

export { EGG_IMAGE_URL };

/** デモモード用：初期所持モンスターを一括投入（3〜4体、Legendary 含む） */
const DEMO_MONSTERS: Array<{ type: MonsterType; status: MonsterStatus; style: string; image_url?: string }> = [
  { type: 'LIGHT', status: 'EGG', style: 'MYSTICAL' },
  { type: 'FIRE', status: 'EGG', style: 'COOL' },
  { type: 'WATER', status: 'EGG', style: 'CUTE' },
  { type: 'FOREST', status: 'EGG', style: 'COOL' },
];

/**
 * デモモード用：所持が0体のときに3〜4体のモンスターを投入する。
 * 1体は LIGHT/MYSTICAL（Legendary）、他は FIRE/WATER/FOREST など。
 * 呼び出し側で IS_DEMO_MODE と list.length === 0 を確認してから呼ぶこと。
 */
export async function seedDemoMonsters(walletAddr: string): Promise<number> {
  const addr = walletAddr?.trim();
  if (!addr) return 0;

  let count = 0;
  for (const demo of DEMO_MONSTERS) {
    const { error } = await supabase
      .from('monsters')
      .insert({
        owner_wallet: addr,
        status: demo.status,
        type: demo.type,
        image_url: demo.image_url ?? EGG_IMAGE_URL,
        style: demo.style,
      });
    if (!error) count += 1;
  }
  return count;
}

/**
 * デバッグ用：指定ウォレットが所有する全モンスターを削除する。
 * 初回無料ガチャの再テスト用。
 */
export async function debugResetAccount(walletAddr: string): Promise<boolean> {
  const addr = walletAddr?.trim();
  if (!addr) return false;

  const { error } = await supabase
    .from('monsters')
    .delete()
    .eq('owner_wallet', addr);

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('debugResetAccount error:', error);
    return false;
  }
  return true;
}

const NEXT_STAGE: Record<string, EvolutionStageKey> = {
  EGG: 'BABY',
  BABY: 'ADULT',
  HATCHED: 'ADULT',
};

const RANDOM_STYLES: MonsterStyle[] = ['COOL', 'CUTE'];

/**
 * デバッグ用：指定モンスターを強制的に次の進化段階へ更新する。
 * EGG -> BABY -> ADULT。ADULT の場合は何もせず false を返す。
 * targetStyle を指定するとそのスタイルで保存。未指定なら 'COOL' または 'CUTE' をランダムに設定。
 * 
 * 新しいロジック:
 *   - monster_key が存在する場合、それから adult 画像を取得
 *   - 存在しない場合はデフォルトの進化画像を使用
 */
export async function debugForceEvolve(
  monsterId: string,
  currentStatus: string,
  currentName: string | null,
  targetStyle?: MonsterStyle
): Promise<boolean> {
  const nextKey = NEXT_STAGE[currentStatus];
  // ADULT までは進化させる（ADULT の場合のみ何もしない）
  if (!nextKey) return false;
  const nextStage = EVOLUTION_STAGES[nextKey];
  if (!nextStage) return false;

  // 既存のモンスターデータを取得（monster_key を確認するため）
  const { data: existingMonster } = await supabase
    .from('monsters')
    .select('monster_key')
    .eq('id', monsterId)
    .single();

  let imageUrl: string = nextStage.imageUrl;
  let displayName = currentName || `${nextStage.namePrefix ?? ''}Monster`;

  // monster_key が存在する場合、それから画像URLと名前を取得
  if (existingMonster?.monster_key) {
    const monsterKey = existingMonster.monster_key as string;
    const parsed = parseMonsterId(monsterKey);
    
    if (parsed && nextKey === 'ADULT') {
      // ADULT ステージへの進化
      // 画像URLは monster_key から生成（実際の解決はクライアント側）
      imageUrl = getMonsterImageUrlFromKey(monsterKey, 'adult');

      // モンスターデータベースから名前を取得
      const rank = parsed.rank;
      const element = parsed.element;
      if (rank && element) {
        const monsterDef = selectMonster(rank, element);
        if (monsterDef) {
          displayName = monsterDef.name;
        }
      }
    }
  }

  const style: MonsterStyle =
    targetStyle ?? RANDOM_STYLES[Math.floor(Math.random() * RANDOM_STYLES.length)];

  const { error } = await supabase
    .from('monsters')
    .update({
      status: nextStage.status,
      image_url: imageUrl,
      level: nextStage.defaultLevel,
      name: displayName,
      style,
    })
    .eq('id', monsterId);

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('debugForceEvolve error:', error);
    return false;
  }
  return true;
}

/**
 * デバッグ用：成体(ADULT) を幼体(BABY) に巻き戻す。
 * type は維持したまま、BABY ステージの画像・レベル・名前にリセットする。
 * 
 * 新しいロジック:
 *   - monster_key が存在する場合、それから baby 画像と名前を取得
 */
export async function debugRevertToBaby(monsterId: string): Promise<boolean> {
  const nextStage = EVOLUTION_STAGES.BABY;

  // 既存のモンスターデータを取得（monster_key を確認するため）
  const { data: existingMonster } = await supabase
    .from('monsters')
    .select('monster_key, type')
    .eq('id', monsterId)
    .eq('status', 'ADULT')
    .single();

  let imageUrl: string = nextStage.imageUrl;
  let displayName = nextStage.namePrefix ? `${nextStage.namePrefix}Monster` : 'Baby Monster';

  // monster_key が存在する場合、それから画像URLと名前を取得
  if (existingMonster?.monster_key) {
    const monsterKey = existingMonster.monster_key as string;
    const parsed = parseMonsterId(monsterKey);
    
    if (parsed) {
      // BABY ステージの画像URLを取得
      imageUrl = getMonsterImageUrlFromKey(monsterKey, 'baby');

      // モンスターデータベースから名前を取得
      const rank = parsed.rank;
      const element = parsed.element;
      if (rank && element) {
        const monsterDef = selectMonster(rank, element);
        if (monsterDef) {
          displayName = monsterDef.name; // モンスター名をそのまま使用（BABY プレフィックスは付けない）
        }
      }
    }
  }

  const { error } = await supabase
    .from('monsters')
    .update({
      status: nextStage.status,
      image_url: imageUrl,
      level: nextStage.defaultLevel,
      name: displayName,
    })
    .eq('id', monsterId)
    .eq('status', 'ADULT');

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('debugRevertToBaby error:', error);
    return false;
  }
  return true;
}

/**
 * モンスターキーから画像URLを取得する（baby/adult）
 * 注意: 画像の実際の解決はクライアント側（monsterAssets.ts）で行う。
 */
function getMonsterImageUrlFromKey(monsterKey: string, stage: 'baby' | 'adult'): string {
  return `local://monster/${monsterKey}_${stage}`;
}

/**
 * シーカーシステム: 写真＋プレイスタイルから初期モンスターを決定し、卵を BABY に更新する。
 * userStats 未指定時は battleCount: 0, judgeCount: 0 で種族 01。
 */
export async function imprintHatchToBaby(
  monsterId: string,
  photoUri: string,
  options?: { style?: MonsterStyle; isAncient?: boolean; userStats?: UserPlayStats }
): Promise<boolean> {
  const uri = (photoUri ?? '').trim();
  if (!uri) return false;

  const { data: existingMonster, error: fetchError } = await supabase
    .from('monsters')
    .select('id')
    .eq('id', monsterId)
    .eq('status', 'EGG')
    .single();

  if (fetchError || !existingMonster) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('imprintHatchToBaby: failed to fetch monster', fetchError);
    }
    return false;
  }

  const userStats: UserPlayStats = options?.userStats ?? { battleCount: 0, judgeCount: 0 };
  const initialEvolutionId = await determineInitialMonsterAsync(uri, userStats, IS_DEMO_MODE);
  const initialMonsterId = toRegistryMonsterId(initialEvolutionId);
  const entry = MONSTER_REGISTRY.find((m) => m.id === initialMonsterId);
  const parsedInitial = parseEvolutionMonsterId(
    initialMonsterId.includes('_') && /^(n|r|sr|ur)_/i.test(initialMonsterId) ? fromRegistryMonsterId(initialMonsterId) : initialEvolutionId
  );
  // monster_key と type の整合性のため、保存する ID からパースした属性を優先
  const element = (parsedInitial?.attribute ?? entry?.element ?? 'fire').toLowerCase();
  const name = entry?.name ?? 'Partner';
  const nextStage = EVOLUTION_STAGES.BABY;
  const style: MonsterStyle = options?.style ?? 'COOL';
  const type = elementToMonsterType(element);
  const imageUrl = getMonsterImageUrlFromKey(initialMonsterId, 'baby');

  const updatePayload: Record<string, unknown> = {
    status: nextStage.status,
    type,
    image_url: imageUrl,
    level: nextStage.defaultLevel,
    name,
    monster_key: initialMonsterId,
    style,
  };
  if (options?.isAncient === true) {
    updatePayload.is_ancient = true;
  }

  const { error } = await supabase
    .from('monsters')
    .update(updatePayload)
    .eq('id', monsterId)
    .eq('status', 'EGG');

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('imprintHatchToBaby error:', error);
    return false;
  }
  return true;
}

/**
 * 写真から判定した属性を返す（UI表示用・同期）。内部URI専用。実写真は getDetectedAttributeFromPhotoAsync を使う。
 */
export function getDetectedAttributeFromPhoto(photoUri: string): MonsterAttribute {
  return determineAttributeFromPhoto(photoUri);
}

/**
 * 写真から判定した属性を返す（非同期・色解析）。UI表示で実写真を解析するときに使う。
 */
export async function getDetectedAttributeFromPhotoAsync(photoUri: string): Promise<MonsterAttribute> {
  return determineAttributeFromPhotoAsync(photoUri);
}

export type EvolveWithPhotoResult = { success: boolean; message?: string };

/**
 * シーカーシステム: 写真起爆で進化を試行。属性一致時のみ成功。
 * 次段階が ur のときだけ status=ADULT、それ以外（r/sr）は BABY のままにして連続進化可能にする。
 */
export async function evolveWithPhoto(monsterId: string, photoUri?: string): Promise<EvolveWithPhotoResult> {
  const uri = (photoUri ?? '').trim() || 'internal://badge-evolution';

  const { data: existingMonster, error: fetchError } = await supabase
    .from('monsters')
    .select('monster_key, status')
    .eq('id', monsterId)
    .single();

  if (fetchError || !existingMonster) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('evolveWithPhoto: failed to fetch monster', fetchError);
    return { success: false, message: 'Monster not found.' };
  }

  const status = (existingMonster.status ?? '').toString();
  const currentKey = (existingMonster.monster_key ?? '').trim() || monsterId;
  const parsed = parseEvolutionMonsterId(
    currentKey.includes('_') && /^(n|r|sr|ur)_/i.test(currentKey) ? fromRegistryMonsterId(currentKey) : currentKey
  );
  const canEvolve =
    status === 'BABY' ||
    status === 'HATCHED' ||
    (status === 'ADULT' && parsed && (parsed.stage === 'r' || parsed.stage === 'sr'));
  if (!canEvolve || !parsed) return { success: false, message: 'Invalid status.' };

  const currentEvolutionId = currentKey.includes('_') && /^(n|r|sr|ur)_/i.test(currentKey)
    ? fromRegistryMonsterId(currentKey)
    : currentKey;
  const result = attemptEvolution(currentEvolutionId, uri);
  if (!result.success) {
    return { success: false, message: result.message };
  }
  const nextMonsterId = toRegistryMonsterId(result.nextMonsterId!);
  const nextParsed = parseEvolutionMonsterId(result.nextMonsterId!);
  const isFinalEvolution = nextParsed?.stage === 'ur';
  const nextStage = isFinalEvolution ? EVOLUTION_STAGES.ADULT : EVOLUTION_STAGES.BABY;

  const entry = MONSTER_REGISTRY.find((m) => m.id === nextMonsterId);
  // monster_key と type の整合性のため、保存する nextMonsterId からパースした属性を優先
  const element = (nextParsed?.attribute ?? entry?.element ?? 'fire').toLowerCase();
  const name = entry?.name ?? 'Elder Monster';
  const imageUrl: string = getMonsterImageUrlFromKey(nextMonsterId, 'adult');
  const type = elementToMonsterType(element);

  const updatePayload: Record<string, unknown> = {
    status: nextStage.status,
    type,
    image_url: imageUrl,
    level: nextStage.defaultLevel,
    name,
    monster_key: nextMonsterId,
    style: 'COOL',
  };

  const { error } = await supabase
    .from('monsters')
    .update(updatePayload)
    .eq('id', monsterId)
    .in('status', ['BABY', 'HATCHED', 'ADULT']);

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('evolveWithPhoto error:', error);
    return { success: false, message: error.message };
  }
  return { success: true };
}

// =============================================================================
// バッジシステム: バトル参加でバッジを蓄積し、進化条件を解放する
// =============================================================================

/** バッジ種別 */
export type BadgeType = 'normal' | 'silver' | 'gold';

/**
 * 指定モンスターにバッジを1枚追加する。
 * @param monsterId 対象モンスターの DB ID
 * @param badgeType 'normal'(STREET) | 'silver'(GALLERY) | 'gold'(MUSEUM)
 */
export async function addEvolutionBadge(monsterId: string, badgeType: BadgeType): Promise<boolean> {
  if (!monsterId?.trim()) return false;

  const { data: monster, error: fetchError } = await supabase
    .from('monsters')
    .select('evolution_badges')
    .eq('id', monsterId)
    .single();

  if (fetchError || !monster) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('addEvolutionBadge fetch error:', fetchError);
    return false;
  }

  const current: EvolutionBadges = (monster.evolution_badges as EvolutionBadges | null) ?? { normal: 0, silver: 0, gold: 0 };
  const updated: EvolutionBadges = {
    normal: current.normal ?? 0,
    silver: current.silver ?? 0,
    gold: current.gold ?? 0,
    [badgeType]: (current[badgeType] ?? 0) + 1,
  };

  const { error: updateError } = await supabase
    .from('monsters')
    .update({ evolution_badges: updated })
    .eq('id', monsterId);

  if (updateError) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('addEvolutionBadge update error:', updateError);
    return false;
  }
  return true;
}

/**
 * 指定モンスターのバッジをすべてリセットする。
 * 進化完了時・モンスターリセット時に呼ぶ。
 */
export async function resetEvolutionBadges(monsterId: string): Promise<boolean> {
  if (!monsterId?.trim()) return false;

  const { error } = await supabase
    .from('monsters')
    .update({ evolution_badges: { normal: 0, silver: 0, gold: 0 } })
    .eq('id', monsterId);

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('resetEvolutionBadges error:', error);
    return false;
  }
  return true;
}

/**
 * バトルモード文字列からバッジ種別を決定する。
 * STREET → normal, GALLERY → silver, MUSEUM/PREMIUM/WORLD → gold
 */
export function modeToBadgeType(mode: string): BadgeType {
  const upper = (mode ?? '').toUpperCase();
  if (upper === 'GALLERY') return 'silver';
  if (upper === 'MUSEUM' || upper === 'PREMIUM' || upper === 'WORLD') return 'gold';
  return 'normal';
}
