import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mail, Plus, Trash2, CheckCircle } from 'lucide-react';
import { accountAPI } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';

interface ConnectedAccount {
  id: string;
  email: string;
  provider: string;
  connected: string;
  status: 'active' | 'error';
}

export default function ConnectEmail() {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastResponse, setLastResponse] = useState<any>(null);
  const fetchedRef = useRef(false);
  const { toast } = useToast();
  const { isAuthenticated } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    // On mount, try to restore from session cache first
    const cached = sessionStorage.getItem('connectedAccountsCache');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        // if cache is recent (5 minutes), use it
        const age = Date.now() - (parsed._ts || 0);
        if (age < 1000 * 60 * 5 && Array.isArray(parsed.data)) {
          setAccounts(parsed.data);
          setIsLoading(false);
          fetchedRef.current = true;
          return;
        }
      } catch (e) {
        // ignore parse errors
      }
    }

    if (!isAuthenticated) {
      // don't attempt to fetch if user is not signed in
      setIsLoading(false);
      return;
    }
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      setIsLoading(true);
      const response = await accountAPI.getConnectedEmails();
      console.debug('connected emails response', response);
      setLastResponse(response.data);
      const listRaw = response.data?.accounts || response.data?.connected_emails || response.data || [];

      // Normalize various possible shapes into ConnectedAccount[]
      const normalized = (Array.isArray(listRaw) ? listRaw : [listRaw]).map((item: any) => ({
        id: item?.id?.toString?.() || item?.email || item?.address || item?.email_address || JSON.stringify(item),
        email: item?.email || item?.address || item?.email_address || item?.account_email || 'unknown',
        provider: item?.provider || item?.type || 'google',
        connected: item?.connected || item?.created_at || item?.connected_at || '',
        status: item?.status || (item?.active ? 'active' : 'error'),
      }));

      const finalAccounts = Array.isArray(normalized) ? normalized : [];
      setAccounts(finalAccounts);
      // cache to sessionStorage with timestamp
      try {
        sessionStorage.setItem('connectedAccountsCache', JSON.stringify({ _ts: Date.now(), data: finalAccounts }));
      } catch (e) {
        /* ignore */
      }
    } catch (error) {
      console.error('Failed to fetch accounts:', error);
      // If unauthorized, prompt sign-in and redirect to landing
      const status = (error as any)?.response?.status;
      if (status === 401 || status === 403) {
        toast({ title: 'Not signed in', description: 'Please sign in via OTP before managing connected accounts' });
        navigate('/');
        return;
      }
      // show no connected accounts on other errors
      setAccounts([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    // force re-fetch and update cache
    fetchedRef.current = true;
    await fetchAccounts();
  };

  const handleConnectAccount = async () => {
    if (!isAuthenticated) {
      toast({ title: 'Sign in required', description: 'Please sign in using OTP before connecting an email account' });
      navigate('/');
      return;
    }
    try {
      const res = await accountAPI.getGoogleAuthUrl();
      const url = res?.data?.url || res?.data?.auth_url || res?.data?.data || res?.data;
      if (!url) throw new Error('Auth URL not returned');
      // Redirect the current window to the auth URL so OAuth completes in same tab
      window.location.href = url;
    } catch (err) {
      console.error('Failed to get Google auth URL', err);
      toast({ title: 'Error', description: 'Failed to initiate Google OAuth', variant: 'destructive' });
    }
  };

  const handleDisconnect = async (accountId: string) => {
    try {
      await accountAPI.disconnectEmail(accountId);
      const next = accounts.filter(acc => acc.id !== accountId);
      setAccounts(next);
      try { sessionStorage.setItem('connectedAccountsCache', JSON.stringify({ _ts: Date.now(), data: next })); } catch (e) { }
      toast({
        title: 'Account Disconnected',
        description: 'Email account has been removed successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to disconnect account',
        variant: 'destructive',
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="p-8 max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Connected Email Accounts</h1>
          <p className="text-muted-foreground">
            Manage your connected email accounts and add new ones
          </p>
        </div>

        <Card className="p-6 mb-6 bg-gradient-primary border-none">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-primary-foreground mb-2">
                Add New Account
              </h3>
              <p className="text-primary-foreground/90">
                Connect your Gmail account to start managing emails
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={handleConnectAccount}
                size="lg"
                variant="secondary"
                className="gap-2"
              >
                <Plus className="h-5 w-5" />
                Connect Gmail
              </Button>
              <Button onClick={handleRefresh} variant="ghost">Refresh</Button>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {isLoading ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">Loading accounts...</p>
            </Card>
          ) : accounts.length === 0 ? (
            <Card className="p-12 text-center">
              <Mail className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No accounts connected</h3>
              <p className="text-muted-foreground mb-6">
                Connect your first email account to get started
              </p>
              <Button onClick={handleConnectAccount} className="gap-2">
                <Plus className="h-4 w-4" />
                Connect Account
              </Button>
              {lastResponse && (
                <div className="mt-6 text-left">
                  <h4 className="text-sm font-medium mb-2">Debug: last response</h4>
                  <pre className="text-xs max-h-40 overflow-auto bg-muted p-2 rounded">{JSON.stringify(lastResponse, null, 2)}</pre>
                </div>
              )}
            </Card>
          ) : (
            accounts.map((account) => (
              <Card key={account.id} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-gradient-primary flex items-center justify-center">
                      <Mail className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-lg">{account.email}</span>
                        {account.status === 'active' && (
                          <CheckCircle className="h-4 w-4 text-success" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Badge variant="outline">{account.provider}</Badge>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDisconnect(account.id)}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Remove
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
