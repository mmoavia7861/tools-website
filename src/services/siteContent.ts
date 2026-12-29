import { useEffect, useState } from 'react';
import { PUBLIC_CMS_ENABLED } from './publicCms';
import {
  DEFAULT_TOOLS, DEFAULT_HOME_SETTINGS, mergeCatalogWithDefaults, validateToolCatalog, readHomeSettings,
  type ToolEntry, type HomeSettings
} from '../data/toolCatalog';

/**
 * Public CMS overrides are gated by PUBLIC_CMS_ENABLED (see publicCms.ts).
 * When enabled, Firebase is still imported only AFTER the first paint so
 * the home shell never loads the Auth + Firestore SDK in its critical
 * JavaScript bundle.
 */
export function usePublicToolCatalog(): { tools: ToolEntry[]; loading: boolean; error: boolean } {
  const [tools, setTools] = useState<ToolEntry[]>(DEFAULT_TOOLS);
  const [loading, setLoading] = useState(PUBLIC_CMS_ENABLED);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!PUBLIC_CMS_ENABLED) return;
    let disposed = false;
    let unsubscribe = () => {};
    void import('./firebase').then(({ db, doc, onSnapshot }) => {
      if (disposed) return;
      unsubscribe = onSnapshot(doc(db, 'site_content', 'tool_catalog'), snapshot => {
        if (disposed) return;
        if (snapshot.exists()) {
          const parsed = validateToolCatalog(snapshot.data());
          if (parsed !== null) { setTools(mergeCatalogWithDefaults(parsed)); setError(false); }
          else setError(true);
        } else { setTools(DEFAULT_TOOLS); setError(false); }
        setLoading(false);
      }, () => {
        if (!disposed) { setError(true); setLoading(false); }
      });
    }).catch(() => {
      if (!disposed) { setError(true); setLoading(false); }
    });
    return () => { disposed = true; unsubscribe(); };
  }, []);
  return { tools, loading, error };
}

export function usePublicHomeSettings(): HomeSettings {
  const [settings, setSettings] = useState<HomeSettings>(DEFAULT_HOME_SETTINGS);
  useEffect(() => {
    if (!PUBLIC_CMS_ENABLED) return;
    let disposed = false;
    let unsubscribe = () => {};
    void import('./firebase').then(({ db, doc, onSnapshot }) => {
      if (disposed) return;
      unsubscribe = onSnapshot(doc(db, 'site_content', 'homepage'), snapshot => {
        if (!disposed) setSettings(snapshot.exists()
          ? readHomeSettings(snapshot.data()) : DEFAULT_HOME_SETTINGS);
      }, () => { if (!disposed) setSettings(DEFAULT_HOME_SETTINGS); });
    }).catch(() => { if (!disposed) setSettings(DEFAULT_HOME_SETTINGS); });
    return () => { disposed = true; unsubscribe(); };
  }, []);
  return settings;
}
