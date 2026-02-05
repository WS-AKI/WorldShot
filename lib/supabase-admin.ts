import { supabase } from './supabase';

// データベースの型定義（id は bigint のため取得時のみ使用）
export interface SystemSettings {
  id?: number;
  is_maintenance_mode: boolean;
  min_app_version: string;
}

export interface AdminStats {
  battles_count: number;
  active_battles: number;
  total_revenue_sol: number;
  total_revenue_skr: number;
}

/** 後方互換: admin.tsx 等で使用 */
export type AdminStatsRow = AdminStats;

/**
 * メンテナンス設定を取得する（テーブルの最初の1行を取得。id は bigint のため文字列指定不可）
 */
export const getSystemSettings = async (): Promise<SystemSettings | null> => {
  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('*')
      .limit(1)
      .single();

    if (error) {
      console.error('Error fetching settings:', error);
      return null;
    }
    return data as SystemSettings;
  } catch (e) {
    console.error('Exception in getSystemSettings:', e);
    return null;
  }
};

/**
 * メンテナンスモードを更新する（最初の1行を取得してその id で更新）
 */
export const updateMaintenanceMode = async (isMaintenance: boolean): Promise<boolean> => {
  try {
    const row = await getSystemSettings();
    if (!row || row.id == null) {
      console.error('updateMaintenanceMode: no system_settings row or id');
      return false;
    }
    const { error } = await supabase
      .from('system_settings')
      .update({ is_maintenance_mode: isMaintenance, updated_at: new Date().toISOString() })
      .eq('id', row.id);

    if (error) {
      console.error('Error updating maintenance mode:', error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('Exception in updateMaintenanceMode:', e);
    return false;
  }
};

/**
 * 管理者ダッシュボード用の統計を取得する
 * (SQLで作成した admin_stats ビューを読み込む)
 */
export const getAdminStats = async (): Promise<AdminStats | null> => {
  try {
    // viewは配列で返ってくるので single() を使うか、data[0] を使う
    const { data, error } = await supabase
      .from('admin_stats')
      .select('*')
      .single();

    if (error) {
      console.error('Error fetching admin stats:', error);
      return null;
    }
    return data as AdminStats;
  } catch (e) {
    console.error('Exception in getAdminStats:', e);
    return null;
  }
};
