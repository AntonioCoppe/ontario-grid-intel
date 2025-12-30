'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useUserAlerts } from '@/hooks/useGridData';
import { gridApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  XMarkIcon,
  BellIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/solid';

interface AlertsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AlertsPanel({ isOpen, onClose }: AlertsPanelProps) {
  const queryClient = useQueryClient();
  const { data: alerts, isLoading } = useUserAlerts();

  const handleMarkRead = async (alertId: number) => {
    try {
      await gridApi.markAlertRead(alertId);
      queryClient.invalidateQueries({ queryKey: ['userAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['unreadAlertCount'] });
    } catch (error) {
      console.error('Failed to mark alert as read:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await gridApi.markAllAlertsRead();
      queryClient.invalidateQueries({ queryKey: ['userAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['unreadAlertCount'] });
    } catch (error) {
      console.error('Failed to mark all alerts as read:', error);
    }
  };

  const getAlertIcon = (level: string) => {
    switch (level) {
      case 'critical':
      case 'high':
        return <ExclamationTriangleIcon className="h-5 w-5" />;
      default:
        return <InformationCircleIcon className="h-5 w-5" />;
    }
  };

  const getAlertColor = (level: string) => {
    switch (level) {
      case 'critical':
        return 'text-alert-critical bg-alert-critical/10 border-alert-critical';
      case 'high':
        return 'text-alert-warning bg-alert-warning/10 border-alert-warning';
      case 'medium':
        return 'text-yellow-500 bg-yellow-500/10 border-yellow-500';
      default:
        return 'text-hmi-secondary bg-cockpit-elevated border-cockpit-border';
    }
  };

  const formatTime = (timestamp: string | null) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-md bg-cockpit-surface border-l border-cockpit-border shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-cockpit-border">
          <div className="flex items-center gap-2">
            <BellIcon className="h-5 w-5 text-hmi-secondary" />
            <h2 className="text-lg font-semibold text-hmi-primary">Alerts</h2>
          </div>
          <div className="flex items-center gap-2">
            {alerts && alerts.some((a) => !a.is_read) && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-hmi-secondary hover:text-hmi-primary transition-colors"
              >
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-cockpit-elevated transition-colors"
            >
              <XMarkIcon className="h-5 w-5 text-hmi-muted" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-20 w-full rounded-lg" />
              ))}
            </div>
          ) : !alerts || alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center px-4">
              <BellIcon className="h-12 w-12 text-cockpit-border mb-4" />
              <p className="text-hmi-secondary font-medium">No alerts yet</p>
              <p className="text-sm text-hmi-muted mt-1">
                When peak events occur, you'll see alerts here
              </p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={cn(
                    'p-3 rounded-lg border transition-colors',
                    getAlertColor(alert.alert_level),
                    !alert.is_read && 'ring-1 ring-inset ring-current/30'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'flex-shrink-0 p-1 rounded',
                        getAlertColor(alert.alert_level)
                      )}
                    >
                      {getAlertIcon(alert.alert_level)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={cn(
                            'text-xs font-bold uppercase',
                            alert.alert_level === 'critical' && 'text-alert-critical',
                            alert.alert_level === 'high' && 'text-alert-warning',
                            alert.alert_level === 'medium' && 'text-yellow-500',
                            alert.alert_level === 'low' && 'text-hmi-muted'
                          )}
                        >
                          {alert.alert_level} - {(alert.probability * 100).toFixed(0)}% peak risk
                        </span>
                        <span className="text-xs text-hmi-muted flex-shrink-0">
                          {formatTime(alert.timestamp)}
                        </span>
                      </div>
                      <p className="text-sm text-hmi-primary line-clamp-3">
                        {alert.message}
                      </p>
                      {!alert.is_read && (
                        <button
                          onClick={() => handleMarkRead(alert.id)}
                          className="mt-2 text-xs text-hmi-secondary hover:text-hmi-primary flex items-center gap-1 transition-colors"
                        >
                          <CheckIcon className="h-3 w-3" />
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-cockpit-border text-center">
          <p className="text-xs text-hmi-muted">
            Configure alert thresholds in Settings
          </p>
        </div>
      </div>
    </div>
  );
}
