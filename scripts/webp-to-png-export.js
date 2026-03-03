#!/usr/bin/env node
/**
 * monsters_final 内の webp を PNG に変換し、アプリに影響しない別フォルダに保存する。
 * 出力先: プロジェクト直下の monsters_export_png/（assets/src 外なのでバンドル対象にならない）
 *
 * 利用: node scripts/webp-to-png-export.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MONSTERS_FINAL_DIR = path.join(ROOT, 'assets', 'images', 'monsters', 'monsters_final');
const EXPORT_DIR = path.join(ROOT, 'monsters_export_png');

function loadSharp() {
  try {
    return require('sharp');
  } catch (e) {
    return null;
  }
}

async function main() {
  const sharp = loadSharp();
  if (!sharp) {
    console.error('[webp-to-png-export] sharp が必要です。npm i -D sharp を実行してください。');
    process.exit(1);
  }

  if (!fs.existsSync(MONSTERS_FINAL_DIR)) {
    console.error('[webp-to-png-export] 元フォルダが見つかりません:', MONSTERS_FINAL_DIR);
    process.exit(1);
  }

  fs.mkdirSync(EXPORT_DIR, { recursive: true });

  const files = fs.readdirSync(MONSTERS_FINAL_DIR).filter((f) => f.toLowerCase().endsWith('.webp'));
  if (files.length === 0) {
    console.log('[webp-to-png-export] webp がありません。');
    return;
  }

  for (const file of files) {
    const base = path.basename(file, '.webp');
    const outPath = path.join(EXPORT_DIR, `${base}.png`);
    const inputPath = path.join(MONSTERS_FINAL_DIR, file);
    try {
      await sharp(inputPath).png().toFile(outPath);
      console.log(`[webp-to-png-export] ${file} -> monsters_export_png/${base}.png`);
    } catch (err) {
      console.error(`[webp-to-png-export] Failed ${file}:`, err.message);
    }
  }

  console.log(`[webp-to-png-export] 完了: ${EXPORT_DIR} に ${files.length} 件の PNG を保存しました。`);
}

main().catch((err) => {
  console.error('[webp-to-png-export] Error:', err);
  process.exit(1);
});
