'use client';

import { useMemo } from 'react';
import { useGAHunter } from '@/hooks/useGridData';
import { cn, formatMW } from '@/lib/utils';
import {
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  BoltIcon,
} from '@heroicons/react/24/solid';

interface GaugeProps {
  probability: number;
  size?: number;
  strokeWidth?: number;
}

function ProbabilityGauge({ probability, size = 200, strokeWidth = 12 }: GaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * Math.PI; // Semi-circle
  const offset = circumference - (probability / 100) * circumference;

  const getGaugeClass = () => {
    if (probability >= 80) return 'gauge-fill--high';
    if (probability >= 50) return 'gauge-fill--medium';
    return 'gauge-fill--low';
  };

  const getGaugeColor = () => {
    if (probability >= 80) return '#ef4444';
    if (probability >= 50) return '#f59e0b';
    return '#64748b';
  };

  return (
    <div className="gauge-container flex flex-col items-center">
      <svg width={size} height={size / 2 + 20} className="overflow-visible">
        {/* Background Track */}
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          className="gauge-track"
          strokeWidth={strokeWidth}
        />

        {/* Filled Arc */}
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          className={cn('gauge-fill', getGaugeClass())}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transformOrigin: `${size / 2}px ${size / 2}px`,
          }}
        />

        {/* Center Value */}
        <text
          x={size / 2}
          y={size / 2 - 10}
          textAnchor="middle"
          dominantBaseline="middle"
          className="font-data text-kpi tabular-nums"
          fill="var(--hmi-primary)"
        >
          {probability.toFixed(0)}%
        </text>

        {/* Label */}
        <text
          x={size / 2}
          y={size / 2 + 15}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-xs uppercase tracking-wider"
          fill="var(--hmi-secondary)"
        >
          Peak Probability
        </text>

        {/* Scale Labels */}
        <text x={strokeWidth / 2} y={size / 2 + 20} className="text-xs" fill="var(--hmi-muted)">
          0
        </text>
        <text
          x={size - strokeWidth / 2}
          y={size / 2 + 20}
          textAnchor="end"
          className="text-xs"
          fill="var(--hmi-muted)"
        >
          100
        </text>
      </svg>

      {/* Threshold Markers */}
      <div className="flex justify-between w-full px-4 mt-2">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-status-normal" />
          <span className="text-xs text-hmi-muted">Low</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-alert-warning" />
          <span className="text-xs text-hmi-muted">Medium</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-alert-critical" />
          <span className="text-xs text-hmi-muted">Critical</span>
        </div>
      </div>
    </div>
  );
}

function RecommendationBadge({
  action,
  urgency,
}: {
  action: string;
  urgency: string;
}) {
  const getIcon = () => {
    switch (action) {
      case 'CURTAIL_NOW':
        return <BoltIcon className="h-5 w-5" />;
      case 'PREPARE_TO_CURTAIL':
        return <ClockIcon className="h-5 w-5" />;
      case 'MONITOR_CLOSELY':
        return <ExclamationTriangleIcon className="h-5 w-5" />;
      default:
        return <CheckCircleIcon className="h-5 w-5" />;
    }
  };

  const getBadgeClass = () => {
    switch (urgency) {
      case 'critical':
        return 'bg-alert-critical/20 text-alert-critical border-alert-critical';
      case 'high':
        return 'bg-alert-warning/20 text-alert-warning border-alert-warning';
      case 'medium':
        return 'bg-yellow-500/20 text-yellow-500 border-yellow-500';
      default:
        return 'bg-status-normal/20 text-hmi-secondary border-cockpit-border';
    }
  };

  const formatAction = (action: string) => {
    return action.replace(/_/g, ' ');
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-4 py-2 rounded-lg border',
        getBadgeClass(),
        urgency === 'critical' && 'animate-pulse-critical'
      )}
    >
      {getIcon()}
      <span className="font-bold text-sm uppercase tracking-wider">
        {formatAction(action)}
      </span>
    </div>
  );
}

