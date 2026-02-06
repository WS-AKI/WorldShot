/**
 * useGameConfig - ゲーム設定を取得するカスタムフック
 *
 * 現状は定数を返す。将来的に GameConfigProvider でバックエンドから取得した値を注入可能。
 */

import { useMemo } from 'react';
import {
  getDefaultGameConfig,
  type GameConfig,
  type RewardDistribution,
} from '@/src/constants/GameRules';

export type { GameConfig, RewardDistribution };

/**
 * アプリ全体で使うゲーム設定を返す。
 * 将来: GameConfigContext を導入し、バックエンド取得結果をここから返す。
 */
export function useGameConfig(): GameConfig {
  return useMemo(() => getDefaultGameConfig(), []);
}
