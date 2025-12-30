'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { usePriceHistory } from '@/hooks/useGridData';
import { formatTime, formatPrice } from '@/lib/utils';

export function PriceChart() {
  const { data, isLoading, error } = usePriceHistory(24);

  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500" />
      </div>
    );
  }

  if (error || !data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-gray-500">
        Unable to load price data
      </div>
    );
  }

  const chartData = data.map((point) => ({
    time: formatTime(point.time),
    hoep: point.hoep,
    shadow: point.shadow_price,
  }));

  const avgPrice = data.reduce((sum, p) => sum + p.hoep, 0) / data.length;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3 shadow-lg">
          <p className="text-sm text-gray-400">{label}</p>
          <p className="font-semibold text-yellow-500">
            OZP: {formatPrice(payload[0].value)}
          </p>
          {payload[1]?.value && (
            <p className="text-sm text-cyan-500">
              Congestion: {formatPrice(payload[1].value)}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis
            dataKey="time"
            stroke="#6B7280"
            tick={{ fill: '#9CA3AF' }}
            interval="preserveStartEnd"
          />
          <YAxis
            stroke="#6B7280"
            tick={{ fill: '#9CA3AF' }}
            tickFormatter={(value) => `$${value}`}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            y={avgPrice}
            stroke="#FBBF24"
            strokeDasharray="5 5"
            label={{ value: 'Avg', fill: '#FBBF24', fontSize: 12 }}
          />
          <Line
            type="monotone"
            dataKey="hoep"
            stroke="#FBBF24"
            strokeWidth={2}
            dot={false}
            name="Ontario Zonal Price"
          />
          <Line
            type="monotone"
            dataKey="shadow"
            stroke="#06B6D4"
            strokeWidth={1}
            dot={false}
            name="Congestion"
            strokeDasharray="3 3"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
