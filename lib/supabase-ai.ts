import { supabase } from './supabase';
import { decode } from 'base64-arraybuffer';

// AIの解析結果の型定義
export interface AnalyzeResult {
  element: 'FIRE' | 'WATER' | 'FOREST' | 'LIGHT' | 'SHADOW';
  style: 'COOL' | 'CUTE' | 'MYSTICAL';
  generatedImage: string | null; // Base64 string
}

/**
 * Edge Function 'analyze-photo' を呼び出す
 */
export async function analyzePhoto(imageUrl: string): Promise<AnalyzeResult> {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[supabase-ai] Calling analyze-photo...', imageUrl);
  }

  const { data, error } = await supabase.functions.invoke('analyze-photo', {
    body: { imageUrl },
  });

  if (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.error('[supabase-ai] Error:', error);
    throw new Error('AI analysis failed');
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[supabase-ai] Response received');
  }
  return data as AnalyzeResult;
}

/**
 * Base64画像をSupabase Storageにアップロードして、公開URLを取得する
 * (AIが生成した画像を永続化するために使用)
 */
export async function uploadGeneratedImage(base64Image: string): Promise<string | null> {
  try {
    const fileName = `generated/${Date.now()}_monster.png`;

    // Base64をArrayBufferに変換してアップロード
    const { data, error } = await supabase.storage
      .from('monsters') // ※バケット名は確認してください
      .upload(fileName, decode(base64Image), {
        contentType: 'image/png',
        upsert: true,
      });

    if (error) throw error;

    // 公開URLを取得
    const { data: publicData } = supabase.storage
      .from('monsters')
      .getPublicUrl(fileName);

    return publicData.publicUrl;
  } catch (e) {
    console.error('Upload Error:', e);
    return null;
  }
}
