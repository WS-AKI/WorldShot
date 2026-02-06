// .env を読み込み（Expo SDK 49+ では EXPO_PUBLIC_* がアプリ内 process.env に自動注入される）
require('dotenv').config();

const base = require('./app.json');

module.exports = {
  ...base,
  extra: {
    // フォールバック: 旧変数名も読む（.env を EXPO_PUBLIC_ に移行中の場合）
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '',
    EXPO_PUBLIC_SOLANA_RPC_MAINNET: process.env.EXPO_PUBLIC_SOLANA_RPC_MAINNET || '',
    EXPO_PUBLIC_SOLANA_RPC_DEVNET: process.env.EXPO_PUBLIC_SOLANA_RPC_DEVNET || '',
  },
};
