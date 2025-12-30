'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface SystemFrequencyTickerProps {
  frequency?: number;
  isLoading?: boolean;
}

export function SystemFrequencyTicker({
  frequency = 60.0,
  isLoading = false,
}: SystemFrequencyTickerProps) {
  const { deviation, status, color } = useMemo(() => {
    const dev = frequency - 60.0;
    const absDev = Math.abs(dev);

    let status: 'normal' | 'warning' | 'critical' = 'normal';
    let color = 'text-hmi-primary';

    if (absDev >= 0.05) {
      status = 'critical';
      color = 'text-alert-critical';
    } else if (absDev >= 0.02) {
      status = 'warning';
      color = 'text-alert-warning';
    }

    return { deviation: dev, status, color };
  }, [frequency]);

  // Calculate bar position (-100 to +100 range mapped from -0.1 to +0.1 Hz)
  const barPosition = useMemo(() => {
    const normalizedDev = Math.max(-0.1, Math.min(0.1, deviation));
    return (normalizedDev / 0.1) * 50 + 50; // 50% is center
  }, [deviation]);

  if (isLoading) {
    return (
      <div className="cockpit-card p-3">
        <div className="skeleton h-4 w-20 mb-2 rounded" />
        <div className="skeleton h-8 w-24 rounded" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'cockpit-card p-3',
        status === 'critical' && 'alert-critical',
        status === 'warning' && 'alert-warning'
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="data-label">System Frequency</span>
        <span className="text-xs text-hmi-muted">Target: 60.00 Hz</span>
      </div>

      {/* Large Frequency Display */}
      <div className="flex items-baseline gap-1 mb-3">
        <span className={cn('font-data text-kpi-sm tabular-nums', color)}>
          {frequency.toFixed(3)}
        </span>
        <span className="text-sm text-hmi-muted">Hz</span>
      </div>

      {/* Deviation Bar */}
      <div className="relative h-2 bg-cockpit-bg rounded-full overflow-hidden">
        {/* Center marker */}
        <div className="absolute top-0 left-1/2 w-0.5 h-full bg-hmi-muted -translate-x-1/2" />

        {/* Warning zones */}
        <div className="absolute top-0 left-0 w-[10%] h-full bg-alert-critical/20" />
        <div className="absolute top-0 right-0 w-[10%] h-full bg-alert-critical/20" />
        <div className="absolute top-0 left-[10%] w-[10%] h-full bg-alert-warning/20" />
        <div className="absolute top-0 right-[10%] w-[10%] h-full bg-alert-warning/20" />

        {/* Current position indicator */}
        <div
          className={cn(
            'absolute top-0 w-2 h-full rounded-full transition-all duration-300',
            status === 'critical'
              ? 'bg-alert-critical shadow-glow-critical'
              : status === 'warning'
              ? 'bg-alert-warning shadow-glow-warning'
              : 'bg-status-live'
          )}
          style={{ left: `calc(${barPosition}% - 4px)` }}
        />
      </div>

      {/* Scale labels */}
      <div className="flex justify-between mt-1 text-[10px] text-hmi-muted">
        <span>-0.1</span>
        <span>0</span>
        <span>+0.1</span>
      </div>

      {/* Deviation value */}
      {deviation !== 0 && (
        <div className="text-center mt-2">
          <span className={cn('text-xs font-data tabular-nums', color)}>
            {deviation > 0 ? '+' : ''}
            {(deviation * 1000).toFixed(1)} mHz
          </span>
        </div>
      )}
    </div>
  );
}
