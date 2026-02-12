/**
 * 起動フロー: スプラッシュ → 初回なら言語選択 → オンボーディング or 本編
 * ネイティブスプラッシュは「本編表示可能」になるまで維持する
 */
import React, { useEffect, useState, useRef } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { useLocale } from '@/contexts/locale-context';
import { CustomSplashScreen } from '@/components/CustomSplashScreen';
import { LanguagePickScreen } from '@/components/LanguagePickScreen';
import { OnboardingGate } from '@/components/OnboardingGate';

const SPLASH_MIN_MS = 1200;

type Props = { children: React.ReactNode };

export function AppBootstrap({ children }: Props) {
  const { ready, hasSavedLocale, setLocale, t } = useLocale();
  const [showApp, setShowApp] = useState(false);
  const hideSplashCalled = useRef(false);

  useEffect(() => {
    SplashScreen.preventAutoHideAsync?.().catch(() => {});
    return () => {};
  }, []);

  const hideSplashAndShowApp = () => {
    if (hideSplashCalled.current) return;
    hideSplashCalled.current = true;
    setShowApp(true);
    SplashScreen.hideAsync?.().catch(() => {});
  };

  // 既に言語保存済み: スプラッシュを少し表示してから本編へ
  useEffect(() => {
    if (!ready || !hasSavedLocale || showApp) return;
    const id = setTimeout(hideSplashAndShowApp, SPLASH_MIN_MS);
    return () => clearTimeout(id);
  }, [ready, hasSavedLocale, showApp]);

  const onLanguageSelect = (code: Parameters<typeof setLocale>[0]) => {
    setLocale(code).then(() => {
      hideSplashAndShowApp();
    });
  };

  // 準備完了前はカスタムスプラッシュを表示（ネイティブスプラッシュは prevent 済み）
  if (!ready) {
    return <CustomSplashScreen />;
  }

  // 初回起動: 言語未選択 → 言語選択画面（フルスクリーン）
  if (!hasSavedLocale) {
    return (
      <LanguagePickScreen
        title={t('languageSelect.title')}
        onSelect={onLanguageSelect}
      />
    );
  }

  // スプラッシュ表示中（hasSavedLocale だが showApp が false の間）
  if (!showApp) {
    return <CustomSplashScreen />;
  }

  return <OnboardingGate>{children}</OnboardingGate>;
}
