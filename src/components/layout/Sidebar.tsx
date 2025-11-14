import { Mail, Inbox, Star, Filter, Settings, LogOut, User as UserIcon } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { useEffect, useState } from 'react';
import { accountAPI, filterAPI } from '@/services/api';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

const navItems = [
	{ icon: Mail, label: 'Connected Emails', path: '/connect-email' },
	{ icon: Inbox, label: 'Inbox', path: '/dashboard' },
	{ icon: Filter, label: 'Filtered', path: '/dashboard?filter=filtered' },
	{ icon: Star, label: 'Starred', path: '/dashboard?filter=starred' },
	{ icon: Settings, label: 'Filters', path: '/settings' },
];

export const Sidebar = () => {
	const { logout, user } = useApp();
	const location = useLocation();
	const navigate = useNavigate();
	const { toast } = useToast();

	const [connectLoading, setConnectLoading] = useState(false);

	const pathname = location.pathname;
	const searchParams = new URLSearchParams(location.search);
	const currentFilter = searchParams.get('filter');

		const [accounts, setAccounts] = useState<any[]>([]);
		const [loadingAccounts, setLoadingAccounts] = useState(false);
		const [filters, setFilters] = useState<any[]>([]);
		const [loadingFilters, setLoadingFilters] = useState(false);

		useEffect(() => {
			let mounted = true;
			const load = async () => {
				setLoadingAccounts(true);
				try {
					const resp = await accountAPI.getConnectedEmails();
					if (!mounted) return;
					const raw = resp.data?.accounts || resp.data || [];
					setAccounts(Array.isArray(raw) ? raw : []);
				} catch (e) {
					setAccounts([]);
				} finally {
					if (mounted) setLoadingAccounts(false);
				}
			};
			const loadFilters = async () => {
				setLoadingFilters(true);
				try {
					const r = await filterAPI.getFilters();
					const raw = r?.data?.filters || r?.data || [];
					if (mounted) setFilters(Array.isArray(raw) ? raw : []);
				} catch (e) {
					if (mounted) setFilters([]);
				} finally {
					if (mounted) setLoadingFilters(false);
				}
			};
			load();
			loadFilters();
			return () => { mounted = false; };
		}, []);

		// Refresh filters when the location changes, so badge counts stay up-to-date
		useEffect(() => {
			let alive = true;
			const refresh = async () => {
				setLoadingFilters(true);
				try {
					const r = await filterAPI.getFilters();
					const raw = r?.data?.filters || r?.data || [];
					if (alive) setFilters(Array.isArray(raw) ? raw : []);
				} catch {
					if (alive) setFilters([]);
				} finally {
					if (alive) setLoadingFilters(false);
				}
			};
			refresh();
			return () => { alive = false; };
		}, [location.pathname, location.search]);

	const isItemActive = (itemPath: string) => {
		// Special handling for dashboard vs filtered-dashboard
		if (itemPath.startsWith('/dashboard')) {
			// Filtered emails item contains a query string
			if (itemPath.includes('?filter=filtered')) {
				return pathname === '/dashboard' && currentFilter === 'filtered';
			}
			// All mails - active when on /dashboard and no filter query
			return pathname === '/dashboard' && !currentFilter;
		}
		// default exact match for other paths
		return pathname === itemPath;
	};

	return (
		<aside className="w-64 h-full border-r border-sidebar-border bg-sidebar flex flex-col p-4 space-y-4 overflow-y-auto">
			{/* Brand */}
			<div className="flex items-center justify-start px-2">
				<div className="flex items-center gap-2">
					<Mail className="h-5 w-5 text-[#00E5FF]" />
					<span className="text-sm font-semibold text-foreground">EmailFilter Pro</span>
				</div>
			</div>

			{/* Profile card — show fetched user phone only; no image or name per request */}
			<div className="mx-2 p-3 rounded-lg bg-[rgba(255,255,255,0.02)] border border-white/10">
				<div className="flex items-center gap-3">
					<div className="h-10 w-10 rounded-full flex items-center justify-center bg-[rgba(255,255,255,0.01)]">
						<UserIcon className="h-5 w-5 text-muted-foreground" />
					</div>
					<div className="flex-1">
						<div className="text-xs text-muted-foreground">{(user as any)?.phone_number ? (user as any).phone_number : (user as any)?.phone ? (user as any).phone : 'No phone number'}</div>
					</div>
				</div>
			</div>

			{/* Separator */}
			<div className="mx-2">
				<div className="h-px w-full bg-white/10" />
			</div>

			{/* Connect account box */}
			<div className="mx-2 p-3 rounded-lg border-2 border-dashed border-[rgba(255,255,255,0.04)] text-center hover:bg-[rgba(255,255,255,0.01)]">
				<div className="text-sm text-muted-foreground mb-2">Connect Gmail account</div>
				<div className="flex justify-center">
					<button
						onClick={async () => {
							if (connectLoading) return;
							setConnectLoading(true);
							const prevCount = accounts.length;
							try {
								const resp = await accountAPI.getGoogleAuthUrl();
								const url = resp.data?.url || resp.data?.auth_url || resp.data?.redirect || resp.data;
								if (typeof url === 'string' && url.length) {
									// open OAuth popup
									const width = 600;
									const height = 700;
									const left = window.screenX + (window.outerWidth - width) / 2;
									const top = window.screenY + (window.outerHeight - height) / 2;
									const popup = window.open(url, 'connect_popup', `width=${width},height=${height},left=${left},top=${top}`);

									if (!popup) {
										toast({ title: 'Popup blocked', description: 'Please allow popups to connect an account', variant: 'destructive' });
										return;
									}

									// Poll for popup closed
									const interval = window.setInterval(async () => {
										if (popup.closed) {
											window.clearInterval(interval);
											// fetch latest accounts
											try {
												const r2 = await accountAPI.getConnectedEmails();
												const raw = r2.data?.accounts || r2.data || [];
												const newAccounts = Array.isArray(raw) ? raw : [];
												setAccounts(newAccounts);
												if (newAccounts.length > prevCount) {
													toast({ title: 'Connected', description: 'Account connected successfully', variant: 'default' });
													navigate('/connect-email');
													// refresh the page to ensure connect-email shows updated data
													setTimeout(() => window.location.reload(), 300);
												} else {
													// navigate to connect page anyway so user can see status
													toast({ title: 'No new account', description: 'No new account detected. Check connected accounts page.', variant: 'default' });
													navigate('/connect-email');
												}
											} catch (e) {
												toast({ title: 'Error', description: 'Could not refresh connected accounts', variant: 'destructive' });
												navigate('/connect-email');
											} finally {
												setConnectLoading(false);
											}
										}
									}, 1000);
								} else {
									toast({ title: 'Error', description: 'Could not get auth URL', variant: 'destructive' });
									setConnectLoading(false);
								}
							} catch (err: any) {
								console.error('Connect failed', err);
								const status = err?.response?.status;
								if (status === 401 || status === 403) {
									toast({ title: 'Not authenticated', description: 'Please sign in to connect an account', variant: 'destructive' });
								} else {
									toast({ title: 'Error', description: 'Failed to initiate connect flow', variant: 'destructive' });
								}
								setConnectLoading(false);
							}
						}}
						className="px-3 py-1 rounded-md bg-[rgba(0,229,255,0.06)] text-[#00E5FF] text-sm flex items-center gap-2"
						disabled={connectLoading}
					>
						{connectLoading ? <Loader2 className="h-4 w-4 animate-spin text-[#00E5FF]" /> : '+'}
						<span>Connect</span>
					</button>
				</div>
			</div>
      			<div className="mx-2">
				<div className="h-px w-full bg-white/10" />
			</div>

			{/* Navigation */}
			<nav className="px-2">
				<h4 className="text-xs text-muted-foreground uppercase mb-2">Navigation</h4>
				<ul className="space-y-1">
					{navItems.map((item) => (
						<li key={item.path}>
							<NavLink
								to={item.path}
								className={() =>
									cn(
										'flex items-center gap-3 px-3 py-2 rounded-md transition-all duration-150 border border-transparent hover:border-white/10',
										isItemActive(item.path)
											? 'bg-[#0B4350] text-[#00E5FF] font-medium border-white/10'
											: 'text-sidebar-foreground hover:bg-[rgba(255,255,255,0.01)]'
									)
								}
							>
								<item.icon className="h-4 w-4" />
								<span className="text-sm">{item.label}</span>
							</NavLink>
						</li>
					))}
				</ul>
			</nav>

			{/* Separator */}
			<div className="mx-2 my-2">
				<div className="h-px w-full bg-white/10" />
			</div>

			{/* Filters / Rules */}
					<div className="px-2">
						<div className="flex items-center justify-between mb-2">
							<div className="text-xs text-muted-foreground uppercase">Active rules</div>
							<button className="text-sm text-[#00E5FF] px-2 py-1 rounded-md" onClick={() => navigate('/settings')}>+ New</button>
						</div>

						<div className="space-y-2">
							{loadingFilters ? (
								<div className="flex items-center justify-center py-2"><Loader2 className="h-4 w-4 animate-spin text-[#00E5FF]" /></div>
							) : filters.length ? (
								filters.map((f: any) => {
									const count = f.emails_count ?? f.email_count ?? f.count ?? f.stats?.matched ?? 0;
									const name = f.name || f.filter_name || 'Untitled';
									const id = f.id ?? f.filter_id;
									return (
										<button
											key={String(id || name)}
											onClick={() => {
												if (id != null) {
													navigate(`/dashboard?filter=filtered&filter_id=${id}`);
												}
											}}
											className="w-full text-left flex items-center justify-between px-2 py-1 rounded-md border border-transparent hover:border-white/10 hover:bg-[rgba(255,255,255,0.02)] focus:outline-none focus:border-white/15"
										>
											<div className="flex items-center gap-2 text-sm">
												<Filter className="h-4 w-4" />
												<span className="truncate max-w-[140px]" title={name}>{name}</span>
											</div>
											<Badge className="text-xs">{count}</Badge>
										</button>
									);
								})
							) : (
								<div className="text-xs text-muted-foreground px-2 py-1">No filters yet</div>
							)}
						</div>
					</div>
          			<div className="mx-2">
				<div className="h-px w-full bg-white/10" />
			</div>
			{/* Settings */}
			<div className="mt-auto px-2">
				<div className="text-xs text-muted-foreground uppercase mb-2">Settings</div>
				<div className="space-y-1">
					<NavLink to="/settings" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-[rgba(255,255,255,0.01)]">Preferences</NavLink>
					<NavLink to="/settings" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-[rgba(255,255,255,0.01)]">Security</NavLink>
				</div>
				<div className="pt-3">
					<button
						onClick={logout}
						className="flex items-center gap-3 px-3 py-2 rounded-md w-full text-sidebar-foreground hover:bg-[rgba(255,255,255,0.01)] transition-all duration-200"
					>
						<LogOut className="h-4 w-4" />
						<span>Logout</span>
					</button>
				</div>
			</div>
		</aside>
	);
};
