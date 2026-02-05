import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { getSystemSettings, updateMaintenanceMode as updateMaintenanceModeApi } from '@/lib/supabase-admin';

type SystemSettingsContextType = {
  isMaintenanceMode: boolean;
  minAppVersion: string;
  loading: boolean;
  refresh: () => Promise<void>;
  setMaintenanceMode: (value: boolean) => Promise<boolean>;
};

const SystemSettingsContext = createContext<SystemSettingsContextType | null>(null);

export function SystemSettingsProvider({ children }: { children: React.ReactNode }) {
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
  const [minAppVersion, setMinAppVersion] = useState('1.0.0');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const row = await getSystemSettings();
    if (row) {
      setIsMaintenanceMode(row.is_maintenance_mode);
      setMinAppVersion(row.min_app_version);
    }
    setLoading(false);
  }, []);

  const setMaintenanceMode = useCallback(async (value: boolean) => {
    const ok = await updateMaintenanceModeApi(value);
    if (ok) setIsMaintenanceMode(value);
    return ok;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <SystemSettingsContext.Provider
      value={{ isMaintenanceMode, minAppVersion, loading, refresh, setMaintenanceMode }}
    >
      {children}
    </SystemSettingsContext.Provider>
  );
}

export function useSystemSettings() {
  const ctx = useContext(SystemSettingsContext);
  if (!ctx) throw new Error('useSystemSettings must be used within SystemSettingsProvider');
  return ctx;
}
