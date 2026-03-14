/**
 * プライバシーポリシー・利用規約のURL（.env の EXPO_PUBLIC_* から読み込み、ストア審査・アプリ内リンク用）
 * 本番では必ず実URLに差し替えてください。
 */
const env = typeof process !== 'undefined' ? process.env : ({} as NodeJS.ProcessEnv);
const envTyped = env as NodeJS.ProcessEnv & {
  EXPO_PUBLIC_PRIVACY_POLICY_URL?: string;
  EXPO_PUBLIC_TERMS_URL?: string;
};

export const PRIVACY_POLICY_URL =
  envTyped.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() || 'https://example.com/privacy';

export const TERMS_URL = envTyped.EXPO_PUBLIC_TERMS_URL?.trim() || 'https://example.com/terms';
