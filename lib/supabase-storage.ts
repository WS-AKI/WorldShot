/**
 * Supabase Storage: バトル用写真アップロード
 * アップロード前に 1024px 以下へリサイズ・軽量化する
 * expo-file-system はネイティブモジュールのため、使用時のみ require して起動時クラッシュを防ぐ
 */
import { decode } from 'base64-arraybuffer';
import { resizeAndCompressForUpload } from './image-resize';
import { supabase, BUCKET_PHOTOS } from './supabase';

/**
 * ローカル URI の写真を 1024px 以下にリサイズ・軽量化してから Supabase Storage にアップロードし、公開 URL を返す
 */
export async function uploadBattlePhoto(
  localUri: string,
  walletAddress: string
): Promise<string> {
  // 1. 長辺 1024px 以下にリサイズ & JPEG 圧縮で徹底軽量化
  const resizedUri = await resizeAndCompressForUpload(localUri);

  // SDK 54 以降は readAsStringAsync は legacy API に移動
  let FileSystem: { readAsStringAsync: (uri: string, opts: { encoding: string }) => Promise<string> };
  try {
    FileSystem = require('expo-file-system/legacy');
  } catch (e) {
    throw new Error('expo-file-system が利用できません。開発ビルドまたは Expo Go でお試しください。');
  }

  const base64 = await FileSystem.readAsStringAsync(resizedUri, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    encoding: 'base64' as any,
  });
  // リサイズ後は常に JPEG
  const mime = 'image/jpeg';
  const path = `${walletAddress}/${Date.now()}.jpg`;

  const { data, error } = await supabase.storage
    .from(BUCKET_PHOTOS)
    .upload(path, decode(base64), {
      contentType: mime,
      upsert: false,
    });

  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('Bucket not found') || msg.includes('bucket')) {
      throw new Error(
        `Storage にバケット「${BUCKET_PHOTOS}」がありません。Supabase Dashboard → Storage → New bucket で名前を「${BUCKET_PHOTOS}」にして作成し、Public にしてください。`
      );
    }
    if (msg.includes('network') || msg.includes('fetch') || msg.includes('Failed to fetch')) {
      throw new Error('ネットワークエラーです。接続を確認して再度お試しください。');
    }
    if (msg.includes('row-level security') || msg.includes('policy')) {
      throw new Error('アップロードの権限でエラーが発生しました。しばらくしてからお試しください。');
    }
    throw new Error('写真のアップロードに失敗しました。' + (msg ? ` (${msg})` : ''));
  }
  const { data: urlData } = supabase.storage.from(BUCKET_PHOTOS).getPublicUrl(data.path);
  return urlData.publicUrl;
}
