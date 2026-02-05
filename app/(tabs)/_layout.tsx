import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ADMIN_ADDRESS } from '@/constants/admin';
import { NeonColors } from '@/constants/theme';
import { useWallet } from '@/contexts/wallet-context';

export default function TabLayout() {
  const { walletAddress } = useWallet();
  const isAdmin = walletAddress === ADMIN_ADDRESS;

  useEffect(() => {
    const connectedAddress = walletAddress ?? '(未接続)';
    const matches = walletAddress === ADMIN_ADDRESS;
    console.log('[TabLayout] 接続中ウォレット:', connectedAddress);
    console.log('[TabLayout] 管理者アドレス (ADMIN_ADDRESS):', ADMIN_ADDRESS);
    console.log('[TabLayout] 一致判定 (isAdmin):', matches, '(boolean:', isAdmin, ')');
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
          title: 'My Battle',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="camera.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="judge"
        options={{
          title: 'Judge',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="hammer.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="person.fill" color={color} />,
          tabBarButton: HapticTab,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Admin',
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
