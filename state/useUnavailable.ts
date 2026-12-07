import { useEffect, useState } from 'react';
import { unavailableProfiles } from '@/services/discovery';

/**
 * Of these saved or invited profiles, the ones that paused or married since (id → first name), so lists can show
 * "No longer available" in their place. Empty while loading.
 */
export function useUnavailable(ids: string[]): Record<string, string> {
  const key = [...new Set(ids)].sort().join(',');
  const [loaded, setLoaded] = useState<{ key: string; byId: Record<string, string> } | null>(null);

  useEffect(() => {
    let live = true;
    unavailableProfiles(key ? key.split(',') : []).then((gone) => {
      if (live) setLoaded({ key, byId: Object.fromEntries(gone.map((g) => [g.id, g.name])) });
    });
    return () => {
      live = false;
    };
  }, [key]);

  return loaded?.key === key ? loaded.byId : {};
}
