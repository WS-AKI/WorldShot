/**
 * Supabase: モンスター（相棒・卵）の取得・ガチャ
 */
import { supabase } from './supabase';
import { EVOLUTION_STAGES, type EvolutionStageKey, type MonsterStyle } from '@/constants/evolution';
import { MONSTER_DB, selectMonster, type MonsterRank, type MonsterElement, parseMonsterId } from '@/src/constants/monsterData';
import { IS_DEMO_MODE } from '@/src/config/gameConfig';
import { MONSTER_ASSETS } from '@/assets/monsterAssets';

export type MonsterStatus = 'EGG' | 'HATCHED' | 'BABY' | 'ADULT';
export type MonsterType = 'FIRE' | 'WATER' | 'FOREST' | 'EGG' | 'SHADOW' | 'LIGHT' | 'THUNDER' | 'DARK';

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
};

const EGG_IMAGE_URL = 'https://images.unsplash.com/photo-1484069555208-8f8bd8a83494';
const DEMO_RANK_SEQUENCE: MonsterRank[] = ['n', 'r', 'sr', 'ur'];
let demoRankSequenceIndex = 0;
let demoSrElementIndex = 0;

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
 * ランク抽選ロジック（ガチャ時に実行）
 * デモモード: 体験重視の高レア寄せ確率
 * 本番モード: 低確率テーブル（仮）
 */
function selectEggRank(forceLegendary: boolean): MonsterRank {
  if (forceLegendary) return 'ur';

  if (IS_DEMO_MODE) {
    // Demo deterministic order: N -> R -> SR -> UR
    const rank = DEMO_RANK_SEQUENCE[demoRankSequenceIndex % DEMO_RANK_SEQUENCE.length];
    demoRankSequenceIndex += 1;
    return rank;
  }

  const r = Math.random();
  // 本番想定（仮）: ur: 1%, sr: 9%, r: 30%, n: 60%
  if (r < 0.01) return 'ur';
  if (r < 0.10) return 'sr';
  if (r < 0.40) return 'r';
  return 'n';
}

/**
 * ガチャ実行：卵を1つ購入して monsters に INSERT
 * ※ 初回無料（所持数0のときコストを引かない）は呼び出し側で判定すること。
 * 
 * 新しいロジック:
 *   1. ランク（ur/sr/r/n）を抽選
 *   2. 卵として monsters に INSERT（egg_rank を保存）
 *   3. ハッチ時に写真の色から属性を決定し、ランク×属性でモンスターを抽選
 */
