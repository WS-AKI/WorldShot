/**
 * WorldShot 共通デザインシステム
 * - カラー・余白・タップ領域・アニメーション時間を一元化
 */

import { NeonColors } from './theme';

/** アプリ全体で使用するカラー（NeonColors を拡張） */
export const COLORS = {
  ...NeonColors,
  success: '#00ff9d',
  lose: '#444444',
  win: '#ffcc00',
} as const;

/** 余白・間隔（px） */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** アクセシビリティ: 最小タップ領域（Apple HIG / Material 推奨 48dp、ここでは 44） */
export const MIN_TAP_SIZE = 44;

/** アニメーション時間（ms） */
export const Animation = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

/** 角丸 */
export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

/** フォントサイズ（アクセシビリティを考慮した最小読みやすさ） */
export const FontSize = {
  caption: 11,
  body: 14,
  bodyLarge: 16,
  title: 18,
  headline: 22,
} as const;
