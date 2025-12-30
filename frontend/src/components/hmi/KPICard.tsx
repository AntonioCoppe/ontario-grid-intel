'use client';

import { useMemo } from 'react';
import { ArrowUpIcon, ArrowDownIcon, MinusIcon } from '@heroicons/react/24/solid';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

interface TrendData {
  value: number;
  time?: string;
}

interface KPICardProps {
  label: string;
  value: string | number;
  unit?: string;
  trendData?: TrendData[];
  forecastDelta?: number;
  min24h?: number;
  max24h?: number;
  currentValue?: number;
  trend?: 'up' | 'down' | 'neutral';
  alertLevel?: 'normal' | 'warning' | 'critical';
  isLoading?: boolean;
  accentColor?: string;
  className?: string;
}

function Sparkline({ data, color = '#06b6d4' }: { data: TrendData[]; color?: string }) {
  if (!data || data.length < 2) return null;

  return (
    <div className="sparkline-container">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="sparklineGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.4} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill="url(#sparklineGradient)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ContextBar({
  current,
  min,
  max,
}: {
  current: number;
  min: number;
  max: number;
}) {
  const range = max - min;
  if (range <= 0) return null;

  const position = Math.max(0, Math.min(100, ((current - min) / range) * 100));
  const fillWidth = position;

  return (
    <div className="context-bar mt-3">
      <div className="context-bar__fill" style={{ width: `${fillWidth}%` }} />
      <div className="context-bar__marker" style={{ left: `calc(${position}% - 4px)` }} />
    </div>
  );
}

function DeltaBadge({ delta }: { delta: number }) {
  const isPositive = delta > 0;
  const isNeutral = Math.abs(delta) < 0.5;

  return (
    <span
      className={cn(
        'delta-badge',
        isNeutral
          ? 'delta-badge--neutral'
          : isPositive
          ? 'delta-badge--negative' // Positive delta = demand higher than forecast (bad)
          : 'delta-badge--positive' // Negative delta = demand lower than forecast (good)
      )}
    >
      {isNeutral ? (
        <MinusIcon className="h-3 w-3" />
      ) : isPositive ? (
        <ArrowUpIcon className="h-3 w-3" />
      ) : (
        <ArrowDownIcon className="h-3 w-3" />
      )}
      <span className="font-data tabular-nums">
        {isPositive ? '+' : ''}
        {delta.toFixed(1)}%
      </span>
    </span>
  );
}

function TrendIndicator({ trend }: { trend: 'up' | 'down' | 'neutral' }) {
  if (trend === 'neutral') {
    return <MinusIcon className="h-4 w-4 text-hmi-muted" />;
  }

  return trend === 'up' ? (
    <ArrowUpIcon className="h-4 w-4 text-status-live" />
  ) : (
    <ArrowDownIcon className="h-4 w-4 text-alert-warning" />
  );
}

function LoadingSkeleton() {
  return (
    <div className="kpi-card animate-pulse">
      <div className="skeleton h-4 w-24 mb-3 rounded" />
      <div className="skeleton h-10 w-32 mb-2 rounded" />
      <div className="skeleton h-3 w-20 rounded" />
    </div>
  );
}

export function KPICard({
  label,
  value,
  unit,
  trendData,
  forecastDelta,
  min24h,
  max24h,
  currentValue,
  trend,
  alertLevel = 'normal',
  isLoading = false,
  accentColor = '#06b6d4',
  className,
}: KPICardProps) {
  const computedTrend = useMemo(() => {
    if (trend) return trend;
    if (!trendData || trendData.length < 2) return 'neutral';

    const recent = trendData.slice(-6);
    const first = recent[0]?.value ?? 0;
    const last = recent[recent.length - 1]?.value ?? 0;
    const change = ((last - first) / first) * 100;

    if (Math.abs(change) < 1) return 'neutral';
    return change > 0 ? 'up' : 'down';
  }, [trend, trendData]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  const cardClasses = cn(
    'kpi-card',
    alertLevel === 'critical' && 'alert-critical',
    alertLevel === 'warning' && 'alert-warning',
    className
  );

  return (
    <div className={cardClasses} style={{ '--tw-shadow-color': accentColor } as React.CSSProperties}>
      {/* Sparkline Background */}
      {trendData && trendData.length > 1 && (
        <Sparkline data={trendData} color={accentColor} />
      )}

      {/* Content */}
      <div className="relative z-10">
        {/* Label Row */}
        <div className="flex items-center justify-between mb-2">
          <span className="data-label">{label}</span>
          {forecastDelta !== undefined && <DeltaBadge delta={forecastDelta} />}
        </div>

        {/* Value Row */}
        <div className="flex items-baseline gap-2">
          <span
            className="font-data text-kpi tabular-nums text-hmi-primary"
            data-value
          >
            {value}
          </span>
          {unit && <span className="data-unit">{unit}</span>}
          {computedTrend !== 'neutral' && (
            <TrendIndicator trend={computedTrend} />
          )}
        </div>

        {/* Context Bar (24h Range) */}
        {min24h !== undefined && max24h !== undefined && currentValue !== undefined && (
          <ContextBar current={currentValue} min={min24h} max={max24h} />
        )}

        {/* Sub-label (24h range text) */}
        {min24h !== undefined && max24h !== undefined && (
          <div className="flex justify-between mt-2 text-xs text-hmi-muted">
            <span className="font-data tabular-nums">{min24h.toLocaleString()}</span>
            <span className="text-hmi-secondary">24h Range</span>
            <span className="font-data tabular-nums">{max24h.toLocaleString()}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// Export specialized variants
export function DemandKPICard({
  demand,
  min24h,
  max24h,
  trendData,
  forecastDelta,
  isLoading,
}: {
  demand: number;
  min24h: number;
  max24h: number;
  trendData?: TrendData[];
  forecastDelta?: number;
  isLoading?: boolean;
}) {
  const formatDemand = (mw: number) => {
    if (mw >= 1000) return (mw / 1000).toFixed(1);
    return mw.toFixed(0);
  };

  const unit = demand >= 1000 ? 'GW' : 'MW';

  return (
    <KPICard
      label="Ontario Demand"
      value={formatDemand(demand)}
      unit={unit}
      currentValue={demand}
      min24h={min24h}
      max24h={max24h}
      trendData={trendData}
      forecastDelta={forecastDelta}
      accentColor="#06b6d4"
      isLoading={isLoading}
    />
  );
}

export function PriceKPICard({
  price,
  avg24h,
  min24h,
  max24h,
  trendData,
  isLoading,
}: {
  price: number;
  avg24h: number;
  min24h: number;
  max24h: number;
  trendData?: TrendData[];
  isLoading?: boolean;
}) {
  const alertLevel =
    price > avg24h * 1.5 ? 'warning' : price > avg24h * 2 ? 'critical' : 'normal';

  return (
    <KPICard
      label="Market Price (HOEP)"
      value={`$${price.toFixed(2)}`}
      unit="/MWh"
      currentValue={price}
      min24h={min24h}
      max24h={max24h}
      trendData={trendData}
      alertLevel={alertLevel}
      accentColor={alertLevel === 'normal' ? '#22c55e' : '#f59e0b'}
      isLoading={isLoading}
    />
  );
}
