'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useFuelMix } from '@/hooks/useGridData';
import { formatMW } from '@/lib/utils';

const FUEL_COLORS: Record<string, string> = {
  Nuclear: '#8B5CF6',
  Hydro: '#06B6D4',
  Wind: '#22C55E',
  Solar: '#FBBF24',
  Gas: '#EF4444',
  Biofuel: '#84CC16',
};

export function FuelMixChart() {
  const { data, isLoading, error } = useFuelMix();

  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="h-64 flex items-center justify-center text-gray-500">
        Unable to load fuel mix data
      </div>
    );
  }

  const chartData = data.fuel_mix.map((fuel) => ({
    name: fuel.fuel_name,
    value: fuel.output_mw,
    color: FUEL_COLORS[fuel.fuel_name] || '#888888',
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0];
      const percent = ((item.value / data.total_generation_mw) * 100).toFixed(1);
      return (
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3 shadow-lg">
          <p className="font-semibold" style={{ color: item.payload.color }}>
            {item.name}
          </p>
          <p className="text-sm text-gray-300">
            {formatMW(item.value)} ({percent}%)
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={2}
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            iconType="circle"
            formatter={(value: string) => (
              <span className="text-gray-300">{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="text-center mt-2 text-sm text-gray-400">
        Total Generation: {formatMW(data.total_generation_mw)}
      </div>
    </div>
  );
}
