#!/usr/bin/env node
/**
 * assets/videos/effects 内の全 .mp4 を 1〜2MB 程度に圧縮し、
 * assets/videos/effects/compressed に同じファイル名で保存する。
 *
 * 要件:
 * - 画質を極力維持（CRF + リサイズでビットレート調整）
 * - スマホ向け: 縦幅 720px または 1280px にリサイズ
 * - 音声がない動画は音声トラックを出力しない（-an）で容量削減
 * - 音声がある動画は AAC 96kbps で再エンコード
 *
 * 必要: ffmpeg（要インストール）
 * 利用: node scripts/compress-effect-videos.js [--height=720|1280] [--target-mb=1.5]
 */

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(__dirname, '..');
const EFFECTS_DIR = path.join(ROOT, 'assets', 'videos', 'effects');
const COMPRESSED_DIR = path.join(EFFECTS_DIR, 'compressed');

const DEFAULT_HEIGHT = 720;
const TARGET_MB = 1.5;

function getFfmpegPath() {
  try {
    return require('@ffmpeg-installer/ffmpeg').path;
  } catch {
    return 'ffmpeg';
  }
}

function getFfprobePath() {
  try {
    const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
    const dir = path.dirname(ffmpegPath);
    const ffprobePath = path.join(dir, 'ffprobe');
    if (fs.existsSync(ffprobePath)) return ffprobePath;
  } catch {}
  return 'ffprobe';
}

function parseArgs() {
  const args = process.argv.slice(2);
  let height = DEFAULT_HEIGHT;
  let targetMb = TARGET_MB;
  for (const a of args) {
    if (a.startsWith('--height=')) height = parseInt(a.slice(9), 10) || DEFAULT_HEIGHT;
    if (a.startsWith('--target-mb=')) targetMb = parseFloat(a.slice(12)) || TARGET_MB;
  }
  return { height: Math.min(2160, Math.max(360, height)), targetMb };
}

async function checkFfmpeg(ffmpegPath) {
  return execFileAsync(ffmpegPath, ['-version'], { encoding: 'utf8' })
    .then(() => true)
    .catch(() => false);
}

/** ffmpeg -i の stderr から Duration と音声有無をパース（ffprobe が無い場合用） */
function parseFfmpegStderr(stderr) {
  let duration = 0;
  let hasAudio = false;
  const durationMatch = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
  if (durationMatch) {
    const [, h, m, s] = durationMatch;
    duration = parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseFloat(s);
  }
  if (/Stream #\d+:\d+.*: Audio/.test(stderr)) hasAudio = true;
  return { duration, hasAudio };
}

/**
 * 動画情報取得。ffprobe があれば JSON、なければ ffmpeg -i の stderr をパース。
 */
async function getVideoInfo(filePath, ffmpegPath, ffprobePath) {
  const runFfprobe = () =>
    execFileAsync(ffprobePath, [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath,
    ], { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 })
      .then(({ stdout }) => {
        const data = JSON.parse(stdout);
        const format = data.format || {};
        const duration = parseFloat(format.duration) || 0;
        const streams = data.streams || [];
        const audioStream = streams.find((s) => s.codec_type === 'audio');
        return { duration, hasAudio: !!audioStream };
      });

  try {
    return await runFfprobe();
  } catch {
    const { stderr } = await execFileAsync(ffmpegPath, ['-i', filePath], {
      encoding: 'utf8',
      maxBuffer: 2 * 1024 * 1024,
    }).catch((err) => ({ stderr: err.stderr || err.message || '' }));
    return parseFfmpegStderr(stderr);
  }
}

/**
 * 目標ファイルサイズ（bytes）と再生時間（秒）から目標ビットレート（kbps）を算出。
 * 音声がある場合は 96kbps を確保し、残りを映像に割り当てる。
 */
function targetVideoBitrate(targetBytes, durationSec, hasAudio) {
  if (durationSec <= 0) return 800;
  const targetBits = targetBytes * 8;
  const totalKbps = (targetBits / 1000) / durationSec;
  const audioKbps = hasAudio ? 96 : 0;
  const videoKbps = Math.max(400, Math.min(2500, Math.floor(totalKbps - audioKbps)));
  return videoKbps;
}

async function compressOne(inputPath, outputPath, opts, ffmpegPath) {
  const { height, targetMb } = opts;
  const targetBytes = targetMb * 1024 * 1024;
  const ffprobePath = getFfprobePath();

  const info = await getVideoInfo(inputPath, ffmpegPath, ffprobePath);
  const duration = info.duration;
  const hasAudio = info.hasAudio;
  const videoKbps = targetVideoBitrate(targetBytes, duration, hasAudio);

  const scaleFilter = `scale=-2:${height}:flags=lanczos`;
  const args = [
    '-y',
    '-i', inputPath,
    '-vf', scaleFilter,
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '23',
    '-b:v', `${videoKbps}k`,
    '-maxrate', `${Math.min(videoKbps + 200, 2500)}k`,
    '-bufsize', `${videoKbps * 2}k`,
    '-movflags', '+faststart',
    '-pix_fmt', 'yuv420p',
  ];
  if (hasAudio) {
    args.push('-c:a', 'aac', '-b:a', '96k', '-ac', '1');
  } else {
    args.push('-an');
  }
  args.push(outputPath);

  await execFileAsync(ffmpegPath, args, { maxBuffer: 10 * 1024 * 1024 });
  const stat = fs.statSync(outputPath);
  return { size: stat.size, duration, hasAudio };
}

async function main() {
  const opts = parseArgs();
  const ffmpegPath = getFfmpegPath();

  const hasFfmpeg = await checkFfmpeg(ffmpegPath);
  if (!hasFfmpeg) {
    console.error('ffmpeg がインストールされていません。');
    console.error('  npm: npm i -D @ffmpeg-installer/ffmpeg --legacy-peer-deps');
    console.error('  macOS: brew install ffmpeg');
    console.error('  Ubuntu/Debian: sudo apt install ffmpeg');
    process.exit(1);
  }

  if (!fs.existsSync(EFFECTS_DIR)) {
    console.error('フォルダが見つかりません:', EFFECTS_DIR);
    process.exit(1);
  }

  const files = fs.readdirSync(EFFECTS_DIR)
    .filter((f) => f.toLowerCase().endsWith('.mp4') && !f.startsWith('.'));

  if (files.length === 0) {
    console.log('圧縮対象の .mp4 がありません。');
    return;
  }

  fs.mkdirSync(COMPRESSED_DIR, { recursive: true });
  console.log(`対象: ${EFFECTS_DIR}`);
  console.log(`出力: ${COMPRESSED_DIR}`);
  console.log(`縦幅: ${opts.height}px, 目標: 約 ${opts.targetMb}MB`);
  console.log('');

  for (const file of files) {
    const inputPath = path.join(EFFECTS_DIR, file);
    const outputPath = path.join(COMPRESSED_DIR, file);
    try {
      const before = fs.statSync(inputPath).size;
      const { size: after, duration, hasAudio } = await compressOne(inputPath, outputPath, opts, ffmpegPath);
      const pct = before > 0 ? ((1 - after / before) * 100).toFixed(1) : 0;
      console.log(`[OK] ${file}  ${(before / 1024 / 1024).toFixed(2)}MB → ${(after / 1024 / 1024).toFixed(2)}MB (${pct}% 削減) 音声: ${hasAudio ? 'あり' : 'なし'}`);
    } catch (err) {
      console.error(`[FAIL] ${file}:`, err.message || err);
    }
  }

  console.log('\n完了.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
