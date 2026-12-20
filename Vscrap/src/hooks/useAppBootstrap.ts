import { useEffect } from 'react';
import { useConnectionStore } from '@/store/connectionStore';
import { useSettingsStore } from '@/store/settingsStore';
import { resolveDefaultApiBaseUrl, setApiUrl } from '@/services/apiConfig';

/**
 * Run once at app root: seed the backend URL from settings (or default)
 * and kick off the first health check so the connection state reflects reality
 * immediately.
 */
export function useAppBootstrap(): void {
  const check = useConnectionStore((state) => state.check);

  useEffect(() => {
    const configured = useSettingsStore.getState().backendUrl || resolveDefaultApiBaseUrl();
    if (configured) {
      setApiUrl(configured);
    }
    void check({ force: true });
  }, [check]);
}
