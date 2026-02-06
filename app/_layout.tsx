import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { PrizeHistoryProvider } from '@/contexts/prize-history-context';
import { WalletProvider } from '@/contexts/wallet-context';
import { SystemSettingsProvider } from '@/contexts/system-settings-context';
import { LocaleProvider } from '@/contexts/locale-context';
import { NetworkProvider, useNetwork } from '@/contexts/network-context';
import { SolanaNetworkProvider, useSolanaNetwork } from '@/contexts/solana-network-context';
import { OnboardingGate } from '@/components/OnboardingGate';
import { OfflineBanner } from '@/components/OfflineBanner';
import { DevnetBanner } from '@/components/DevnetBanner';

export const unstable_settings = {
  anchor: '(tabs)',
};

function AppContent() {
  const { isConnected } = useNetwork();
  const { isDevnet } = useSolanaNetwork();

  return (
    <View style={{ flex: 1 }}>
      {isDevnet && <DevnetBanner />}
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
      </Stack>
      <StatusBar style="light" />
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SolanaNetworkProvider>
        <WalletProvider>
          <LocaleProvider>
            <NetworkProvider>
              <OnboardingGate>
                <SystemSettingsProvider>
                  <PrizeHistoryProvider>
                    <AppContent />
                  </PrizeHistoryProvider>
                </SystemSettingsProvider>
              </OnboardingGate>
            </NetworkProvider>
          </LocaleProvider>
        </WalletProvider>
      </SolanaNetworkProvider>
    </ThemeProvider>
  );
}