function YTDPeakTable({
  peaks,
  currentRank,
}: {
  peaks: { date: string; peak_mw: number }[];
  currentRank: number;
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs uppercase tracking-wider text-hmi-muted">
        YTD Top 5 Peaks (Fiscal Year)
      </h4>
      <div className="space-y-1">
        {peaks.slice(0, 5).map((peak, index) => {
          const isCurrent = index + 1 === currentRank;
          return (
            <div
              key={peak.date}
              className={cn(
                'flex items-center justify-between py-1.5 px-2 rounded',
                isCurrent ? 'bg-status-live/20 border border-status-live/50' : 'bg-cockpit-elevated'
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold',
                    index === 0
                      ? 'bg-alert-critical/30 text-alert-critical'
                      : 'bg-cockpit-border text-hmi-muted'
                  )}
                >
                  {index + 1}
                </span>
                <span className="text-sm text-hmi-secondary">
                  {new Date(peak.date).toLocaleDateString('en-CA', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <span className="font-data text-sm tabular-nums text-hmi-primary">
                {formatMW(peak.peak_mw)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="cockpit-card">
      <div className="skeleton h-6 w-40 mb-4 rounded" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="skeleton h-48 rounded" />
        <div className="skeleton h-48 rounded" />
        <div className="skeleton h-48 rounded" />
      </div>
    </div>
  );
}

export function GAPredatorGauge() {
  const { data: gaData, isLoading, error } = useGAHunter();

  const alertLevel = useMemo(() => {
    if (!gaData) return 'normal';
    return gaData.alert_level;
  }, [gaData]);

  const cardClasses = cn(
    'cockpit-card',
    alertLevel === 'critical' && 'alert-critical',
    alertLevel === 'high' && 'alert-warning'
  );

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (error || !gaData) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">GA Predator</h3>
        <p className="text-hmi-muted">Unable to load peak prediction data</p>
      </div>
    );
  }

  const ytdContext = gaData.ytd_context;
  const recommendation = ytdContext?.recommendation;

  return (
    <div className={cardClasses}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <ExclamationTriangleIcon
            className={cn(
              'h-6 w-6',
              alertLevel === 'critical'
                ? 'text-alert-critical animate-pulse'
                : alertLevel === 'high'
                ? 'text-alert-warning'
                : 'text-hmi-muted'
            )}
          />
          <div>
            <h3 className="text-lg font-semibold text-hmi-primary">GA Predator</h3>
            <p className="text-xs text-hmi-muted">Global Adjustment Peak Detection</p>
          </div>
        </div>

        {recommendation && (
          <RecommendationBadge
            action={recommendation.action}
            urgency={recommendation.urgency}
          />
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Probability Gauge */}
        <div className="flex flex-col items-center justify-center">
          <ProbabilityGauge probability={gaData.peak_probability} />
        </div>

        {/* Key Metrics */}
        <div className="space-y-4">
          <div className="cockpit-elevated p-4 rounded-lg">
            <div className="data-label mb-1">Current Demand</div>
            <div className="font-data text-data-lg tabular-nums text-hmi-primary">
              {formatMW(gaData.current_demand_mw)}
            </div>
          </div>

          <div className="cockpit-elevated p-4 rounded-lg">
            <div className="data-label mb-1">5th Peak Threshold</div>
            <div className="font-data text-data-lg tabular-nums text-hmi-primary">
              {formatMW(ytdContext?.threshold_5th_peak_mw || gaData.historical_threshold_mw)}
            </div>
          </div>

          <div className="cockpit-elevated p-4 rounded-lg">
            <div className="data-label mb-1">Distance to Threshold</div>
            <div
              className={cn(
                'font-data text-data-lg tabular-nums',
                (ytdContext?.distance_to_threshold_mw || 0) < 500
                  ? 'text-alert-critical'
                  : (ytdContext?.distance_to_threshold_mw || 0) < 1000
                  ? 'text-alert-warning'
                  : 'text-hmi-primary'
              )}
            >
              {ytdContext?.distance_to_threshold_mw !== undefined
                ? `${ytdContext.distance_to_threshold_mw > 0 ? '-' : '+'}${formatMW(Math.abs(ytdContext.distance_to_threshold_mw))}`
                : '--'}
            </div>
          </div>

          {ytdContext?.temperature_c !== null && ytdContext?.temperature_c !== undefined && (
            <div className="cockpit-elevated p-4 rounded-lg">
              <div className="data-label mb-1">Temperature</div>
              <div className="font-data text-data-lg tabular-nums text-hmi-primary">
                {ytdContext.temperature_c.toFixed(1)}°C
              </div>
            </div>
          )}
        </div>

        {/* YTD Peak Table */}
        <div>
          {ytdContext?.top_5_peaks && (
            <YTDPeakTable
              peaks={ytdContext.top_5_peaks}
              currentRank={ytdContext.current_rank_ytd}
            />
          )}
        </div>
      </div>

      {/* Recommendation Message */}
      {recommendation?.message && (
        <div className="mt-6 pt-4 border-t border-cockpit-border">
          <p className="text-sm text-hmi-secondary">{recommendation.message}</p>
          {recommendation.financial_impact && (
            <p className="text-xs text-hmi-muted mt-2">
              Financial Impact: {recommendation.financial_impact}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
