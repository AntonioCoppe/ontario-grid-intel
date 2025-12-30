'use client';

import { useMemo } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useDispatchStack } from '@/hooks/useGridData';
import { formatTime, formatMW, formatPrice } from '@/lib/utils';
import { exportDispatchStack } from '@/lib/exportUtils';
import { ExportButton } from './ExportButton';

// HP-HMI Muted Pastel Fuel Colors
const FUEL_CONFIG = [
  { key: 'nuclear_mw', name: 'Nuclear', color: '#a78bfa' },
  { key: 'hydro_mw', name: 'Hydro', color: '#22d3ee' },
  { key: 'wind_mw', name: 'Wind', color: '#34d399' },
  { key: 'solar_mw', name: 'Solar', color: '#fbbf24' },
  { key: 'biofuel_mw', name: 'Biofuel', color: '#a3e635' },
  { key: 'gas_mw', name: 'Gas', color: '#fb923c' },
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color: string;
    dataKey: string;
  }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;

  // Separate fuel types from price
  const fuels = payload.filter((p) => p.dataKey !== 'price_hoep');
  const priceEntry = payload.find((p) => p.dataKey === 'price_hoep');
  const totalMW = fuels.reduce((sum, p) => sum + (p.value || 0), 0);

  return (
    <div className="hmi-tooltip min-w-[200px]">
      <div className="hmi-tooltip__title">{label}</div>

      {/* Price */}
      {priceEntry && (
        <div className="pb-2 mb-2 border-b border-cockpit-border">
          <div className="hmi-tooltip__row">
            <span className="hmi-tooltip__label">HOEP</span>
            <span className="hmi-tooltip__value text-status-live">
              {formatPrice(priceEntry.value)}
            </span>
          </div>
        </div>
      )}

      {/* Fuels */}
      <div className="space-y-1">
        {fuels.map((entry) => (
          <div key={entry.dataKey} className="hmi-tooltip__row">
            <span className="hmi-tooltip__label flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-sm"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="hmi-tooltip__value">{formatMW(entry.value)}</span>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="pt-2 mt-2 border-t border-cockpit-border">
        <div className="hmi-tooltip__row">
          <span className="hmi-tooltip__label font-semibold">Total</span>
          <span className="hmi-tooltip__value font-semibold">
            {formatMW(totalMW)}
          </span>
        </div>
      </div>
    </div>
  );
}

interface CustomLegendProps {
  payload?: Array<{
    value: string;
    color: string;
    dataKey: string;
  }>;
}

function CustomLegend({ payload }: CustomLegendProps) {
  if (!payload) return null;

  // Filter out price from legend (it's shown separately)
  const items = payload.filter((p) => p.dataKey !== 'price_hoep');

  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
      {items.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-xs text-hmi-secondary">{entry.value}</span>
        </div>
      ))}
      <div className="flex items-center gap-1.5">
        <span
          className="w-3 h-0.5 rounded"
          style={{ backgroundColor: '#fbbf24' }}
        />
        <span className="text-xs text-hmi-secondary">HOEP</span>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <div className="skeleton h-6 w-40 rounded" />
        <div className="skeleton h-6 w-24 rounded" />
      </div>
      <div className="skeleton h-80 w-full rounded" />
    </div>
  );
}

interface DispatchStackChartProps {
  hours?: number;
  showPrice?: boolean;
  height?: number;
}

export function DispatchStackChart({
  hours = 24,
  showPrice = true,
  height = 320,
}: DispatchStackChartProps) {
  const { data: dispatchData, isLoading, error } = useDispatchStack(hours);

  const chartData = useMemo(() => {
    if (!dispatchData?.data) return [];

    return dispatchData.data.map((item) => ({
      ...item,
      time: formatTime(item.time),
    }));
  }, [dispatchData]);

  const { maxMW, maxPrice } = useMemo(() => {
    if (!chartData.length) return { maxMW: 25000, maxPrice: 100 };

    let maxMW = 0;
    let maxPrice = 0;

    chartData.forEach((item) => {
      const total =
        (item.nuclear_mw || 0) +
        (item.hydro_mw || 0) +
        (item.wind_mw || 0) +
        (item.solar_mw || 0) +
        (item.gas_mw || 0) +
        (item.biofuel_mw || 0);
      if (total > maxMW) maxMW = total;
      if (item.price_hoep > maxPrice) maxPrice = item.price_hoep;
    });

    return {
      maxMW: Math.ceil(maxMW / 5000) * 5000,
      maxPrice: Math.ceil(maxPrice / 25) * 25,
    };
  }, [chartData]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (error || !dispatchData) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">
          Dispatch Stack
        </h3>
        <p className="text-hmi-muted">Unable to load dispatch data</p>
      </div>
    );
  }

  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-hmi-primary">
            Dispatch Stack
          </h3>
          <p className="text-xs text-hmi-muted">
            Generation by fuel type with price overlay
          </p>
        </div>
        <div className="flex items-center gap-4">
          <ExportButton
            onClick={() => dispatchData?.data && exportDispatchStack(dispatchData.data)}
            variant="icon"
            disabled={!dispatchData?.data}
          />
          <div className="text-right">
            <div className="data-label">Period</div>
            <div className="text-sm text-hmi-secondary">{hours}h</div>
          </div>
        </div>
      </div>

      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
          >
            {/* Grid - very subtle per HP-HMI */}
            <defs>
              {FUEL_CONFIG.map((fuel) => (
                <linearGradient
                  key={fuel.key}
                  id={`gradient-${fuel.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={fuel.color} stopOpacity={0.8} />
                  <stop offset="100%" stopColor={fuel.color} stopOpacity={0.4} />
                </linearGradient>
              ))}
            </defs>

            <XAxis
              dataKey="time"
              tick={{ fill: 'var(--hmi-secondary)', fontSize: 11 }}
              tickLine={{ stroke: 'var(--cockpit-border)' }}
              axisLine={{ stroke: 'var(--cockpit-border)' }}
              interval="preserveStartEnd"
              minTickGap={50}
            />

            <YAxis
              yAxisId="mw"
              tick={{ fill: 'var(--hmi-secondary)', fontSize: 11 }}
              tickLine={{ stroke: 'var(--cockpit-border)' }}
              axisLine={{ stroke: 'var(--cockpit-border)' }}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              domain={[0, maxMW]}
            />

            {showPrice && (
              <YAxis
                yAxisId="price"
                orientation="right"
                tick={{ fill: '#fbbf24', fontSize: 11 }}
                tickLine={{ stroke: 'var(--cockpit-border)' }}
                axisLine={{ stroke: 'var(--cockpit-border)' }}
                tickFormatter={(value) => `$${value}`}
                domain={[0, maxPrice]}
              />
            )}

            <Tooltip content={<CustomTooltip />} />
            <Legend content={<CustomLegend />} />

            {/* Stacked Areas for Fuel Types */}
            {FUEL_CONFIG.map((fuel) => (
              <Area
                key={fuel.key}
                yAxisId="mw"
                type="monotone"
                dataKey={fuel.key}
                name={fuel.name}
                stackId="stack"
                stroke={fuel.color}
                fill={`url(#gradient-${fuel.key})`}
                strokeWidth={0}
              />
            ))}

            {/* Price Line Overlay */}
            {showPrice && (
              <Line
                yAxisId="price"
                type="monotone"
                dataKey="price_hoep"
                name="HOEP"
                stroke="#fbbf24"
                strokeWidth={2}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: '#fbbf24',
                  stroke: 'var(--cockpit-bg)',
                  strokeWidth: 2,
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
