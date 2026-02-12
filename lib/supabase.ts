/**
 * Supabase クライアント
 * 写真アップロード (Storage) とバトルデータ (DB) 用
 * URL/Key は .env の EXPO_PUBLIC_* から process.env で読み込み（Expo SDK 49+）
 */
import 'react-native-get-random-values';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (__DEV__ && (!SUPABASE_URL || !SUPABASE_ANON_KEY)) {
  console.warn(
    '[Supabase] EXPO_PUBLIC_SUPABASE_URL または EXPO_PUBLIC_SUPABASE_ANON_KEY が未設定です。.env に設定してください。'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/** 設定済みか（未設定だと API 呼び出しが失敗するため、UI で「設定してください」を出したい場合に利用可） */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Storage バケット名（Dashboard の名前と完全一致させる。例: battle-photos） */
export const BUCKET_PHOTOS = 'battle-photos';
