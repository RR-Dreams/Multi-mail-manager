import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { cn } from '@/lib/utils';
import { EmailList } from '@/components/dashboard/EmailList';
import { EmailPreview } from '@/components/dashboard/EmailPreview';
import { SearchBar } from '@/components/dashboard/SearchBar';
import * as api from '@/services/api';
import { usersAPI } from '@/services/api';
import { useLocation } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { RefreshCw, Mail as MailIcon, Star, Zap } from 'lucide-react';

interface Email {
  id: string;
  subject: string;
  sender: string;
  senderEmail: string;
  preview: string;
  date: string;
  isRead: boolean;
  isStarred: boolean;
  account: string;
}

export default function Dashboard() {
  const [emails, setEmails] = useState<Email[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const location = useLocation();
  const { toast } = useToast();

  type Stats = {
    total_filtered_emails: number;
    unread_emails: number;
    emails_today: number;
    active_filters: number;
    connected_emails: number;
  };
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState<boolean>(true);

  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await usersAPI.getMeStats();
      const data = res?.data || {};
      setStats({
        total_filtered_emails: Number(data.total_filtered_emails) || 0,
        unread_emails: Number(data.unread_emails) || 0,
        emails_today: Number(data.emails_today) || 0,
        active_filters: Number(data.active_filters) || 0,
        connected_emails: Number(data.connected_emails) || 0,
      });
    } catch (err) {
      console.error('Failed to fetch stats', err);
      setStats(null);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    // sync filter with query param ?filter=... and fetch immediately using the URL value to avoid stale state
    const params = new URLSearchParams(location.search);
    const q = params.get('filter');
    if (q) {
      setFilter(q);
      fetchEmails(q);
    } else {
      // No filter param -> explicitly set to 'all' and fetch all emails
      setFilter('all');
      fetchEmails('all');
    }
  }, [location.search]);

  useEffect(() => {
    fetchStats();
  }, [location.search]);

  const fetchEmails = async (activeFilter?: string) => {
    try {
      setIsLoading(true);
      const useFilter = activeFilter ?? filter;

      // read filter_id from URL when in filtered mode
      const params = new URLSearchParams(location.search);
      const filterIdParam = params.get('filter_id');
      const filterId = filterIdParam ? Number(filterIdParam) : undefined;

      if (useFilter === 'filtered') {
        // Call backend filtered emails endpoint
        const resp = await api.emailAPI.listFilteredEmails({ page: 1, page_size: 50, filter_id: filterId });
        const raw = resp.data?.emails || resp.data?.items || resp.data || [];
        const list = Array.isArray(raw)
          ? raw.map((it: any) => ({
              id: String(it.id),
              subject: it.subject || it.title || '(no subject)',
              sender: it.from_name || it.from || it.sender || (it.from_email || '').split('@')[0] || 'Unknown',
              senderEmail: it.from_email || it.sender_email || it.email || '',
              preview: it.preview || it.snippet || it.body_preview || '',
              date: it.received_at || it.date || it.timestamp || '',
              isRead: !!it.is_read,
              isStarred: !!it.is_starred,
              account: it.account || it.connected_email || String(it.account_id || it.connected_email_id || 'filtered'),
            }))
          : [];
    setEmails(list);
    void fetchStats();
    } else {
  const resp = await api.gmailAPI.getAllInboxEmails({ max_results: 20, use_cache: true });
        const raw = resp.data?.emails || resp.data || [];
        const normalize = (item: any) => {
          const id = item.id || item.messageId || item.message_id || `${item.threadId || item.thread_id || Math.random()}`;
          let subject = item.subject || item.payload?.headers?.find((h: any) => h.name === 'Subject')?.value || item.snippet || item.preview || '';
          let from = '';
          let fromEmail = '';
          const fromHeader = item.from || item.payload?.headers?.find((h: any) => h.name === 'From')?.value || '';
          if (fromHeader) {
            const m = fromHeader.match(/^(.*)<([^>]+)>$/);
            if (m) {
              from = m[1].replace(/\"/g, '').trim();
              fromEmail = m[2].trim();
            } else if (fromHeader.includes('@')) {
              fromEmail = fromHeader.trim();
              from = fromEmail.split('@')[0];
            } else {
              from = String(fromHeader).trim();
            }
          }
          const preview = item.snippet || item.preview || item.body || '';
          const dateRaw = item.internalDate || item.date || item.receivedAt || item.internal_date || item.timestamp;
          const date = dateRaw ? new Date(Number(dateRaw)).toLocaleString() : (item.date || '');
          const isRead = !(Array.isArray(item.labelIds) && item.labelIds.includes('UNREAD')) && !!item.is_read !== false ? !!item.is_read : !((item.labelIds || []).includes('UNREAD'));
          const isStarred = (item.labelIds || []).includes('STARRED') || !!item.is_starred;
          const account = item.inbox || item.account || item.connected_email || item.connected_email_id || item.inbox_id || String(item.account || item.connected_email_id || item.inbox_id || 'unknown');
          return {
            id: String(id),
            subject: String(subject || '(no subject)'),
            sender: String(from || fromEmail || 'Unknown'),
            senderEmail: String(fromEmail || ''),
            preview: String(preview || ''),
            date: String(date || ''),
            isRead: !!isRead,
            isStarred: !!isStarred,
            account: String(account),
          } as Email;
        };
        const list = Array.isArray(raw) ? raw.map(normalize) : [];
        setEmails(list);
        void fetchStats();
      }
    } catch (error) {
      console.error('Failed to fetch emails:', error);
      // Do not populate demo data; show empty list and a helpful toast
      setEmails([]);
      toast({
        title: 'Could not load emails',
        description: 'No emails available. Connect accounts or try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };


  const handleEmailClick = (email: Email) => {
    setSelectedEmail(email);
    if (!email.isRead) {
      // Mark as read
      setEmails(emails.map(e => e.id === email.id ? { ...e, isRead: true } : e));
    }
  };

  const handleStarToggle = (emailId: string) => {
    setEmails(emails.map(e => e.id === emailId ? { ...e, isStarred: !e.isStarred } : e));
  };

  const filteredEmails = emails.filter(email => {
    const matchesSearch = email.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.sender.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <DashboardLayout>
  <div className="h-full flex flex-col gap-3 md:gap-4 p-3 md:p-4 overflow-hidden">
        {/* Stats Row */}
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 md:gap-3">
          {[
            { key: 'total_filtered_emails', label: 'Total Filtered', icon: MailIcon },
            { key: 'unread_emails', label: 'Unread', icon: Zap },
            { key: 'emails_today', label: 'Today', icon: RefreshCw },
            { key: 'active_filters', label: 'Active Filters', icon: Star },
            { key: 'connected_emails', label: 'Connected', icon: MailIcon },
          ].map((item, idx) => {
            const Icon = item.icon as any;
            const value = (stats as any)?.[item.key] ?? 0;
            return (
              <div
                key={item.key}
                className="rounded-xl p-3 bg-white/[0.03] backdrop-blur-sm border border-white/10 flex items-center gap-3"
              >
                <div className="h-9 w-9 rounded-lg bg-white/[0.06] flex items-center justify-center">
                  <Icon className="h-5 w-5 text-[#8DEBFF]" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">{item.label}</span>
                  {statsLoading ? (
                    <span className="h-5 w-10 rounded bg-white/10 animate-pulse" />
                  ) : (
                    <span className="text-xl font-semibold tracking-tight">{value}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

  <div className="flex md:flex-row flex-col gap-3 md:gap-4 flex-1 overflow-hidden">
        {/* Middle: Mail list panel */}
          <div className="md:w-96 w-full md:flex md:flex-col bg-[rgba(255,255,255,0.02)] backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden md:h-auto h-[45vh] flex flex-col">

          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onFilterChange={setFilter}
            currentFilter={filter}
          />

          <div className="flex-1 overflow-hidden flex flex-col">
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#00E5FF]" />
              </div>
            ) : (
              <EmailList
                emails={filteredEmails}
                selectedEmail={selectedEmail}
                onEmailClick={handleEmailClick}
                onStarToggle={handleStarToggle}
              />
            )}
          </div>
        </div>

        {/* Right: Preview panel */}
            <div className="flex-1 bg-[rgba(255,255,255,0.02)] backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden md:h-auto h-[55vh]">
          <EmailPreview email={selectedEmail} />
        </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
