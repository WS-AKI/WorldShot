/**
 * アップロード前の写真リサイズ・軽量化
 * 長辺を MAX_PX 以下にし、JPEG 圧縮で徹底的に軽くする
 */
import { Image } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

const MAX_PX = 1024;
const COMPRESS_QUALITY = 0.7; // 0.7 で十分軽く、見た目も維持

const IMAGE_LOAD_TIMEOUT_MS = 15000;

/**
 * 画像の幅・高さを取得（タイムアウト付き。初心者が壊れたURIで固まらないように）
 */
function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('IMAGE_LOAD_TIMEOUT'));
    }, IMAGE_LOAD_TIMEOUT_MS);
    Image.getSize(
      uri,
      (width, height) => {
        clearTimeout(timer);
        resolve({ width, height });
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * 長辺が MAX_PX 以下になるようリサイズし、JPEG 圧縮して軽量化した URI を返す
 * アップロード前に必ず呼ぶ。失敗時は初心者向けの分かりやすいメッセージで throw
 */
export async function resizeAndCompressForUpload(uri: string): Promise<string> {
  try {
    const { width, height } = await getImageSize(uri);
    const maxSide = Math.max(width, height);

    const actions: ImageManipulator.Action[] = [];
    if (maxSide > MAX_PX) {
      const scale = MAX_PX / maxSide;
      const newWidth = Math.round(width * scale);
      const newHeight = Math.round(height * scale);
      actions.push({ resize: { width: newWidth, height: newHeight } });
    }

    const result = await ImageManipulator.manipulateAsync(uri, actions, {
      compress: COMPRESS_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    });

    return result.uri;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === 'IMAGE_LOAD_TIMEOUT') {
      throw new Error('写真の読み込みがタイムアウトしました。別の写真をお試しください。');
    }
    if (msg.includes('expo-file-system') || msg.includes('manipulate')) {
      throw new Error('写真の処理に失敗しました。別の写真か、アプリを再起動してお試しください。');
    }
    throw new Error('写真を準備できませんでした。別の写真をお試しください。');
  }
}
