import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { listClients, getOrganization } from './organization';
import { supabase } from './supabase';
import { currentUser } from './session';
import { readStart, writeStart } from './startCache';

const STORAGE_KEY = 'socialhyve_active_client';
const VIEW_KEY = 'socialhyve_client_view';

const savedOrFirst = (list) => list.find((client) => client.id === localStorage.getItem(STORAGE_KEY)) || list[0] || null;

async function loadAccessibleClients() {
  const clientList = await listClients();
  if (clientList.length) return clientList;

  const { data: { user } } = await currentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('client_members')
    .select('clients(*)')
    .eq('user_id', user.id);
  if (error) throw error;

  return (data || [])
    .map((row) => row.clients)
    .filter(Boolean)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

const ClientContext = createContext(null);

export function ClientProvider({ children }) {
  const userId = useAuth().user?.id;
  const [organization, setOrganization] = useState(null);
  const [clients, setClients] = useState(() => readStart('clients', userId) || []);
  const [activeClient, setActiveClientState] = useState(() => savedOrFirst(clients));
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'all');
  const [loading, setLoading] = useState(!clients.length);

  const refresh = useCallback(async () => {
    const [org, clientList] = await Promise.all([getOrganization(), loadAccessibleClients()]);
    setOrganization(org);
    setClients(clientList);
    writeStart('clients', userId, clientList);

    const next = savedOrFirst(clientList);
    setActiveClientState(next);
    if (next) {
      localStorage.setItem(STORAGE_KEY, next.id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [userId]);

  useEffect(() => {
    refresh().catch(console.error).finally(() => setLoading(false));
  }, [refresh]);

  const showClient = useCallback((client) => {
    setActiveClientState(client);
    if (client) {
      localStorage.setItem(STORAGE_KEY, client.id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  /** The person picked this client themselves. */
  const setActiveClient = useCallback((client) => {
    showClient(client);
    setView('one');
    localStorage.setItem(VIEW_KEY, 'one');
  }, [showClient]);

  /** Home, the board and the calendar show every client until one is picked. */
  const showAllClients = useCallback(() => {
    setView('all');
    localStorage.setItem(VIEW_KEY, 'all');
  }, []);

  /** Follow a post that belongs to another client, without treating it as a switch. */
  const followClient = useCallback((clientId) => {
    if (!clientId || clientId === localStorage.getItem(STORAGE_KEY)) return;
    const match = clients.find((client) => client.id === clientId);
    if (match) showClient(match);
  }, [clients, showClient]);

  return (
    <ClientContext.Provider
      value={{
        organization,
        clients,
        activeClient,
        setActiveClient,
        followClient,
        showAll: clients.length > 1 && view === 'all',
        showAllClients,
        refreshClients: refresh,
        loading,
      }}
    >
      {children}
    </ClientContext.Provider>
  );
}

export function useClient() {
  const ctx = useContext(ClientContext);
  if (!ctx) throw new Error('useClient must be used within ClientProvider');
  return ctx;
}

export function useOptionalClient() {
  return useContext(ClientContext);
}

export function getActiveClientId() {
  return localStorage.getItem(STORAGE_KEY);
}
