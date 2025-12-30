'use client';

import { ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/solid';
import { useState } from 'react';
import { useGAHunter } from '@/hooks/useGridData';
import { cn } from '@/lib/utils';

export function GlobalAlertBanner() {
  const [dismissed, setDismissed] = useState(false);
  const { data: gaData } = useGAHunter();

  // Only show for high/critical alerts
  if (!gaData || dismissed) return null;

  const alertLevel = gaData.alert_level;
  if (alertLevel !== 'high' && alertLevel !== 'critical') return null;

  const isCritical = alertLevel === 'critical';
  const recommendation = gaData.ytd_context?.recommendation;

  return (
    <div
      className={cn(
        'sticky top-0 z-alert px-4 py-3',
        'flex items-center justify-between gap-4',
        'border-b',
        isCritical
          ? 'bg-alert-critical/20 border-alert-critical text-alert-critical animate-pulse-critical'
          : 'bg-alert-warning/20 border-alert-warning text-alert-warning animate-pulse-warning'
      )}
    >
      <div className="flex items-center gap-3">
        <ExclamationTriangleIcon
          className={cn(
            'h-6 w-6 flex-shrink-0',
            isCritical && 'animate-pulse'
          )}
        />
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
          <span className="font-bold uppercase tracking-wider text-sm">
            {isCritical ? 'CRITICAL PEAK ALERT' : 'PEAK WARNING'}
          </span>
          <span className="text-sm opacity-90">
            {recommendation?.message || gaData.message}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {recommendation?.action && (
          <span
            className={cn(
              'hidden md:inline-flex px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider',
              isCritical
                ? 'bg-alert-critical/30 text-white'
                : 'bg-alert-warning/30 text-white'
            )}
          >
            {recommendation.action.replace(/_/g, ' ')}
          </span>
        )}

        <button
          onClick={() => setDismissed(true)}
          className={cn(
            'p-1 rounded-lg transition-colors',
            isCritical
              ? 'hover:bg-alert-critical/30'
              : 'hover:bg-alert-warning/30'
          )}
          aria-label="Dismiss alert"
        >
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
