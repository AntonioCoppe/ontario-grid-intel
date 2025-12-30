'use client';

import { useCostTicker, useUserSettings } from '@/hooks/useGridData';
import { cn, formatPrice } from '@/lib/utils';
import {
  CurrencyDollarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  Cog6ToothIcon,
} from '@heroicons/react/24/solid';

interface CostTickerProps {
  onSettingsClick?: () => void;
  compact?: boolean;
}

export function CostTicker({ onSettingsClick, compact = false }: CostTickerProps) {
  const { data: costData, isLoading } = useCostTicker();
  const { data: settings } = useUserSettings();

  if (isLoading) {
    return (
      <div className="cockpit-card">
        <div className="skeleton h-6 w-32 mb-2 rounded" />
        <div className="skeleton h-10 w-40 rounded" />
      </div>
    );
  }

  // Not configured - show setup prompt
  if (!costData?.configured) {
    return (
      <div
        className={cn(
          'cockpit-card cursor-pointer hover:border-hmi-secondary transition-colors',
          compact && 'p-3'
        )}
        onClick={onSettingsClick}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cockpit-elevated flex items-center justify-center">
            <CurrencyDollarIcon className="h-5 w-5 text-hmi-muted" />
          </div>
          <div>
            <div className="text-sm font-medium text-hmi-primary">Set Up Cost Tracking</div>
            <div className="text-xs text-hmi-muted">
              Enter your facility load to see real-time costs
            </div>
          </div>
          <Cog6ToothIcon className="h-5 w-5 text-hmi-muted ml-auto" />
        </div>
      </div>
    );
  }

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'elevated':
        return 'text-alert-warning';
      case 'favorable':
        return 'text-status-live';
      default:
        return 'text-hmi-primary';
    }
  };

  const getStatusBg = (status?: string) => {
    switch (status) {
      case 'elevated':
        return 'bg-alert-warning/10 border-alert-warning';
      case 'favorable':
        return 'bg-status-live/10 border-status-live';
      default:
        return 'bg-cockpit-elevated border-cockpit-border';
    }
  };

  if (compact) {
    return (
      <div
        className={cn(
          'cockpit-card p-3 cursor-pointer hover:border-hmi-secondary transition-colors',
          getStatusBg(costData.cost_status)
        )}
        onClick={onSettingsClick}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CurrencyDollarIcon
              className={cn('h-4 w-4', getStatusColor(costData.cost_status))}
            />
            <span className="text-xs text-hmi-muted">
              {costData.facility_name || 'My Facility'}
            </span>
          </div>
          <div className={cn('font-data text-lg tabular-nums', getStatusColor(costData.cost_status))}>
            ${costData.hourly_cost?.toLocaleString()}/hr
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'cockpit-card cursor-pointer hover:border-hmi-secondary transition-colors',
        getStatusBg(costData.cost_status)
      )}
      onClick={onSettingsClick}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CurrencyDollarIcon className={cn('h-5 w-5', getStatusColor(costData.cost_status))} />
          <h3 className="text-lg font-semibold text-hmi-primary">Real-Time Cost</h3>
        </div>
        <Cog6ToothIcon className="h-5 w-5 text-hmi-muted hover:text-hmi-secondary" />
      </div>

      <div className="space-y-4">
        {/* Facility Info */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-hmi-muted">Facility</span>
          <span className="text-hmi-secondary">
            {costData.facility_name || 'My Facility'} ({costData.facility_load_mw} MW)
          </span>
        </div>

        {/* Main Cost Display - The "Burn Rate" */}
        <div className={cn('p-4 rounded-lg text-center', getStatusBg(costData.cost_status))}>
          <div className="data-label mb-1">Current Burn Rate</div>
          <div className={cn('font-data text-3xl tabular-nums', getStatusColor(costData.cost_status))}>
            ${costData.hourly_cost?.toLocaleString()}
            <span className="text-lg text-hmi-muted">/hour</span>
          </div>
          {costData.price_vs_avg_percent !== undefined && costData.price_vs_avg_percent !== 0 && (
            <div className="flex items-center justify-center gap-1 mt-2">
              {costData.price_vs_avg_percent > 0 ? (
                <>
                  <ArrowTrendingUpIcon className="h-4 w-4 text-alert-warning" />
                  <span className="text-xs text-alert-warning">
                    {costData.price_vs_avg_percent.toFixed(0)}% above avg
                  </span>
                </>
              ) : (
                <>
                  <ArrowTrendingDownIcon className="h-4 w-4 text-status-live" />
                  <span className="text-xs text-status-live">
                    {Math.abs(costData.price_vs_avg_percent).toFixed(0)}% below avg
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Cost Projections */}
        <div className="grid grid-cols-2 gap-3">
          <div className="cockpit-elevated p-3 rounded-lg">
            <div className="data-label mb-1">Daily Estimate</div>
            <div className="font-data text-lg tabular-nums text-hmi-primary">
              ${costData.daily_cost_estimate?.toLocaleString()}
            </div>
          </div>
          <div className="cockpit-elevated p-3 rounded-lg">
            <div className="data-label mb-1">Current Price</div>
            <div className="font-data text-lg tabular-nums text-hmi-primary">
              {formatPrice(costData.current_price_hoep || 0)}
            </div>
          </div>
        </div>

        {/* Status Message */}
        {costData.cost_status === 'elevated' && (
          <div className="text-xs text-alert-warning bg-alert-warning/10 p-2 rounded">
            Prices are elevated. Consider shifting non-essential loads.
          </div>
        )}
        {costData.cost_status === 'favorable' && (
          <div className="text-xs text-status-live bg-status-live/10 p-2 rounded">
            Favorable pricing. Good time for energy-intensive operations.
          </div>
        )}
      </div>
    </div>
  );
}
