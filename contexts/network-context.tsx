import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

type NetworkContextType = {
  isConnected: boolean | null;
};

const NetworkContext = createContext<NetworkContextType>({ isConnected: null });

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const NetInfo = (await import('@react-native-community/netinfo')).default;
        const update = (state: { isConnected: boolean | null }) => {
          if (!cancelled) setIsConnected(state.isConnected);
        };
        NetInfo.fetch().then(update);
        unsubscribeRef.current = NetInfo.addEventListener(update);
      } catch {
        if (!cancelled) setIsConnected(true);
      }
    })();
    return () => {
      cancelled = true;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, []);

  return (
    <NetworkContext.Provider value={{ isConnected }}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork() {
  return useContext(NetworkContext);
}
