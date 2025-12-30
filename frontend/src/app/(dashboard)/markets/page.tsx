'use client';

import { useDashboard, usePriceHistory, useShadowPriceHeatmap } from '@/hooks/useGridData';
import { LMPHeatmap, KPICard, DispatchStackChart } from '@/components/hmi';
import { formatPrice } from '@/lib/utils';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

function MarketHeader() {
  const { data: dashboard } = useDashboard();

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-hmi-primary">Markets</h1>
        <p className="text-sm text-hmi-muted mt-1">
          Locational Marginal Pricing & Market Analysis
        </p>
      </div>
      {dashboard && (
        <div className="text-right">
          <div className="data-label">Current HOEP</div>
          <div className="font-data text-kpi-sm tabular-nums text-status-live">
            {formatPrice(dashboard.current_price_hoep)}
          </div>
        </div>
      )}
    </div>
  );
}

function PriceChart() {
  const { data: priceHistory, isLoading } = usePriceHistory(24);
  const { data: dashboard } = useDashboard();

  if (isLoading || !priceHistory) {
    return (
      <div className="cockpit-card h-80">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-64 w-full rounded" />
      </div>
    );
  }

  const chartData = priceHistory.map((item) => ({
    time: new Date(item.time).toLocaleTimeString('en-CA', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    price: item.hoep,
  }));

  const avgPrice = dashboard?.price_24h_avg || 0;

  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-hmi-primary">
            Ontario Zonal Price (24h)
          </h3>
          <p className="text-xs text-hmi-muted">Hourly Ontario Energy Price</p>
        </div>
        <div className="text-right">
          <div className="data-label">24h Average</div>
          <div className="font-data text-sm tabular-nums text-hmi-secondary">
            {formatPrice(avgPrice)}
          </div>
        </div>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
              tickFormatter={(value) => `$${value}`}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--cockpit-elevated)',
                border: '1px solid var(--cockpit-border)',
                borderRadius: '8px',
              }}
              labelStyle={{ color: 'var(--hmi-primary)' }}
            />
            <ReferenceLine
              y={avgPrice}
              stroke="var(--hmi-muted)"
              strokeDasharray="5 5"
              label={{
                value: 'Avg',
                fill: 'var(--hmi-muted)',
                fontSize: 10,
              }}
            />
            <Line
              type="monotone"
              dataKey="price"
              stroke="#22c55e"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#22c55e' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ShadowPriceTable() {
  const { data: heatmapData, isLoading } = useShadowPriceHeatmap();

  if (isLoading || !heatmapData) {
    return (
      <div className="cockpit-card">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-48 w-full rounded" />
      </div>
    );
  }

  const sortedZones = [...heatmapData.zones].sort(
    (a, b) => Math.abs(b.shadow_price) - Math.abs(a.shadow_price)
  );

  return (
    <div className="cockpit-card">
      <h3 className="text-lg font-semibold text-hmi-primary mb-4">
        Shadow Prices by Zone
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-hmi-muted uppercase tracking-wider border-b border-cockpit-border">
              <th className="py-2 pr-4">Zone</th>
              <th className="py-2 pr-4">Shadow Price</th>
              <th className="py-2 pr-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {sortedZones.map((zone) => (
              <tr
                key={zone.name}
                className="border-b border-cockpit-border/50 hover:bg-cockpit-elevated transition-colors"
              >
                <td className="py-2 pr-4 text-sm text-hmi-primary">{zone.name}</td>
                <td className="py-2 pr-4">
                  <span
                    className={`font-data text-sm tabular-nums ${
                      zone.shadow_price > 0
                        ? 'text-alert-critical'
                        : zone.shadow_price < 0
                        ? 'text-lmp-surplus'
                        : 'text-hmi-secondary'
                    }`}
                  >
                    {formatPrice(zone.shadow_price)}
                  </span>
                </td>
                <td className="py-2 pr-4">
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      zone.status === 'deficit'
                        ? 'bg-alert-critical/20 text-alert-critical'
                        : zone.status === 'surplus'
                        ? 'bg-lmp-surplus/20 text-lmp-surplus'
                        : 'bg-cockpit-elevated text-hmi-secondary'
                    }`}
                  >
                    {zone.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MarketsPage() {
  return (
    <div className="space-y-6">
      <MarketHeader />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LMPHeatmap />
        <PriceChart />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ShadowPriceTable />
        <div className="cockpit-card">
          <h3 className="text-lg font-semibold text-hmi-primary mb-4">
            Price Correlation
          </h3>
          <p className="text-sm text-hmi-muted">
            Price analysis features coming soon. This section will show correlations
            between demand, generation mix, and market prices.
          </p>
        </div>
      </div>

      <DispatchStackChart hours={24} showPrice={true} />
    </div>
  );
}
