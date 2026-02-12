import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ADMIN_ADDRESS } from '@/constants/admin';
import { NeonColors } from '@/constants/theme';
import { useLocale } from '@/contexts/locale-context';
import { useWallet } from '@/contexts/wallet-context';

export default function TabLayout() {
  const { walletAddress } = useWallet();
  const { t } = useLocale();
  const isAdmin = walletAddress === ADMIN_ADDRESS;

  useEffect(() => {
    // Admin タブの表示制御用。ログは本番では出さない。
  }, [walletAddress, isAdmin]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: NeonColors.primary,
        tabBarInactiveTintColor: NeonColors.textDim,
        headerShown: false,
        tabBarStyle: { backgroundColor: '#000', borderTopColor: NeonColors.primary },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.myBattle'),
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="camera.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="judge"
        options={{
          title: t('tabs.judge'),
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="hammer.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="person.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="gacha"
        options={{
          title: t('tabs.summon'),
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="sparkles" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: t('tabs.admin'),
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="gearshape.fill" color={color} />,
          href: isAdmin ? '/admin' : null,
        }}
      />
      <Tabs.Screen
        name="team"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="prize-history"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="explore"
        options={{ href: null }}
      />
    </Tabs>
  );
}
