import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { CustomSplashScreen } from '@/components/CustomSplashScreen';
import { UsageNoticeModal } from '@/components/UsageNoticeModal';
import { useWallet } from '@/contexts/wallet-context';

const HAS_SEEN_ONBOARDING_KEY = '@worldshot_has_seen_onboarding';

type Props = { children: React.ReactNode };

export function OnboardingGate({ children }: Props) {
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);
  const [showUsageNotice, setShowUsageNotice] = useState(true);
  const { connectWallet } = useWallet();

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(HAS_SEEN_ONBOARDING_KEY).then((value) => {
      if (!cancelled) setShowOnboarding(value !== '1');
    });
    return () => { cancelled = true; };
  }, []);

  const onComplete = async () => {
    await AsyncStorage.setItem(HAS_SEEN_ONBOARDING_KEY, '1');
    setShowOnboarding(false);
  };

  const onUsageAccept = () => {
    setShowUsageNotice(false);
  };

  const handleConnectWallet = async () => {
    await connectWallet();
  };

  if (showOnboarding === null) {
    return <CustomSplashScreen />;
  }
  if (showOnboarding) {
    return (
      <OnboardingScreen
        onComplete={onComplete}
        onConnectWallet={handleConnectWallet}
      />
    );
  }
  return (
    <>
      {children}
      <UsageNoticeModal visible={showUsageNotice} onAccept={onUsageAccept} />
    </>
  );
}
