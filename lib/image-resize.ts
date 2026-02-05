/**
 * アップロード前の写真リサイズ・軽量化
 * 長辺を MAX_PX 以下にし、JPEG 圧縮で徹底的に軽くする
 */
import { Image } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

const MAX_PX = 1024;
const COMPRESS_QUALITY = 0.7; // 0.7 で十分軽く、見た目も維持
const OUTPUT_FORMAT: 'jpeg' = 'jpeg'; // PNG より JPEG の方が軽い

/**
 * 画像の幅・高さを取得
 */
function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (err) => reject(err)
    );
  });
}

/**
 * 長辺が MAX_PX 以下になるようリサイズし、JPEG 圧縮して軽量化した URI を返す
 * アップロード前に必ず呼ぶ
 */
export async function resizeAndCompressForUpload(uri: string): Promise<string> {
  const { width, height } = await getImageSize(uri);
  const maxSide = Math.max(width, height);

  // すでに 1024px 以下ならリサイズしない（圧縮のみ）
  const actions: ImageManipulator.Action[] = [];
  if (maxSide > MAX_PX) {
    const scale = MAX_PX / maxSide;
    const newWidth = Math.round(width * scale);
    const newHeight = Math.round(height * scale);
    actions.push({ resize: { width: newWidth, height: newHeight } });
  }

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: COMPRESS_QUALITY,
    format: OUTPUT_FORMAT,
  });

  return result.uri;
}
