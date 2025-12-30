'use client';

import {
  ExclamationTriangleIcon,
  BoltIcon,
  ShieldCheckIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from '@heroicons/react/24/solid';
import { cn, formatMW, formatPercent } from '@/lib/utils';
import { useGAHunter } from '@/hooks/useGridData';
import type { GARecommendation, YTDPeak } from '@/types/grid';

const urgencyStyles = {
  critical: {
    container: 'bg-red-900/30 border-red-500',
    text: 'text-red-200',
    badge: 'bg-red-500 text-white',
    icon: 'text-red-400',
    pulse: 'animate-pulse',
    glow: 'shadow-[0_0_30px_rgba(239,68,68,0.3)]'
  },
  high: {
    container: 'bg-yellow-900/30 border-yellow-500',
    text: 'text-yellow-200',
    badge: 'bg-yellow-500 text-black',
    icon: 'text-yellow-400',
    pulse: '',
    glow: ''
  },
  medium: {
    container: 'bg-orange-900/30 border-orange-500',
    text: 'text-orange-200',
    badge: 'bg-orange-500 text-white',
    icon: 'text-orange-400',
    pulse: '',
    glow: ''
  },
  low: {
    container: 'bg-green-900/30 border-green-500',
    text: 'text-green-200',
    badge: 'bg-green-500 text-white',
    icon: 'text-green-400',
    pulse: '',
    glow: ''
  }
};

const actionLabels = {
  CURTAIL_NOW: 'CURTAIL NOW',
  PREPARE_TO_CURTAIL: 'PREPARE TO CURTAIL',
  MONITOR_CLOSELY: 'MONITOR CLOSELY',
  NORMAL_OPERATIONS: 'NORMAL OPERATIONS'
};

function ActionIcon({ urgency }: { urgency: string }) {
  const iconClass = cn('h-8 w-8', urgencyStyles[urgency as keyof typeof urgencyStyles]?.icon || 'text-gray-400');

  switch (urgency) {
    case 'critical':
      return <BoltIcon className={iconClass} />;
    case 'high':
      return <ExclamationTriangleIcon className={iconClass} />;
    case 'medium':
      return <ClockIcon className={iconClass} />;
    default:
      return <ShieldCheckIcon className={iconClass} />;
  }
}

function ProgressBar({ percent, urgency }: { percent: number; urgency: string }) {
  const style = urgencyStyles[urgency as keyof typeof urgencyStyles] || urgencyStyles.low;
  const fillPercent = Math.min(100, Math.max(0, percent));

  return (
    <div className="relative h-4 bg-gray-800 rounded-full overflow-hidden">
      <div
        className={cn(
          'absolute inset-y-0 left-0 rounded-full transition-all duration-500',
          urgency === 'critical' ? 'bg-red-500' :
          urgency === 'high' ? 'bg-yellow-500' :
          urgency === 'medium' ? 'bg-orange-500' : 'bg-green-500',
          style.pulse
        )}
        style={{ width: `${fillPercent}%` }}
      />
      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
        {percent.toFixed(1)}% of threshold
      </div>
    </div>
  );
}

function Top5PeaksList({ peaks, currentDemand }: { peaks: YTDPeak[]; currentDemand: number }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        YTD Top 5 Peaks (Since May 1)
      </div>
      {peaks.map((peak, index) => {
        const isAbove = currentDemand > peak.peak_mw;
        return (
          <div
            key={peak.date}
            className={cn(
              'flex items-center justify-between py-2 px-3 rounded',
              isAbove ? 'bg-red-900/30 border border-red-500/50' : 'bg-gray-800/50'
            )}
          >
            <div className="flex items-center gap-2">
              <span className={cn(
                'w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold',
                isAbove ? 'bg-red-500 text-white' : 'bg-gray-700 text-gray-300'
              )}>
                {index + 1}
              </span>
              <span className="text-sm text-gray-400">{peak.date}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={cn(
                'font-mono font-bold',
                isAbove ? 'text-red-400' : 'text-gray-300'
              )}>
                {formatMW(peak.peak_mw)}
              </span>
              {isAbove && (
                <ArrowTrendingUpIcon className="h-4 w-4 text-red-400" />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RecommendationPanel({ recommendation }: { recommendation: GARecommendation }) {
  const style = urgencyStyles[recommendation.urgency];

  return (
    <div className={cn(
      'p-4 rounded-lg border-2',
      style.container,
      style.glow
    )}>
      <div className="flex items-start gap-4">
        <div className={cn('p-3 rounded-full bg-black/30', style.pulse)}>
          <ActionIcon urgency={recommendation.urgency} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className={cn('px-3 py-1 rounded-full text-sm font-bold', style.badge)}>
              {actionLabels[recommendation.action]}
            </span>
          </div>
          <p className={cn('text-sm', style.text)}>
            {recommendation.message}
          </p>
          <p className="text-xs text-gray-400 mt-2">
            <span className="font-semibold">Financial Impact:</span> {recommendation.financial_impact}
          </p>
        </div>
      </div>
    </div>
  );
}

export function PeakTracker() {
  const { data, isLoading, error } = useGAHunter();

  if (isLoading) {
    return (
      <div className="dashboard-card animate-pulse">
        <div className="h-8 bg-gray-800 rounded w-1/3 mb-4" />
        <div className="h-32 bg-gray-800 rounded mb-4" />
        <div className="h-24 bg-gray-800 rounded" />
      </div>
    );
  }

  if (error || !data?.ytd_context) {
    return (
      <div className="dashboard-card">
        <div className="text-center text-gray-500 py-8">
          <ExclamationTriangleIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>Unable to load GA Hunter data</p>
        </div>
      </div>
    );
  }

  const { ytd_context } = data;
  const style = urgencyStyles[ytd_context.recommendation.urgency];

  return (
    <div className={cn('dashboard-card', style.glow)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">GA Hunter</h2>
          <p className="text-sm text-gray-400">Global Adjustment Peak Tracker</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-gray-400">Fiscal Year {ytd_context.fiscal_year_start.split('-')[0]}</div>
          <div className={cn(
            'text-2xl font-mono font-bold',
            ytd_context.current_rank_ytd <= 5 ? 'text-red-400' : 'text-green-400'
          )}>
            Rank #{ytd_context.current_rank_ytd} YTD
          </div>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Current Demand */}
        <div className="bg-gray-800/50 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Current Demand</div>
          <div className={cn(
            'text-2xl font-mono font-bold',
            ytd_context.is_breaching_threshold ? 'text-red-400' : 'text-white'
          )}>
            {formatMW(ytd_context.current_demand_mw)}
          </div>
        </div>

        {/* Threshold */}
        <div className="bg-gray-800/50 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">5th Peak Threshold</div>
          <div className="text-2xl font-mono font-bold text-white">
            {formatMW(ytd_context.threshold_5th_peak_mw)}
          </div>
        </div>

        {/* Distance */}
        <div className="bg-gray-800/50 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Distance to Threshold</div>
          <div className={cn(
            'text-2xl font-mono font-bold flex items-center gap-1',
            ytd_context.distance_to_threshold_mw < 0 ? 'text-red-400' : 'text-green-400'
          )}>
            {ytd_context.distance_to_threshold_mw < 0 ? (
              <ArrowTrendingUpIcon className="h-5 w-5" />
            ) : (
              <ArrowTrendingDownIcon className="h-5 w-5" />
            )}
            {formatMW(Math.abs(ytd_context.distance_to_threshold_mw))}
          </div>
        </div>

        {/* Temperature */}
        <div className="bg-gray-800/50 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Temperature</div>
          <div className="text-2xl font-mono font-bold text-white">
            {ytd_context.temperature_c !== null ? `${ytd_context.temperature_c.toFixed(1)}°C` : '--'}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <ProgressBar
          percent={ytd_context.percent_of_threshold}
          urgency={ytd_context.recommendation.urgency}
        />
      </div>

      {/* Two Column Layout: Recommendation + Top 5 Peaks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommendation Panel */}
        <RecommendationPanel recommendation={ytd_context.recommendation} />

        {/* Top 5 Peaks List */}
        <Top5PeaksList
          peaks={ytd_context.top_5_peaks}
          currentDemand={ytd_context.current_demand_mw}
        />
      </div>

      {/* Status Badges */}
      <div className="flex gap-2 mt-6 pt-4 border-t border-gray-800">
        {ytd_context.is_breaching_threshold && (
          <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-bold animate-pulse">
            BREACHING THRESHOLD
          </span>
        )}
        {ytd_context.is_top_5_candidate && !ytd_context.is_breaching_threshold && (
          <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-xs font-bold">
            TOP 5 CANDIDATE
          </span>
        )}
        {!ytd_context.is_top_5_candidate && (
          <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-bold">
            BELOW THRESHOLD
          </span>
        )}
        <span className="px-3 py-1 rounded-full bg-gray-700 text-gray-400 text-xs">
          Updated: {new Date(ytd_context.timestamp).toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
