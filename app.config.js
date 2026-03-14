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
    // dApp Store 本番用: MWA identity URI・運営ウォレット・法的ページURL（未設定時はプレースホルダー）
    EXPO_PUBLIC_APP_URI: process.env.EXPO_PUBLIC_APP_URI || 'https://worldshot.app',
    EXPO_PUBLIC_OPERATOR_WALLET_ADDRESS: process.env.EXPO_PUBLIC_OPERATOR_WALLET_ADDRESS || '',
    EXPO_PUBLIC_PRIVACY_POLICY_URL: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL || 'https://example.com/privacy',
    EXPO_PUBLIC_TERMS_URL: process.env.EXPO_PUBLIC_TERMS_URL || 'https://example.com/terms',
  },
};
