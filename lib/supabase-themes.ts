/**
 * Supabase: 今月のテーマ（monthly_themes）
 */
import { supabase } from './supabase';

export type MonthlyThemeRow = {
  year_month: string;
  title: string;
  description: string | null;
};

/**
 * 指定の年月（'YYYY-MM'）に対応する今月のテーマを取得
 */
export async function getMonthlyTheme(
  year_month: string
): Promise<MonthlyThemeRow | null> {
  const ym = year_month?.trim();
  if (!ym) return null;

  const { data, error } = await supabase
    .from('monthly_themes')
    .select('year_month, title, description')
    .eq('year_month', ym)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') return null; // テーブル未作成
    if (String(error.code) === '42703') {
      // カラムが存在しない（マイグレーション 019 等未適用の可能性）
      return null;
    }
    console.error('getMonthlyTheme error:', error);
    return null;
  }
  return data as MonthlyThemeRow | null;
}
