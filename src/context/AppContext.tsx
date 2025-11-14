import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { authAPI, accountAPI, filterAPI, usersAPI, gmailAPI, emailAPI } from '@/services/api';

// Shared types for cached entities
type CachedStats = {
  total_filtered_emails: number;
  unread_emails: number;
  emails_today: number;
  active_filters: number;
  connected_emails: number;
};
type CachedEmailItem = {
  id: string;
  subject: string;
  sender: string;
  senderEmail: string;
  preview: string;
  date: string;
  isRead: boolean;
  isStarred: boolean;
  account: string;
};

type CachedMessage = {
  id: string;
  threadId?: string | number;
  raw?: any;
  payload?: any;
  htmlBody?: string;
  textBody?: string;
};

interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
}

interface AppContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (userData: User) => void;
  logout: () => Promise<void>; // changed to match async logout implementation
  setUser: (user: User | null) => void;
  // Cached data + loaders
  stats: CachedStats | null;
  statsLoading: boolean;
  getStats: (opts?: { force?: boolean }) => Promise<CachedStats | null>;

  accounts: any[];
  accountsLoading: boolean;
  getAccounts: (opts?: { force?: boolean }) => Promise<any[]>;

  filters: any[];
  filtersLoading: boolean;
  getFilters: (opts?: { force?: boolean }) => Promise<any[]>;

  // Emails cache helpers
  getEmails: (
    params: { filter?: 'all' | 'filtered'; filter_id?: number; page?: number; page_size?: number },
    opts?: { force?: boolean }
  ) => Promise<CachedEmailItem[]>;
  getCachedEmails: (params: { filter?: 'all' | 'filtered'; filter_id?: number; page?: number; page_size?: number }) => CachedEmailItem[] | undefined;
  // Message (single email) helpers
  getMessage: (connected_email_id: string | number, message_id: string, opts?: { force?: boolean; format?: string }) => Promise<CachedMessage | null>;
  getCachedMessage: (connected_email_id: string | number, message_id: string) => CachedMessage | undefined;
  invalidateMessage: (connected_email_id: string | number, message_id: string) => void;
  invalidateEmails: (params?: { filter?: 'all' | 'filtered'; filter_id?: number }) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // TTLs (ms)
  const STATS_TTL = 60_000;
  const FILTERS_TTL = 60_000;
  const ACCOUNTS_TTL = 60_000;
  const EMAILS_TTL = 45_000;
  const MESSAGES_TTL = 10 * 60_000; // 10 minutes per server caching note

  type CachedStats = {
    total_filtered_emails: number;
    unread_emails: number;
    emails_today: number;
    active_filters: number;
    connected_emails: number;
  };
  type CachedEmailItem = {
    id: string;
    subject: string;
    sender: string;
    senderEmail: string;
    preview: string;
    date: string;
    isRead: boolean;
    isStarred: boolean;
    account: string;
  };

  // Shared cached states
  const [stats, setStats] = useState<CachedStats | null>(null);
  const [statsLoading, setStatsLoading] = useState<boolean>(false);
  const statsTs = useRef<number>(0);

  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountsLoading, setAccountsLoading] = useState<boolean>(false);
  const accountsTs = useRef<number>(0);

  const [filters, setFilters] = useState<any[]>([]);
  const [filtersLoading, setFiltersLoading] = useState<boolean>(false);
  const filtersTs = useRef<number>(0);

  // Emails keyed cache
  const emailsCache = useRef<Map<string, { data: CachedEmailItem[]; ts: number }>>(new Map());
  const messagesCache = useRef<Map<string, { data: CachedMessage; ts: number }>>(new Map());

  const now = () => Date.now();
  const emailKey = (p: { filter?: 'all' | 'filtered'; filter_id?: number; page?: number; page_size?: number }) => {
    const f = p.filter || 'all';
    const id = p.filter_id != null ? `_${p.filter_id}` : '';
    const pg = p.page != null ? `_p${p.page}` : '';
    const ps = p.page_size != null ? `_s${p.page_size}` : '';
    return `emails:${f}${id}${pg}${ps}`;
  };

  // Normalizers
  const normalizeEmail = (item: any): CachedEmailItem => {
    const id = item.id || item.messageId || item.message_id || `${item.threadId || item.thread_id || Math.random()}`;
    let subject = item.subject || item.title || item.payload?.headers?.find((h: any) => h.name === 'Subject')?.value || item.snippet || item.preview || '';
    let from = '';
    let fromEmail = '';
    const fromHeader = item.from || item.from_name || item.payload?.headers?.find((h: any) => h.name === 'From')?.value || '';
    if (fromHeader) {
      const m = String(fromHeader).match(/^(.*)<([^>]+)>$/);
      if (m) {
        from = m[1].replace(/\"/g, '').trim();
        fromEmail = m[2].trim();
      } else if (String(fromHeader).includes('@')) {
        fromEmail = String(fromHeader).trim();
        from = fromEmail.split('@')[0];
      } else {
        from = String(fromHeader).trim();
      }
    }
    const preview = item.preview || item.snippet || item.body_preview || item.body || '';
    const dateRaw = item.received_at || item.date || item.timestamp || item.internalDate || item.receivedAt || item.internal_date;
    const date = typeof dateRaw === 'number' ? new Date(Number(dateRaw)).toLocaleString() : String(dateRaw || '');
    const isRead = !!(item.is_read ?? (!((item.labelIds || []).includes('UNREAD'))));
    const isStarred = !!(item.is_starred ?? ((item.labelIds || []).includes('STARRED')));
    const account = item.account || item.connected_email || item.connected_email_id || item.inbox || item.inbox_id || 'unknown';
    return {
      id: String(id),
      subject: String(subject || '(no subject)'),
      sender: String(item.from_name || from || fromEmail || 'Unknown'),
      senderEmail: String(item.from_email || item.sender_email || fromEmail || ''),
      preview: String(preview || ''),
      date: String(date || ''),
      isRead,
      isStarred,
      account: String(account),
    };
  };

  useEffect(() => {
    // Check if user is authenticated on mount
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('authToken');
        if (token) {
          const response = await authAPI.getCurrentUser();
          setUser(response.data);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('authToken');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Prefetch core data on mount (stats, accounts, filters) using cache guards
  useEffect(() => {
    void getStats();
    void getAccounts();
    void getFilters();
  }, []);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      localStorage.removeItem('authToken');
      setUser(null);
      window.location.href = '/';
    }
  };

  // Cache-backed fetchers
  const getStats: AppContextType['getStats'] = async (opts) => {
    const force = !!opts?.force;
    const fresh = now() - statsTs.current < STATS_TTL;
    if (!force && fresh && stats) return stats;
    try {
      setStatsLoading(true);
      const res = await usersAPI.getMeStats();
      const d = res?.data || {};
      const s = {
        total_filtered_emails: Number(d.total_filtered_emails) || 0,
        unread_emails: Number(d.unread_emails) || 0,
        emails_today: Number(d.emails_today) || 0,
        active_filters: Number(d.active_filters) || 0,
        connected_emails: Number(d.connected_emails) || 0,
  } as CachedStats;
      setStats(s);
      statsTs.current = now();
      return s;
    } catch (e) {
      console.error('getStats failed', e);
      if (!stats) setStats(null);
      return stats;
    } finally {
      setStatsLoading(false);
    }
  };

  const getAccounts: AppContextType['getAccounts'] = async (opts) => {
    const force = !!opts?.force;
    const fresh = now() - accountsTs.current < ACCOUNTS_TTL;
    if (!force && fresh && accounts.length) return accounts;
    try {
      setAccountsLoading(true);
      const resp = await accountAPI.getConnectedEmails();
      const raw = resp.data?.accounts || resp.data || [];
      const list = Array.isArray(raw) ? raw : [];
      setAccounts(list);
      accountsTs.current = now();
      return list;
    } catch (e) {
      console.error('getAccounts failed', e);
      setAccounts([]);
      return [];
    } finally {
      setAccountsLoading(false);
    }
  };

  const getFilters: AppContextType['getFilters'] = async (opts) => {
    const force = !!opts?.force;
    const fresh = now() - filtersTs.current < FILTERS_TTL;
    if (!force && fresh && filters.length) return filters;
    try {
      setFiltersLoading(true);
      const r = await filterAPI.getFilters();
      const raw = r?.data?.filters || r?.data || [];
      const list = Array.isArray(raw) ? raw : [];
      setFilters(list);
      filtersTs.current = now();
      return list;
    } catch (e) {
      console.error('getFilters failed', e);
      setFilters([]);
      return [];
    } finally {
      setFiltersLoading(false);
    }
  };

  const getCachedEmails: AppContextType['getCachedEmails'] = (params) => {
    const key = emailKey(params);
    const entry = emailsCache.current.get(key);
    if (entry && now() - entry.ts < EMAILS_TTL) return entry.data;
    return undefined;
  };

  const messageKey = (connected_email_id: string | number, message_id: string) => `msg:${connected_email_id}:${message_id}`;

  const getCachedMessage = (connected_email_id: string | number, message_id: string) => {
    const key = messageKey(connected_email_id, message_id);
    const entry = messagesCache.current.get(key);
    if (entry && now() - entry.ts < MESSAGES_TTL) return entry.data;
    return undefined;
  };

  /**
   * Fetch a single Gmail message. On the first request (no cached entry) we request fresh data
   * from the backend with use_cache=false to bypass server-side Redis cache. Subsequent calls
   * will use the cached value and request use_cache=true by default.
   * Pass opts.force=true to bypass client cache and force a fresh fetch (and update cache).
   */
  const getMessage = async (
    connected_email_id: string | number,
    message_id: string,
    opts?: { force?: boolean; format?: string }
  ): Promise<CachedMessage | null> => {
    const key = messageKey(connected_email_id, message_id);
    const cached = messagesCache.current.get(key);
    const force = !!opts?.force;

    // If we have fresh client cache and not forced, return it
    if (!force && cached && now() - cached.ts < MESSAGES_TTL) return cached.data;

    try {
      // If there was never a cached entry, ask backend to bypass its cache
      const use_cache = cached ? true : false;
      // If force is requested, bypass server cache as well
      const serverUseCache = force ? false : use_cache;
      const resp = await gmailAPI.getMessageById(connected_email_id, message_id, { format: opts?.format || 'full', use_cache: serverUseCache });
      const raw = resp?.data || {};
      const msg: CachedMessage = {
        id: raw.id || message_id,
        threadId: raw.threadId || raw.thread_id || raw.thread || undefined,
        raw,
        payload: raw.payload || raw,
        htmlBody: raw.html || raw.payload?.body || raw.body || raw.htmlBody || undefined,
        textBody: raw.text || raw.plainText || undefined,
      };
      messagesCache.current.set(key, { data: msg, ts: now() });
      return msg;
    } catch (e) {
      console.error('getMessage failed', e);
      // return cached if available even on error
      return cached?.data || null;
    }
  };

  const invalidateMessage = (connected_email_id: string | number, message_id: string) => {
    const key = messageKey(connected_email_id, message_id);
    messagesCache.current.delete(key);
  };

  const invalidateEmails = (params?: { filter?: 'all' | 'filtered'; filter_id?: number }) => {
    if (!params) {
      emailsCache.current.clear();
      return;
    }
    const key = emailKey({ filter: params.filter ?? 'all', filter_id: params.filter_id, page: undefined, page_size: undefined });
    for (const k of Array.from(emailsCache.current.keys())) {
      if (k === key || k.startsWith(key)) emailsCache.current.delete(k);
    }
  };

  const getEmails: AppContextType['getEmails'] = async (params, opts) => {
    const key = emailKey(params);
    const force = !!opts?.force;
    const entry = emailsCache.current.get(key);
    if (!force && entry && now() - entry.ts < EMAILS_TTL) {
      return entry.data;
    }

    const f = params.filter || 'all';
    try {
      if (f === 'filtered') {
        const resp = await emailAPI.listFilteredEmails({
          page: params.page ?? 1,
          page_size: params.page_size ?? 50,
          filter_id: params.filter_id,
        });
        const raw = resp.data?.emails || resp.data?.items || resp.data || [];
        const list = Array.isArray(raw) ? raw.map(normalizeEmail) : [];
        emailsCache.current.set(key, { data: list, ts: now() });
        return list;
      } else {
        const resp = await gmailAPI.getAllInboxEmails({ max_results: 20, use_cache: true });
        const raw = resp.data?.emails || resp.data || [];
        const list = Array.isArray(raw) ? raw.map(normalizeEmail) : [];
        emailsCache.current.set(key, { data: list, ts: now() });
        return list;
      }
    } catch (e) {
      console.error('getEmails failed', e);
      // Keep previous cache if any
      return entry?.data || [];
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        setUser,
        // cache data
        stats,
        statsLoading,
        getStats,
        accounts,
        accountsLoading,
        getAccounts,
        filters,
        filtersLoading,
        getFilters,
        getEmails,
        getCachedEmails,
        // message helpers
        getMessage,
        getCachedMessage,
        invalidateMessage, // added to provider value
        invalidateEmails,  // added to provider value
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
};
