'use client';

import { ExclamationTriangleIcon, BellAlertIcon, BoltIcon } from '@heroicons/react/24/solid';
import { cn, formatMW, formatPercent } from '@/lib/utils';
import type { PeakPrediction } from '@/types/grid';

interface Props {
  prediction: PeakPrediction;
}

export function PeakAlert({ prediction }: Props) {
  const { alert_level, peak_probability, message, current_demand_mw, historical_threshold_mw, temperature_c } = prediction;

  // Only show for medium, high, or critical alerts
  if (alert_level === 'low') {
    return null;
  }

  const alertStyles = {
    critical: {
      container: 'bg-red-900/20 border-red-500 text-red-200',
      icon: 'text-red-400',
      badge: 'bg-red-500 text-white',
      pulse: 'animate-pulse'
    },
    high: {
      container: 'bg-yellow-900/20 border-yellow-500 text-yellow-200',
      icon: 'text-yellow-400',
      badge: 'bg-yellow-500 text-black',
      pulse: ''
    },
    medium: {
      container: 'bg-orange-900/20 border-orange-500 text-orange-200',
      icon: 'text-orange-400',
      badge: 'bg-orange-500 text-white',
      pulse: ''
    },
    low: {
      container: '',
      icon: '',
      badge: '',
      pulse: ''
    }
  };

  const style = alertStyles[alert_level];
  const isCritical = alert_level === 'critical';
  const probabilityPercent = Math.round(peak_probability * 100);

  return (
    <div className={cn(
      'p-4 mb-6 rounded-lg border-l-4',
      style.container,
      style.pulse
    )}>
      <div className="flex items-center justify-between flex-wrap gap-4">
        {/* Left: Alert Icon and Message */}
        <div className="flex items-center gap-3">
          <div className={cn('p-2 rounded-full bg-black/20', style.pulse)}>
            {isCritical ? (
              <BellAlertIcon className={cn('h-6 w-6', style.icon)} />
            ) : (
              <ExclamationTriangleIcon className={cn('h-6 w-6', style.icon)} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold">
                Global Adjustment Alert: {alert_level.toUpperCase()}
              </h3>
            </div>
            <p className="text-sm opacity-80 mt-1">
              {message}
            </p>
          </div>
        </div>

        {/* Right: Stats */}
        <div className="flex items-center gap-6">
          {/* Temperature - Primary stat */}
          {temperature_c !== null && temperature_c !== undefined && (
            <div className="text-right">
              <div className="text-2xl font-mono font-bold">
                {temperature_c.toFixed(1)}°C
              </div>
              <div className="text-xs uppercase tracking-wider opacity-70">
                Current Temp
              </div>
            </div>
          )}

          {/* Peak Probability */}
          <div className="text-right">
            <div className="text-2xl font-mono font-bold">
              {probabilityPercent}%
            </div>
            <div className="text-xs uppercase tracking-wider opacity-70">
              Peak Risk
            </div>
          </div>

          {/* Current Load */}
          <div className="text-right hidden sm:block">
            <div className="text-lg font-mono font-bold">
              {formatMW(current_demand_mw)}
            </div>
            <div className="text-xs uppercase tracking-wider opacity-70">
              Load
            </div>
          </div>
        </div>
      </div>

      {/* Action guidance for critical alerts */}
      {isCritical && (
        <div className="mt-4 pt-4 border-t border-red-500/30">
          <div className="flex items-center gap-2 text-sm">
            <BoltIcon className="h-4 w-4 text-red-400" />
            <span className="font-semibold">Recommended Action:</span>
            <span className="opacity-90">
              Class A customers should consider immediate load curtailment to minimize GA exposure.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact badge version for dashboard stat cards
 */
export function PeakAlertBadge({ prediction }: Props) {
  if (prediction.alert_level === 'low') {
    return (
      <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-900/50 text-green-300">
        Normal
      </span>
    );
  }

  const badgeStyles = {
    critical: 'bg-red-500 text-white animate-pulse',
    high: 'bg-yellow-500 text-black',
    medium: 'bg-orange-500 text-white',
    low: 'bg-green-500 text-white'
  };

  return (
    <span className={cn(
      'px-2 py-0.5 rounded text-xs font-bold uppercase',
      badgeStyles[prediction.alert_level]
    )}>
      {prediction.alert_level}
    </span>
  );
}
