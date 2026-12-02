import { useAsync } from '@/hooks/useAsync';
import { getSettings, type AppSettings } from '@/services/database';

export function useSettings() {
  const { data, loading, error, refetch } = useAsync<AppSettings | null>(
    () => getSettings(),
    [],
  );
  return { settings: data, loading, error, refetch };
}
