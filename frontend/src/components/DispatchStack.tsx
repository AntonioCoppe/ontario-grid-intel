'use client';

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useDispatchStack } from '@/hooks/useGridData';
import { formatTime, formatMW, formatPrice } from '@/lib/utils';

const FUEL_COLORS = {
  nuclear: '#8B5CF6',
  hydro: '#06B6D4',
  wind: '#22C55E',
  solar: '#FBBF24',
  gas: '#EF4444',
  biofuel: '#84CC16',
};

export function DispatchStack() {
  const { data, isLoading, error } = useDispatchStack(24);

  if (isLoading) {
    return (
      <div className="h-80 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500" />
      </div>
    );
  }

  if (error || !data || data.data.length === 0) {
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        Unable to load dispatch stack data
      </div>
    );
  }

  const chartData = data.data.map((point) => ({
    time: formatTime(point.time),
    nuclear: point.nuclear_mw,
    hydro: point.hydro_mw,
    wind: point.wind_mw,
    solar: point.solar_mw,
    gas: point.gas_mw,
    biofuel: point.biofuel_mw,
    price: point.price_hoep,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const pricePoint = payload.find((p: any) => p.dataKey === 'price');
      const fuelPoints = payload.filter((p: any) => p.dataKey !== 'price');
      const totalGeneration = fuelPoints.reduce((sum: number, p: any) => sum + (p.value || 0), 0);

      return (
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 shadow-lg">
          <p className="font-semibold text-gray-200 mb-2">{label}</p>

          <div className="space-y-1 mb-3">
            {fuelPoints.map((entry: any) => (
              <div key={entry.dataKey} className="flex justify-between gap-4 text-sm">
                <span style={{ color: entry.color }}>{entry.name}</span>
                <span className="font-mono">{formatMW(entry.value)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-600 pt-2 space-y-1">
            <div className="flex justify-between gap-4 text-sm font-semibold">
              <span className="text-gray-400">Total</span>
              <span className="font-mono">{formatMW(totalGeneration)}</span>
            </div>
            {pricePoint && (
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-yellow-500">Price</span>
                <span className="font-mono text-yellow-500">
                  {formatPrice(pricePoint.value)}
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 60, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />

            <XAxis
              dataKey="time"
              stroke="#6B7280"
              tick={{ fill: '#9CA3AF' }}
              interval="preserveStartEnd"
            />

            {/* Left Y-axis: MW */}
            <YAxis
              yAxisId="left"
              stroke="#6B7280"
              tick={{ fill: '#9CA3AF' }}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              label={{
                value: 'MW',
                angle: -90,
                position: 'insideLeft',
                fill: '#9CA3AF',
                style: { textAnchor: 'middle' }
              }}
            />

            {/* Right Y-axis: Price */}
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#FBBF24"
              tick={{ fill: '#FBBF24' }}
              tickFormatter={(value) => `$${value}`}
              label={{
                value: '$/MWh',
                angle: 90,
                position: 'insideRight',
                fill: '#FBBF24',
                style: { textAnchor: 'middle' }
              }}
            />

            <Tooltip content={<CustomTooltip />} />

            <Legend
              iconType="rect"
              formatter={(value: string) => (
                <span className="text-gray-300 capitalize">{value}</span>
              )}
            />

            {/* Stacked areas - order matters! Bottom to top */}
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="nuclear"
              stackId="1"
              stroke={FUEL_COLORS.nuclear}
              fill={FUEL_COLORS.nuclear}
              name="Nuclear"
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="hydro"
              stackId="1"
              stroke={FUEL_COLORS.hydro}
              fill={FUEL_COLORS.hydro}
              name="Hydro"
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="wind"
              stackId="1"
              stroke={FUEL_COLORS.wind}
              fill={FUEL_COLORS.wind}
              name="Wind"
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="solar"
              stackId="1"
              stroke={FUEL_COLORS.solar}
              fill={FUEL_COLORS.solar}
              name="Solar"
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="biofuel"
              stackId="1"
              stroke={FUEL_COLORS.biofuel}
              fill={FUEL_COLORS.biofuel}
              name="Biofuel"
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="gas"
              stackId="1"
              stroke={FUEL_COLORS.gas}
              fill={FUEL_COLORS.gas}
              name="Gas"
            />

            {/* Price overlay line */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="price"
              stroke="#FBBF24"
              strokeWidth={2}
              dot={false}
              name="Price"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Insight box */}
      <div className="bg-gray-800/50 rounded-lg p-4 text-sm">
        <h4 className="font-semibold text-gray-300 mb-2">Engineering Insight</h4>
        <p className="text-gray-400">
          The dispatch stack shows generation by fuel type over time with price overlay.
          Watch for correlations: when <span className="text-green-500">Wind</span> drops,
          <span className="text-red-500"> Gas</span> often ramps up, causing
          <span className="text-yellow-500"> Price</span> spikes. Nuclear provides stable baseload at the bottom.
        </p>
      </div>
    </div>
  );
}
