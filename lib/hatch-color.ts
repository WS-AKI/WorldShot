/**
 * Imprinting Hatch: extract dominant color from photo and map to monster element.
 * Used when user takes a photo to hatch an egg.
 * Elements: FIRE, WATER, THUNDER, DARK, LIGHT (＋ FOREST/SHADOW は後方互換で維持).
 */
import { Buffer } from 'buffer';
// Expo SDK 54 以降では readAsStringAsync が非推奨なので、レガシーAPIを明示的に利用する
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'jpeg-js';

export type HatchElement = 'FIRE' | 'WATER' | 'THUNDER' | 'DARK' | 'LIGHT' | 'FOREST' | 'SHADOW';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** Sample step (every Nth pixel) to keep work light */
const SAMPLE_STEP = 8;
/** Use center region: 30%–70% of width/height */
const CENTER_MIN = 0.3;
const CENTER_MAX = 0.7;

/**
 * Read image from local URI, decode JPEG, and return dominant RGB from center region.
 * JPEG only; PNG or decode failure returns (128,128,128). Optional: use expo-image-manipulator
 * to convert PNG to JPEG first if needed.
 */
export async function getDominantColorFromUri(uri: string): Promise<RGB> {
  const localUri = uri.startsWith('file://') ? uri : (uri.startsWith('/') ? `file://${uri}` : uri);
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    // SDK バージョン差異に対応: EncodingType がなければ 'base64' 文字列を直接指定
    encoding: (FileSystem as any).EncodingType?.Base64 ?? 'base64',
  });
  const binary = Uint8Array.from(Buffer.from(base64, 'base64'));
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;

  try {
    const decoded = decode(binary, { useTArray: true, formatAsRGBA: true }) as { data: Uint8Array; width: number; height: number };
    const { data, width, height } = decoded;
    if (!width || !height || !data || data.length < 4) {
      return { r: 128, g: 128, b: 128 };
    }
    const x0 = Math.floor(width * CENTER_MIN);
    const x1 = Math.floor(width * CENTER_MAX);
    const y0 = Math.floor(height * CENTER_MIN);
    const y1 = Math.floor(height * CENTER_MAX);
    for (let y = y0; y < y1; y += SAMPLE_STEP) {
      for (let x = x0; x < x1; x += SAMPLE_STEP) {
        const i = (y * width + x) * 4;
        if (i + 2 < data.length) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
    }
    if (count > 0) {
      return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
    }
  } catch {
    // Non-JPEG or decode error: return neutral
  }
  return { r: 128, g: 128, b: 128 };
}

/**
 * Map RGB to element for hatch (gambling-law compliant: color-based, deterministic).
 * FIRE: 赤・オレンジ優勢（茶色は除く）
 * WATER: 青・水色優勢
 * LIGHT: 黄色優勢、白・ベージュ・薄いグレー
 * FOREST: 緑・茶色優勢 → evolutionLogic で EARTH にマップ
 * DARK: 黒・暗い・紫っぽい
 * 判定できない場合は LIGHT
 */
export function rgbToElement(rgb: RGB): HatchElement {
  const { r, g, b } = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const brightness = (r + g + b) / 3;
  const saturation = max === 0 ? 0 : (max - min) / max;
  const isDark = brightness < 85;
  const isVeryBright = brightness > 220 && max - min < 50;
  const isLightGray = brightness > 180 && saturation < 0.2;

  // DARK: 黒・紫・濃いグレー
  if (isDark) return 'DARK';
  if (r > 120 && b > 120 && g < Math.min(r, b) - 20) return 'DARK'; // 紫系

  // LIGHT: 白・ベージュ・薄いグレー、および黄色（黄→光）
  if (isVeryBright || isLightGray) return 'LIGHT';
  if (r > 200 && g > 200 && b > 200) return 'LIGHT';
  if (r > 160 && g > 160 && b < 130 && brightness > 150) return 'LIGHT'; // 黄色優勢

  // 中立（r,g,b が近い）→ LIGHT にして Earth 偏りを防ぐ
  const range = Math.max(r, g, b) - Math.min(r, g, b);
  if (range < 35 && brightness >= 100 && brightness <= 200) return 'LIGHT';

  // FOREST: 緑・茶色（条件を厳格化して Earth 偏りを防ぐ）
  const isBrown = Math.abs(r - g) < 40 && b < Math.min(r, g) - 35 && brightness >= 90 && brightness <= 170;
  const isGreen = g > r + 45 && g > b + 45 && !(r > 160 && g > 160 && b < 130);
  if (isBrown || isGreen) return 'FOREST';

  // FIRE: 赤・オレンジ（茶色は上で FOREST）
  if (r > g + 35 && r > b + 35) return 'FIRE';
  if (r > 180 && g > 100 && g < r - 30 && b < 100) return 'FIRE';

  // WATER: 青・水色
  if (b > r + 25 && b > g + 15) return 'WATER';
  if (b > 180 && r < 150 && g < 180) return 'WATER';

  // THUNDER: 黄緑（条件を厳格化）
  if (g > r + 15 && g > b + 15 && g > 160 && r > 120 && r < 200) return 'THUNDER';

  // Fallback: 成分の優位で決定（同点時は LIGHT）
  if (r > g && r > b) return 'FIRE';
  if (b > r && b > g) return 'WATER';
  if (g > r && g > b) return 'FOREST';
  return 'LIGHT';
}
