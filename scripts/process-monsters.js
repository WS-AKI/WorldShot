#!/usr/bin/env node
/**
 * モンスター画像の webp 一括変換 & 進化ロジック用レジストリ自動生成
 * - 機能A: 引数で渡された JPG/PNG を webp に変換（元の PNG/JPG は残す）
 * - 機能B: フォルダ内の {属性}_{種族ID}_{段階}.webp を走査して REGISTRY オブジェクトを生成
 * - 機能C: REGISTRY を src/utils/monsterRegistry.ts に書き出し
 *
 * 利用: node scripts/process-monsters.js [file1.jpg file2.png ...]
 * lint-staged からは、ステージされた jpg/jpeg/png のパスが引数で渡される。
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MONSTERS_FINAL_DIR = path.join(ROOT, 'assets', 'images', 'monsters', 'monsters_final');
const REGISTRY_OUT_PATH = path.join(ROOT, 'src', 'utils', 'monsterRegistry.ts');

// {属性}_{種族ID}_{段階}.webp の正規表現（例: fire_01_n, water_02_sr, water_03_st）
const WEBP_ID_REGEX = /^([a-z]+)_(\d+)_([a-z]+)\.webp$/;

/** sharp を1回だけ読み込み（未インストール時は null） */
function loadSharp() {
  try {
    return require('sharp');
  } catch (e) {
    return null;
  }
}

/**
 * 機能A: JPG/PNG を webp に変換（元ファイルは残す。PNG データも保持したい場合用）
 * @param sharp - loadSharp() の戻り値（null のときは変換スキップ）
 */
async function convertToWebp(inputPath, sharp) {
  if (!sharp) return;
  const ext = path.extname(inputPath).toLowerCase();
  if (!['.jpg', '.jpeg', '.png'].includes(ext)) return;
  const dir = path.dirname(inputPath);
  const base = path.basename(inputPath, ext);
  const outPath = path.join(dir, `${base}.webp`);
  try {
    await sharp(inputPath)
      .webp({ quality: 85 })
      .toFile(outPath);
    console.log(`[process-monsters] Converted (kept original): ${path.relative(ROOT, inputPath)} -> ${base}.webp`);
  } catch (err) {
    console.error(`[process-monsters] Failed to convert ${inputPath}:`, err.message);
  }
}

/**
 * 機能B: フォルダ内の *.webp を走査し、ID を抽出して REGISTRY 用のキー一覧を生成
 */
function scanRegistryKeys(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir);
  const keys = [];
  for (const file of files) {
    const m = file.match(WEBP_ID_REGEX);
    if (m) keys.push(m[0].slice(0, -5));
  }
  return keys.sort();
}

/**
 * 機能C: REGISTRY を TypeScript で書き出し
 * 出力先は src/utils/monsterRegistry.ts。require の相対パスは ../../assets/images/monsters/monsters_final
 */
function writeRegistryTs(keys) {
  const requirePrefix = path.relative(path.dirname(REGISTRY_OUT_PATH), MONSTERS_FINAL_DIR).split(path.sep).join('/');
  const lines = [
    '/**',
    ' * モンスター画像レジストリ（自動生成）',
    ' * scripts/process-monsters.js により、assets/images/monsters/monsters_final/*.webp から生成されます。',
    ' * 手で編集しないでください。',
    ' */',
    '',
    'export const REGISTRY: Record<string, number> = {',
    ...keys.map((id) => `  ${id}: require('${requirePrefix}/${id}.webp'),`),
    '};',
    '',
  ];
  fs.mkdirSync(path.dirname(REGISTRY_OUT_PATH), { recursive: true });
  fs.writeFileSync(REGISTRY_OUT_PATH, lines.join('\n'), 'utf8');
  console.log(`[process-monsters] Wrote ${path.relative(ROOT, REGISTRY_OUT_PATH)} with ${keys.length} entries.`);
}

/**
 * フォルダ内の全 JPG/PNG を webp に変換（引数なしで呼ばれたとき用）
 */
async function convertAllInFolder(dir, sharp) {
  if (!sharp || !fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!['.jpg', '.jpeg', '.png'].includes(ext)) continue;
    const abs = path.join(dir, file);
    await convertToWebp(abs, sharp);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const sharp = loadSharp();
  if (!sharp) {
    const hasFilesToConvert = args.length > 0 || (fs.existsSync(MONSTERS_FINAL_DIR) && fs.readdirSync(MONSTERS_FINAL_DIR).some((f) => /\.(jpg|jpeg|png)$/i.test(path.extname(f))));
    if (hasFilesToConvert) {
      console.error('[process-monsters] sharp がインストールされていません。JPG/PNG → webp 変換ができません。');
      console.error('  → npm i -D sharp を実行してから再度 npm run process-monsters を実行してください。');
      process.exit(1);
    }
  }

  if (args.length === 0) {
    await convertAllInFolder(MONSTERS_FINAL_DIR, sharp);
  } else {
    for (const file of args) {
      const abs = path.isAbsolute(file) ? file : path.join(ROOT, file);
      if (fs.existsSync(abs)) await convertToWebp(abs, sharp);
    }
  }

  const keys = scanRegistryKeys(MONSTERS_FINAL_DIR);
  writeRegistryTs(keys);
}

main().catch((err) => {
  console.error('[process-monsters] Error:', err);
  process.exit(1);
});
