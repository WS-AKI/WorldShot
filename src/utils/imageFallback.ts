/**
 * 画像フォールバック用の共通定義
 * 画像パスが無い・ロード失敗時に表示するプレースホルダーを一元管理する。
 * REGISTRY 等に依存せず、ミステリー卵を確定で返す。
 */
import type { ImageSourcePropType } from 'react-native';

/** すべての画像表示で共通利用するプレースホルダー（No Image / ミステリー卵）。egg_mystery.webp 削除時はモンスター画像で代替 */
export const PLACEHOLDER_IMAGE_SOURCE: ImageSourcePropType = require('@/assets/images/monsters/monsters_final/dark_01_n.webp') as ImageSourcePropType;

/** プレースホルダー用ソースを返す（関数で取得したい場合） */
export function getPlaceholderSource(): ImageSourcePropType {
  return PLACEHOLDER_IMAGE_SOURCE;
}

/**
 * 渡された source が有効かどうかを判定する。
 * null / undefined / 空の uri の場合は false。
 */
export function isValidImageSource(source: ImageSourcePropType | null | undefined): source is ImageSourcePropType {
  if (source == null) return false;
  if (typeof source === 'number') return true; // require() の戻り値
  if (typeof source === 'object' && 'uri' in source) {
    const uri = (source as { uri?: string }).uri;
    return typeof uri === 'string' && uri.trim().length > 0;
  }
  return true;
}

/**
 * 有効なソースでなければプレースホルダーを返す。
 * Image の source にそのまま渡してよい値を返す。
 */
export function withPlaceholder(source: ImageSourcePropType | null | undefined): ImageSourcePropType {
  return isValidImageSource(source) ? source : PLACEHOLDER_IMAGE_SOURCE;
}
