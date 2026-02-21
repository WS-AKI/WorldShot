/**
 * モンスターデータベース（拡張性対応版）
 * 
 * 構造:
 *   MONSTER_DB[Rank][Element] = MonsterDef[]
 * 
 * 使用例:
 *   - ガチャで Rank (ur/sr/r/n) を決定
 *   - 写真解析で Element (fire/water/thunder/dark) を決定
 *   - MONSTER_DB[rank][element] の配列から weight に基づいて抽選
 */

export interface MonsterDef {
  id: string;      // ユニークID (例: ur_fire_01)
  name: string;    // 表示名
  weight: number;  // 排出重み（デフォルト100）
}

export type MonsterRank = 'ur' | 'sr' | 'r' | 'n';
export type MonsterElement = 'fire' | 'water' | 'thunder' | 'dark' | 'light' | 'forest' | 'shadow';

export const MONSTER_DB: Record<
  MonsterRank,
  Partial<Record<MonsterElement, MonsterDef[]>>
> = {
  ur: {
    fire: [
      { id: 'ur_fire_01', name: 'Primal Rex', weight: 100 },
      { id: 'ur_fire_02', name: 'Inferno Dragon', weight: 50 }, // よりレア
    ],
    water: [
      { id: 'ur_water_01', name: 'Deep Kraken', weight: 100 },
    ],
  },
  sr: {
    thunder: [
      { id: 'sr_thunder_01', name: 'Thunder Griffin', weight: 100 },
      { id: 'sr_thunder_02', name: 'Volt Chimaera', weight: 70 },
    ],
    dark: [
      { id: 'sr_dark_01', name: 'Anubis Lord', weight: 100 },
    ],
    fire: [
      { id: 'sr_fire_01', name: 'Flame Wyvern', weight: 100 },
    ],
    water: [
      { id: 'sr_water_01', name: 'Tidal Leviathan', weight: 100 },
    ],
  },
  r: {
    fire: [
      { id: 'r_fire_01', name: 'Fire Salamander', weight: 100 },
    ],
    water: [
      { id: 'r_water_01', name: 'Aqua Serpent', weight: 100 },
    ],
  },
  n: {
    dark: [
      { id: 'n_dark_01', name: 'Shadow Pup', weight: 100 },
    ],
  },
};

/**
 * weight に基づいて配列から1体を抽選する
 */
export function selectMonsterByWeight(monsters: MonsterDef[]): MonsterDef | null {
  if (monsters.length === 0) return null;

  const totalWeight = monsters.reduce((sum, m) => sum + m.weight, 0);
  if (totalWeight === 0) return monsters[0]; // weight が全て0の場合は最初の1体

  let random = Math.random() * totalWeight;
  for (const monster of monsters) {
    random -= monster.weight;
    if (random <= 0) return monster;
  }

  // フォールバック（通常は到達しない）
  return monsters[0];
}

/**
 * Rank と Element からモンスターを抽選する
 * 
 * @param rank ランク (ur/sr/r/n)
 * @param element 属性 (fire/water/thunder/dark/light/forest/shadow)
 * @returns 選ばれたモンスター定義、または null（該当なし）
 */
export function selectMonster(
  rank: MonsterRank,
  element: MonsterElement
): MonsterDef | null {
  const elementList = MONSTER_DB[rank]?.[element];
  if (!elementList || elementList.length === 0) {
    return null;
  }

  return selectMonsterByWeight(elementList);
}

/**
 * モンスターIDからランクと属性を抽出する
 * 例: 'ur_fire_01' -> { rank: 'ur', element: 'fire', id: '01' }
 */
export function parseMonsterId(monsterId: string): {
  rank: MonsterRank | null;
  element: MonsterElement | null;
  id: string;
} | null {
  const parts = monsterId.split('_');
  if (parts.length < 3) return null;

  const rank = parts[0] as MonsterRank;
  const element = parts[1] as MonsterElement;
  const id = parts.slice(2).join('_');

  // バリデーション
  if (!['ur', 'sr', 'r', 'n'].includes(rank)) return null;
  if (!['fire', 'water', 'thunder', 'dark', 'light', 'forest', 'shadow'].includes(element)) {
    return null;
  }

  return { rank, element, id };
}
