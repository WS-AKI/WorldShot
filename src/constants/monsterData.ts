/**
 * モンスターデータベース（Registry から自動導出・編集不要）
 *
 * 構造: MONSTER_DB[Rank][Element] = MonsterDef[]
 * 元データは src/config/monsterRegistry.ts の MONSTER_REGISTRY のみ。
 */

import { MONSTER_REGISTRY } from '@/src/config/monsterRegistry';
import type { MonsterRank, MonsterElement } from '@/src/config/monsterRegistry';

export interface MonsterDef {
  id: string;
  name: string;
  weight: number;
}

export type { MonsterRank, MonsterElement };

function buildMonsterDb(): Record<
  MonsterRank,
  Partial<Record<MonsterElement, MonsterDef[]>>
> {
  const db: Record<MonsterRank, Partial<Record<MonsterElement, MonsterDef[]>>> = {
    ur: {},
    sr: {},
    r: {},
    n: {},
  };
  for (const m of MONSTER_REGISTRY) {
    const rank = m.rank;
    const el = m.element;
    if (!db[rank][el]) db[rank][el] = [];
    db[rank][el]!.push({ id: m.id, name: m.name, weight: m.weight });
  }
  return db;
}

export const MONSTER_DB = buildMonsterDb();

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
