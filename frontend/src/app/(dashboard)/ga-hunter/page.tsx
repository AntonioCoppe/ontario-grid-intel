'use client';

import { useMemo } from 'react';
import { useGAHunter, useYTDPeakContext, useLoadHistory, useWeatherPeakRisk } from '@/hooks/useGridData';
import { GAPredatorGauge, KPICard, DispatchStackChart, ExportButton } from '@/components/hmi';
import { exportGAEventReport } from '@/lib/exportUtils';
import { formatMW, formatPercent, cn } from '@/lib/utils';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  ExclamationTriangleIcon,
  SunIcon,
  CloudIcon,
  BoltIcon,
} from '@heroicons/react/24/solid';

function GAHunterHeader() {
  const { data: gaData } = useGAHunter();

  const getAlertBadge = () => {
    if (!gaData) return null;

    const level = gaData.alert_level;
    const colors: Record<string, string> = {
      critical: 'bg-alert-critical/20 text-alert-critical border-alert-critical',
      high: 'bg-alert-warning/20 text-alert-warning border-alert-warning',
      medium: 'bg-yellow-500/20 text-yellow-500 border-yellow-500',
      low: 'bg-status-normal/20 text-hmi-secondary border-cockpit-border',
    };

    return (
      <span
        className={cn(
          'px-3 py-1 rounded-full text-sm font-bold uppercase tracking-wider border',
          colors[level],
          level === 'critical' && 'animate-pulse'
        )}
      >
        {level} Risk
      </span>
    );
  };

  const handleExportReport = () => {
    if (!gaData) return;
    exportGAEventReport({
      timestamp: new Date().toISOString(),
      peak_probability: gaData.peak_probability,
      current_demand_mw: gaData.current_demand_mw,
      alert_level: gaData.alert_level,
      ytd_context: gaData.ytd_context ? {
        threshold_5th_peak_mw: gaData.ytd_context.threshold_5th_peak_mw,
        current_rank_ytd: gaData.ytd_context.current_rank_ytd,
        recommendation: gaData.ytd_context.recommendation,
      } : undefined,
    });
  };

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-hmi-primary">GA Hunter</h1>
        <p className="text-sm text-hmi-muted mt-1">
          Global Adjustment Peak Detection & Decision Support
        </p>
      </div>
      <div className="flex items-center gap-3">
        <ExportButton
          onClick={handleExportReport}
          label="Export Report"
          disabled={!gaData}
        />
        {getAlertBadge()}
      </div>
    </div>
  );
}

function WeatherRiskPanel() {
  const { data: weatherRisk, isLoading } = useWeatherPeakRisk();

  if (isLoading) {
    return (
      <div className="cockpit-card">
        <div className="skeleton h-6 w-32 mb-4 rounded" />
        <div className="skeleton h-24 w-full rounded" />
      </div>
    );
  }

  if (!weatherRisk) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">Weather Risk</h3>
        <p className="text-hmi-muted">Weather data unavailable</p>
      </div>
    );
  }

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'critical':
        return 'text-alert-critical';
      case 'high':
        return 'text-alert-warning';
      case 'elevated':
        return 'text-yellow-500';
      default:
        return 'text-status-normal';
    }
  };

  return (
    <div
      className={cn(
        'cockpit-card',
        weatherRisk.is_extreme && 'border-alert-warning'
      )}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-hmi-primary">Weather Risk</h3>
        <span
          className={cn(
            'px-2 py-1 rounded-full text-xs font-bold uppercase',
            getRiskColor(weatherRisk.risk_level),
            weatherRisk.risk_level === 'critical' || weatherRisk.risk_level === 'high'
              ? 'bg-current/10'
              : 'bg-cockpit-elevated'
          )}
        >
          {weatherRisk.risk_level}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="cockpit-elevated p-3 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <SunIcon className="h-4 w-4 text-solar" />
            <span className="data-label">Current Temp</span>
          </div>
          <div className="font-data text-xl tabular-nums text-hmi-primary">
            {weatherRisk.temp_c?.toFixed(1) || '--'}°C
          </div>
          {weatherRisk.feels_like_c !== undefined && (
            <div className="text-xs text-hmi-muted mt-1">
              Feels like {weatherRisk.feels_like_c.toFixed(1)}°C
            </div>
          )}
        </div>

        <div className="cockpit-elevated p-3 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <CloudIcon className="h-4 w-4 text-hmi-muted" />
            <span className="data-label">Forecast High</span>
          </div>
          <div className="font-data text-xl tabular-nums text-hmi-primary">
            {weatherRisk.forecast_high_c?.toFixed(1) || '--'}°C
          </div>
          {weatherRisk.condition && (
            <div className="text-xs text-hmi-muted mt-1">{weatherRisk.condition}</div>
          )}
        </div>

        {weatherRisk.humidity_percent !== undefined && (
          <div className="col-span-2 cockpit-elevated p-3 rounded-lg">
            <div className="data-label mb-1">Humidity</div>
            <div className="font-data text-lg tabular-nums text-hmi-primary">
              {weatherRisk.humidity_percent}%
            </div>
          </div>
        )}
      </div>

      {weatherRisk.is_extreme && (
        <div className="mt-4 p-3 bg-alert-warning/10 border border-alert-warning rounded-lg">
          <div className="flex items-center gap-2 text-alert-warning">
            <ExclamationTriangleIcon className="h-5 w-5" />
            <span className="font-semibold">Extreme Weather Alert</span>
          </div>
          <p className="text-sm text-hmi-secondary mt-1">
            Weather conditions may drive elevated demand. Monitor closely for peak events.
          </p>
        </div>
      )}
    </div>
  );
}

