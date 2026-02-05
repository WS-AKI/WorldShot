import React, { createContext, useContext, useState, useCallback } from 'react';

export type PrizeLog = { type: 'SOL' | 'SKR'; amount: number; mode: string; date: string };

type PrizeHistoryContextType = {
  prizeHistory: PrizeLog[];
  addPrize: (log: PrizeLog) => void;
};

const PrizeHistoryContext = createContext<PrizeHistoryContextType | null>(null);

export function PrizeHistoryProvider({ children }: { children: React.ReactNode }) {
  const [prizeHistory, setPrizeHistory] = useState<PrizeLog[]>([]);
  const addPrize = useCallback((log: PrizeLog) => {
    setPrizeHistory(prev => [...prev, log]);
  }, []);
  return (
    <PrizeHistoryContext.Provider value={{ prizeHistory, addPrize }}>
      {children}
    </PrizeHistoryContext.Provider>
  );
}

export function usePrizeHistory() {
  const ctx = useContext(PrizeHistoryContext);
  if (!ctx) throw new Error('usePrizeHistory must be used within PrizeHistoryProvider');
  return ctx;
}
