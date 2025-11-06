import { Mail, Inbox, Star, Filter, Settings, LogOut } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

const navItems = [
  { icon: Mail, label: 'Connected Emails', path: '/connect-email' },
  { icon: Inbox, label: 'All Mails', path: '/dashboard' },
  { icon: Filter, label: 'Filtered Emails', path: '/dashboard?filter=filtered' },
  { icon: Settings, label: 'Filters', path: '/settings' },
];

export const Sidebar = () => {
  const { logout } = useApp();
  const location = useLocation();

  const pathname = location.pathname;
  const searchParams = new URLSearchParams(location.search);
  const currentFilter = searchParams.get('filter');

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
    <aside className="w-64 border-r border-sidebar-border bg-sidebar flex flex-col">
      <div className="p-6">
        <h2 className="text-lg font-bold bg-gradient-primary bg-clip-text text-transparent">
          Mail Manager
        </h2>
      </div>

      <nav className="flex-1 px-3">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={() =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200',
                    'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    isItemActive(item.path)
                      ? 'bg-sidebar-accent text-sidebar-primary font-medium'
                      : 'text-sidebar-foreground'
                  )
                }
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-destructive transition-all duration-200"
        >
          <LogOut className="h-5 w-5" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};
