import { createContext, useContext, type ReactNode } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { getSettings, type AppSettings } from '@/services/database';

interface SettingsContextValue {
  settings: AppSettings | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { data, loading, error, refetch } = useAsync<AppSettings | null>(
    () => getSettings(),
    [],
  );
  return (
    <SettingsContext.Provider
      value={{ settings: data, loading, error, refetch }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
