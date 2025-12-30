'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Squares2X2Icon,
  CurrencyDollarIcon,
  BoltIcon,
  ArrowsRightLeftIcon,
  ExclamationTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SignalIcon,
  ClockIcon,
  BellIcon,
  Cog6ToothIcon,
} from '@heroicons/react/24/solid';
import { useDataHealth, useUnreadAlertCount } from '@/hooks/useGridData';
import { cn } from '@/lib/utils';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const navigation: NavItem[] = [
  { name: 'Cockpit', href: '/', icon: Squares2X2Icon },
  { name: 'Markets', href: '/markets', icon: CurrencyDollarIcon },
  { name: 'Supply', href: '/supply', icon: BoltIcon },
  { name: 'Transmission', href: '/transmission', icon: ArrowsRightLeftIcon },
  { name: 'GA Hunter', href: '/ga-hunter', icon: ExclamationTriangleIcon, badge: 'LIVE' },
];

function SystemClock() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!time) return null;

  const formatTime = (date: Date, tz: string, label: string) => {
    const timeStr = date.toLocaleTimeString('en-CA', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return (
      <div className="flex items-center justify-between">
        <span className="text-hmi-muted text-xs">{label}</span>
        <span className="font-data text-sm tabular-nums text-hmi-primary">{timeStr}</span>
      </div>
    );
  };

  return (
    <div className="space-y-1">
      {formatTime(time, 'America/Toronto', 'EST')}
      {formatTime(time, 'UTC', 'UTC')}
    </div>
  );
}

function ConnectionStatus() {
  const { data: health, isError } = useDataHealth();

  const getStatusClass = () => {
    if (isError) return 'status-dot--critical';
    if (!health) return 'status-dot--normal';
    switch (health.status) {
      case 'healthy':
        return 'status-dot--live';
      case 'degraded':
        return 'status-dot--warning';
      case 'critical':
        return 'status-dot--critical';
      default:
        return 'status-dot--normal';
    }
  };

  const getStatusText = () => {
    if (isError) return 'Disconnected';
    if (!health) return 'Connecting...';
    switch (health.status) {
      case 'healthy':
        return 'Connected';
      case 'degraded':
        return 'Degraded';
      case 'critical':
        return 'Critical';
      default:
        return 'Unknown';
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className={cn('status-dot', getStatusClass())} />
      <span className="text-xs text-hmi-secondary">{getStatusText()}</span>
    </div>
  );
}

interface SidebarProps {
  defaultCollapsed?: boolean;
  onSettingsClick?: () => void;
  onAlertsClick?: () => void;
}

export function Sidebar({ defaultCollapsed = false, onSettingsClick, onAlertsClick }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const pathname = usePathname();
  const { data: alertCount } = useUnreadAlertCount();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 h-screen z-sidebar',
        'bg-cockpit-surface border-r border-cockpit-border',
        'flex flex-col transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header / Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-cockpit-border">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <BoltIcon className="h-6 w-6 text-status-live" />
            <div>
              <h1 className="text-sm font-bold text-hmi-primary">Ontario Grid</h1>
              <p className="text-[10px] text-hmi-muted uppercase tracking-widest">Intelligence</p>
            </div>
          </div>
        )}
        {collapsed && <BoltIcon className="h-6 w-6 text-status-live mx-auto" />}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            'p-1.5 rounded-lg hover:bg-cockpit-elevated transition-colors',
            'text-hmi-muted hover:text-hmi-primary',
            collapsed && 'mx-auto mt-2'
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRightIcon className="h-4 w-4" />
          ) : (
            <ChevronLeftIcon className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 overflow-y-auto scrollbar-hide">
        <ul className="space-y-1">
          {navigation.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.name}>
                <Link
                  href={item.href}
                  className={cn(
                    'nav-item',
                    active && 'nav-item--active',
                    collapsed && 'justify-center px-2'
                  )}
                  title={collapsed ? item.name : undefined}
                >
                  <item.icon
                    className={cn(
                      'h-5 w-5 flex-shrink-0',
                      active ? 'text-status-live' : 'text-hmi-muted'
                    )}
                  />
                  {!collapsed && (
                    <>
                      <span className="flex-1">{item.name}</span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-alert-critical/20 text-alert-critical">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Quick Actions (Alerts & Settings) */}
      <div className={cn(
        'border-t border-cockpit-border py-2 px-2',
        collapsed && 'px-1'
      )}>
        <div className={cn('flex', collapsed ? 'flex-col items-center gap-1' : 'gap-1')}>
          {/* Alerts Button */}
          <button
            onClick={onAlertsClick}
            className={cn(
              'relative p-2 rounded-lg transition-colors',
              'text-hmi-muted hover:text-hmi-primary hover:bg-cockpit-elevated',
              !collapsed && 'flex-1 flex items-center gap-2'
            )}
            title="Alerts"
          >
            <BellIcon className="h-5 w-5" />
            {!collapsed && <span className="text-sm">Alerts</span>}
            {alertCount?.unread_count && alertCount.unread_count > 0 && (
              <span className={cn(
                'absolute bg-alert-critical text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center',
                collapsed ? '-top-0.5 -right-0.5' : 'top-1 right-1'
              )}>
                {alertCount.unread_count > 9 ? '9+' : alertCount.unread_count}
              </span>
            )}
          </button>

          {/* Settings Button */}
          <button
            onClick={onSettingsClick}
            className={cn(
              'p-2 rounded-lg transition-colors',
              'text-hmi-muted hover:text-hmi-primary hover:bg-cockpit-elevated',
              !collapsed && 'flex-1 flex items-center gap-2'
            )}
            title="Settings"
          >
            <Cog6ToothIcon className="h-5 w-5" />
            {!collapsed && <span className="text-sm">Settings</span>}
          </button>
        </div>
      </div>

      {/* System Status Footer */}
      <div className={cn(
        'border-t border-cockpit-border p-4',
        collapsed && 'p-2'
      )}>
        {!collapsed ? (
          <div className="space-y-4">
            {/* Connection Status */}
            <div className="flex items-center gap-2">
              <SignalIcon className="h-4 w-4 text-hmi-muted" />
              <ConnectionStatus />
            </div>

            {/* System Clock */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 text-hmi-muted" />
                <span className="text-xs text-hmi-muted uppercase tracking-wider">System Time</span>
              </div>
              <SystemClock />
            </div>

            {/* Data Source */}
            <div className="text-[10px] text-hmi-muted text-center pt-2 border-t border-cockpit-border">
              IESO Real-Time Data
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <ConnectionStatus />
          </div>
        )}
      </div>
    </aside>
  );
}