export async function hatchEgg(
  walletAddr: string,
  options?: { forceLegendary?: boolean }
): Promise<{ id: string } | null> {
  const addr = walletAddr?.trim();
  if (!addr) return null;

  const forceLegendary = options?.forceLegendary ?? false;
  const rank = selectEggRank(forceLegendary);

  // 卵画像をランクに応じて選択
  const eggImageUrl = EGG_IMAGE_URL; // フォールバック用
  const eggImage = (MONSTER_ASSETS.eggs as Record<string, any>)[rank] || MONSTER_ASSETS.mystery;

  const { data, error } = await supabase
    .from('monsters')
    .insert({
      owner_wallet: addr,
      status: 'EGG',
      type: 'EGG', // ハッチまで EGG のまま
      image_url: EGG_IMAGE_URL, // 一時的にデフォルト（後で画像URL解決に変更可能）
      style: rank === 'ur' ? 'MYSTICAL' : 'COOL',
      egg_rank: rank, // ランクを保存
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

  let imageUrl = nextStage.imageUrl;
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

  let imageUrl = nextStage.imageUrl;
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
 * HatchElement (大文字) を MonsterElement (小文字) に変換
 */
function hatchElementToMonsterElement(element: string): MonsterElement | null {
  const lower = element.toLowerCase();
  const mapping: Record<string, MonsterElement> = {
    fire: 'fire',
    water: 'water',
    forest: 'forest',
    light: 'light',
    shadow: 'dark',
    thunder: 'thunder',
    dark: 'dark',
  };
  return mapping[lower] || null;
}

/**
 * モンスターキーから画像URLを取得する（baby/adult）
 * 注意: 画像の実際の解決はクライアント側（monsterAssets.ts）で行う。
 * ここでは Supabase に保存するための識別子を返す。
 */
function getMonsterImageUrlFromKey(monsterKey: string, stage: 'baby' | 'adult'): string {
  // クライアント側で monster_key から画像を解決するための識別子
  // 将来的にリモート画像URLを使う場合はここで URL 文字列を返す
  return `local://monster/${monsterKey}_${stage}`;
}

/**
 * Imprinting Hatch: update an EGG to BABY with the given element (from photo color analysis).
 * 
 * 新しいロジック:
 *   1. 卵のランク（egg_rank）を取得
 *   2. 写真から決定した属性（element）を取得
 *   3. MONSTER_DB[rank][element] から weight に基づいてモンスターを抽選
 *   4. 選ばれたモンスターの monster_key と name を保存
 *   5. BABY ステージの画像を設定
 */
export async function imprintHatchToBaby(
  monsterId: string,
  element: MonsterType,
  options?: { style?: MonsterStyle; isAncient?: boolean }
): Promise<boolean> {
  if (element === 'EGG') return false;

  // 既存のモンスターデータを取得（egg_rank を確認するため）
  const { data: existingMonster, error: fetchError } = await supabase
    .from('monsters')
    .select('egg_rank')
    .eq('id', monsterId)
    .eq('status', 'EGG')
    .single();

  if (fetchError || !existingMonster) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('imprintHatchToBaby: failed to fetch monster', fetchError);
    }
    return false;
  }

  // Normalize rank defensively to avoid unintended rank upgrade/fallback visuals.
  const rawRank = String(existingMonster.egg_rank ?? '').toLowerCase().trim();
  const rank: MonsterRank =
    rawRank === 'ur' || rawRank === 'sr' || rawRank === 'r' || rawRank === 'n'
      ? (rawRank as MonsterRank)
      : 'n';
  const monsterElement = hatchElementToMonsterElement(element);

  if (!monsterElement) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('imprintHatchToBaby: invalid element', element);
    }
    return false;
  }

  // Demo override for scripted showcase:
  // - UR hatches as fire only
  // - SR alternates fire/dark
  const effectiveElement: MonsterElement =
    IS_DEMO_MODE && rank === 'ur'
      ? 'fire'
      : IS_DEMO_MODE && rank === 'sr'
        ? (demoSrElementIndex++ % 2 === 0 ? 'water' : 'dark')
        : monsterElement;

  // ランク×属性からモンスターを抽選
  let selectedMonster = selectMonster(rank, effectiveElement);
  if (IS_DEMO_MODE && effectiveElement === 'fire') {
    const fixedUrFire01 = (MONSTER_DB.ur.fire ?? []).find((m) => m.id === 'ur_fire_01') ?? null;
    if (fixedUrFire01) selectedMonster = fixedUrFire01;
  }
  // フォールバック規則:
  // UR で該当属性が未定義の場合、ur.fire へ寄せて Primal Rex 系を優先する。
  if (!selectedMonster && rank === 'ur' && effectiveElement !== 'fire') {
    selectedMonster = selectMonster('ur', 'fire');
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(
        `imprintHatchToBaby: fallback rank=ur, element=${effectiveElement} -> element=fire`
      );
    }
  }

  if (!selectedMonster) {
    // 該当するモンスターがない場合のフォールバック
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(`imprintHatchToBaby: no monster found for rank=${rank}, element=${effectiveElement}`);
    }
    // デフォルトのモンスター情報で進める
    const nextStage = EVOLUTION_STAGES.BABY;
    const style: MonsterStyle = options?.style ?? RANDOM_STYLES[Math.floor(Math.random() * RANDOM_STYLES.length)];
    const updatePayload: Record<string, unknown> = {
      status: nextStage.status,
      type: element,
      image_url: nextStage.imageUrl,
      level: nextStage.defaultLevel,
      name: nextStage.namePrefix ? `${nextStage.namePrefix}Monster` : 'Baby Monster',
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

  // 抽選されたモンスターの情報で更新
  const nextStage = EVOLUTION_STAGES.BABY;
  const style: MonsterStyle = options?.style ?? RANDOM_STYLES[Math.floor(Math.random() * RANDOM_STYLES.length)];

  // モンスター画像URLを取得（baby ステージ）
  // 実際の画像解決はクライアント側で monster_key から行う
  const monsterImageUrl = getMonsterImageUrlFromKey(selectedMonster.id, 'baby');
  const parsedSelected = parseMonsterId(selectedMonster.id);
  const selectedType: MonsterType =
    parsedSelected?.element === 'fire'
      ? 'FIRE'
      : parsedSelected?.element === 'water'
        ? 'WATER'
        : parsedSelected?.element === 'thunder'
          ? 'THUNDER'
          : parsedSelected?.element === 'dark' || parsedSelected?.element === 'shadow'
            ? 'DARK'
            : parsedSelected?.element === 'forest'
              ? 'FOREST'
              : parsedSelected?.element === 'light'
                ? 'LIGHT'
                : element;

  const updatePayload: Record<string, unknown> = {
    status: nextStage.status,
    // Keep DB type aligned with selected monster key/asset.
    type: selectedType,
    image_url: monsterImageUrl,
    level: nextStage.defaultLevel,
    name: selectedMonster.name, // モンスターデータベースの名前を使用
    monster_key: selectedMonster.id, // モンスターキーを保存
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
