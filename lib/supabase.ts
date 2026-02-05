/**
 * Supabase クライアント
 * 写真アップロード (Storage) とバトルデータ (DB) 用
 * URL/Key は .env の EXPO_PUBLIC_* から process.env で読み込み（Expo SDK 49+）
 */
import 'react-native-get-random-values';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/** Storage バケット名（ダッシュボードで public に作成してください） */
export const BUCKET_PHOTOS = 'battle-photos';
