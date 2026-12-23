import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getOrganization } from './organization';
import { readStart, writeStart } from './startCache';
import { getWorkspace, invalidateWorkspaceCache } from './workspace';

const WorkspaceContext = createContext(null);

async function loadWorkspaceSnapshot() {
  const org = await getOrganization();
  if (org) {
    return {
      id: org.id,
      name: org.name,
      owner_id: org.owner_id,
      default_timezone: org.default_timezone,
      default_locale: org.default_locale,
    };
  }
  return getWorkspace();
}

export function WorkspaceProvider({ children }) {
  const userId = useAuth().user?.id;
  const [workspace, setWorkspace] = useState(() => readStart('workspace', userId));
  const [loading, setLoading] = useState(!workspace);

  const load = useCallback(async () => {
    const next = await loadWorkspaceSnapshot();
    setWorkspace(next);
    writeStart('workspace', userId, next);
    return next;
  }, [userId]);

  const refreshWorkspace = useCallback(() => {
    invalidateWorkspaceCache();
    return load();
  }, [load]);

  useEffect(() => {
    load().catch(console.error).finally(() => setLoading(false));
  }, [load]);

  return (
    <WorkspaceContext.Provider value={{ workspace, loading, refreshWorkspace }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
