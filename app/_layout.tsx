import React from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { BgmProvider } from '@/contexts/bgm-context';
import { PrizeHistoryProvider } from '@/contexts/prize-history-context';
import { WalletProvider, useWallet } from '@/contexts/wallet-context';
import { PartnerProvider } from '@/contexts/partner-context';
import { SystemSettingsProvider } from '@/contexts/system-settings-context';
import { LocaleProvider } from '@/contexts/locale-context';
import { NetworkProvider, useNetwork } from '@/contexts/network-context';
import { SolanaNetworkProvider, useSolanaNetwork } from '@/contexts/solana-network-context';
import { AppBootstrap } from '@/components/AppBootstrap';
import { OfflineBanner } from '@/components/OfflineBanner';
import { DevnetBanner } from '@/components/DevnetBanner';
import { DemoModeBanner } from '@/components/DemoModeBanner';
import { IS_DEMO_MODE } from '@/src/config/gameConfig';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastProvider } from '@/components/ui/Toast';

export const unstable_settings = {
  anchor: '(tabs)',
};

function PartnerProviderWithWallet({ children }: { children: React.ReactNode }) {
  const { walletAddress } = useWallet();
  return <PartnerProvider walletAddress={walletAddress}>{children}</PartnerProvider>;
}

function AppContent() {
  const { isConnected } = useNetwork();
  const { isDevnet } = useSolanaNetwork();

  return (
    <View style={{ flex: 1 }}>
      {IS_DEMO_MODE ? <DemoModeBanner /> : isDevnet && <DevnetBanner />}
      {isConnected === false && <OfflineBanner />}
      <Stack
        screenOptions={{
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
            title: 'Modal',
          }}
        />
        <Stack.Screen
          name="cutscene-test"
          options={{ title: '演出テスト' }}
        />
      </Stack>
      <StatusBar style="light" />
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <SolanaNetworkProvider>
          <WalletProvider>
            <PartnerProviderWithWallet>
              <LocaleProvider>
                <NetworkProvider>
                  <AppBootstrap>
                  <BgmProvider>
                  <ToastProvider>
                    <SystemSettingsProvider>
                      <PrizeHistoryProvider>
                        <ErrorBoundary>
                          <AppContent />
                        </ErrorBoundary>
                      </PrizeHistoryProvider>
                    </SystemSettingsProvider>
                  </ToastProvider>
                  </BgmProvider>
                </AppBootstrap>
                </NetworkProvider>
              </LocaleProvider>
            </PartnerProviderWithWallet>
          </WalletProvider>
        </SolanaNetworkProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
