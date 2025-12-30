'use client';

import { ArrowUpIcon, ArrowDownIcon } from '@heroicons/react/24/solid';
import { formatMW, formatPrice, formatPercent, cn } from '@/lib/utils';
import type { DashboardSummary as DashboardSummaryType } from '@/types/grid';

interface StatCardProps {
  label: string;
  value: string;
  subValue?: string;
  trend?: 'up' | 'down' | 'neutral';
  isLoading?: boolean;
}

function StatCard({ label, value, subValue, trend, isLoading }: StatCardProps) {
  return (
    <div className="dashboard-card">
      <div className="text-sm text-gray-400 mb-1">{label}</div>
      {isLoading ? (
        <div className="h-8 bg-gray-800 animate-pulse rounded" />
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold">{value}</span>
          {trend && trend !== 'neutral' && (
            <span className={cn(
              'flex items-center text-sm',
              trend === 'up' ? 'text-green-500' : 'text-red-500'
            )}>
              {trend === 'up' ? (
                <ArrowUpIcon className="h-4 w-4" />
              ) : (
                <ArrowDownIcon className="h-4 w-4" />
              )}
            </span>
          )}
        </div>
      )}
      {subValue && <div className="text-sm text-gray-500 mt-1">{subValue}</div>}
    </div>
  );
}

interface Props {
  data?: DashboardSummaryType;
  isLoading: boolean;
}

export function DashboardSummary({ data, isLoading }: Props) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
      <StatCard
        label="Current Demand"
        value={data ? formatMW(data.current_demand_mw) : '--'}
        subValue={data ? `High: ${formatMW(data.demand_24h_high_mw)}` : undefined}
        isLoading={isLoading}
      />

      <StatCard
        label="Market Price (OZP)"
        value={data ? formatPrice(data.current_price_hoep) : '--'}
        subValue={data ? `Avg: ${formatPrice(data.price_24h_avg)}` : undefined}
        isLoading={isLoading}
      />

      <StatCard
        label="Net Interchange"
        value={data ? formatMW(Math.abs(data.net_interchange_mw)) : '--'}
        subValue={data ? (data.is_exporting ? 'Exporting' : 'Importing') : undefined}
        trend={data ? (data.is_exporting ? 'up' : 'down') : 'neutral'}
        isLoading={isLoading}
      />

      <StatCard
        label="Nuclear"
        value={data ? formatPercent(data.nuclear_percent) : '--'}
        isLoading={isLoading}
      />

      <StatCard
        label="Renewables"
        value={data ? formatPercent(data.hydro_percent + data.wind_percent + data.solar_percent) : '--'}
        subValue="Hydro + Wind + Solar"
        isLoading={isLoading}
      />

      <StatCard
        label="Gas/Fossil"
        value={data ? formatPercent(data.gas_percent) : '--'}
        isLoading={isLoading}
      />
    </div>
  );
}