function DemandProjection() {
  const { data: loadHistory, isLoading } = useLoadHistory(24);
  const { data: gaData } = useGAHunter();

  if (isLoading || !loadHistory) {
    return (
      <div className="cockpit-card h-80">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-56 w-full rounded" />
      </div>
    );
  }

  const chartData = loadHistory.map((item) => ({
    time: new Date(item.time).toLocaleTimeString('en-CA', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    demand: item.ontario_demand_mw,
  }));

  const threshold = gaData?.ytd_context?.threshold_5th_peak_mw || gaData?.historical_threshold_mw || 20000;

  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-hmi-primary">Demand Trend</h3>
          <p className="text-xs text-hmi-muted">24h demand with peak threshold</p>
        </div>
        <div className="text-right">
          <div className="data-label">5th Peak Threshold</div>
          <div className="font-data text-sm tabular-nums text-alert-warning">
            {formatMW(threshold)}
          </div>
        </div>
      </div>

      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="demandGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="time"
              tick={{ fill: 'var(--hmi-secondary)', fontSize: 11 }}
              tickLine={{ stroke: 'var(--cockpit-border)' }}
              axisLine={{ stroke: 'var(--cockpit-border)' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: 'var(--hmi-secondary)', fontSize: 11 }}
              tickLine={{ stroke: 'var(--cockpit-border)' }}
              axisLine={{ stroke: 'var(--cockpit-border)' }}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              domain={['dataMin - 1000', 'auto']}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--cockpit-elevated)',
                border: '1px solid var(--cockpit-border)',
                borderRadius: '8px',
              }}
              labelStyle={{ color: 'var(--hmi-primary)' }}
              formatter={(value: number) => [formatMW(value), 'Demand']}
            />
            <ReferenceLine
              y={threshold}
              stroke="#f59e0b"
              strokeDasharray="5 5"
              label={{
                value: '5th Peak',
                fill: '#f59e0b',
                fontSize: 10,
                position: 'right',
              }}
            />
            <Area
              type="monotone"
              dataKey="demand"
              stroke="#06b6d4"
              strokeWidth={2}
              fill="url(#demandGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ActionableInsights() {
  const { data: gaData } = useGAHunter();

  if (!gaData?.ytd_context?.recommendation) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">
          Actionable Insights
        </h3>
        <p className="text-hmi-muted">No recommendations available</p>
      </div>
    );
  }

  const { recommendation } = gaData.ytd_context;
  const isActionRequired =
    recommendation.action === 'CURTAIL_NOW' ||
    recommendation.action === 'PREPARE_TO_CURTAIL';

  return (
    <div
      className={cn(
        'cockpit-card',
        isActionRequired && 'border-alert-warning'
      )}
    >
      <div className="flex items-center gap-3 mb-4">
        <BoltIcon
          className={cn(
            'h-6 w-6',
            isActionRequired ? 'text-alert-warning animate-pulse' : 'text-hmi-muted'
          )}
        />
        <h3 className="text-lg font-semibold text-hmi-primary">
          Actionable Insights
        </h3>
      </div>

      <div
        className={cn(
          'p-4 rounded-lg mb-4',
          recommendation.urgency === 'critical'
            ? 'bg-alert-critical/10 border border-alert-critical'
            : recommendation.urgency === 'high'
            ? 'bg-alert-warning/10 border border-alert-warning'
            : 'bg-cockpit-elevated border border-cockpit-border'
        )}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="font-bold text-sm uppercase tracking-wider text-hmi-primary">
            {recommendation.action.replace(/_/g, ' ')}
          </span>
          <span
            className={cn(
              'text-xs px-2 py-1 rounded-full capitalize',
              recommendation.urgency === 'critical'
                ? 'bg-alert-critical/30 text-alert-critical'
                : recommendation.urgency === 'high'
                ? 'bg-alert-warning/30 text-alert-warning'
                : 'bg-cockpit-border text-hmi-secondary'
            )}
          >
            {recommendation.urgency}
          </span>
        </div>
        <p className="text-sm text-hmi-secondary">{recommendation.message}</p>
      </div>

      {recommendation.financial_impact && (
        <div className="cockpit-elevated p-3 rounded-lg">
          <div className="data-label mb-1">Estimated Financial Impact</div>
          <div className="text-sm text-hmi-primary">{recommendation.financial_impact}</div>
        </div>
      )}

      <div className="mt-4 text-xs text-hmi-muted">
        <p>
          <strong>For Class A Customers:</strong> Monitor the 5 coincident peaks during the
          fiscal year (May 1 - April 30). Your Global Adjustment charges are based on your
          consumption during these peaks.
        </p>
      </div>
    </div>
  );
}

export default function GAHunterPage() {
  return (
    <div className="space-y-6">
      <GAHunterHeader />

      {/* Main GA Predator Gauge */}
      <GAPredatorGauge />

      {/* Supporting Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DemandProjection />
        <WeatherRiskPanel />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ActionableInsights />
        <div className="cockpit-card">
          <h3 className="text-lg font-semibold text-hmi-primary mb-4">
            GA Background
          </h3>
          <div className="text-sm text-hmi-secondary space-y-3">
            <p>
              The <strong>Global Adjustment (GA)</strong> is a charge that covers the
              difference between the market price of electricity and the rates paid to
              regulated and contracted generators.
            </p>
            <p>
              For <strong>Class A customers</strong> (large consumers &gt;1 MW), GA is
              allocated based on their share of the top 5 coincident peak hours during
              the fiscal year.
            </p>
            <p>
              By reducing consumption during peak periods, Class A customers can
              significantly reduce their electricity costs.
            </p>
          </div>
        </div>
      </div>

      {/* Historical Context */}
      <DispatchStackChart hours={48} showPrice={true} height={360} />
    </div>
  );
}
