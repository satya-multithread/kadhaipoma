import { useEffect, useState } from 'react';
import { getMatch } from '@/services/discovery';
import type { MatchProfile } from '@/types/domain';
import { useSession } from './session';

/**
 * The other families' profiles for a list of ids, as seen by the profile the user is acting for (name, age,
 * porutham...). null while loading. Used by the Invites and Notifications screens.
 */
export function useMatchProfiles(ids: string[]): Record<string, MatchProfile> | null {
  const { activeProfile: viewer } = useSession();
  const key = [...new Set(ids)].sort().join(',');
  const [loaded, setLoaded] = useState<{ key: string; byId: Record<string, MatchProfile> } | null>(null);

  useEffect(() => {
    if (!viewer) return;
    let live = true;
    const wanted = key ? key.split(',') : [];
    Promise.all(wanted.map((id) => getMatch(viewer, id))).then((found) => {
      if (!live) return;
      const byId: Record<string, MatchProfile> = {};
      found.forEach((m) => {
        if (m) byId[m.id] = m;
      });
      setLoaded({ key, byId });
    });
    return () => {
      live = false;
    };
  }, [viewer, key]);

  return loaded?.key === key ? loaded.byId : null;
}
