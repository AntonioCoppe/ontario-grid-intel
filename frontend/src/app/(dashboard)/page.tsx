'use client';

import { useMemo } from 'react';
import { useDashboard, useLoadHistory, usePriceHistory } from '@/hooks/useGridData';
import {
  KPICard,
  FuelMixTreemap,
  GAPredatorGauge,
  IntertieFlows,
  DispatchStackChart,
  SystemFrequencyTicker,
  CostTicker,
} from '@/components/hmi';
import { formatMW, formatPrice, formatPercent } from '@/lib/utils';

// Transform load history to sparkline format
function useSparklineData(
  data: Array<{ time: string; ontario_demand_mw: number }> | undefined
) {
  return useMemo(() => {
    if (!data) return [];
    return data.map((item) => ({
      value: item.ontario_demand_mw,
      time: item.time,
    }));
  }, [data]);
}

function usePriceSparklineData(
  data: Array<{ time: string; hoep: number }> | undefined
) {
  return useMemo(() => {
    if (!data) return [];
    return data.map((item) => ({
      value: item.hoep,
      time: item.time,
    }));
  }, [data]);
}

function DashboardHeader() {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-hmi-primary">
          Situational Awareness Cockpit
        </h1>
        <p className="text-sm text-hmi-muted mt-1">
          Ontario Electricity Grid Real-Time Status
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div className="status-dot status-dot--live" />
        <span className="text-sm text-hmi-secondary">Live Data</span>
      </div>
    </div>
  );
}

function KPIGrid() {
  const { data: dashboard, isLoading: dashboardLoading } = useDashboard();
  const { data: loadHistory } = useLoadHistory(24);
  const { data: priceHistory } = usePriceHistory(24);

  const demandSparkline = useSparklineData(loadHistory);
  const priceSparkline = usePriceSparklineData(priceHistory);

  const isLoading = dashboardLoading;

  // Calculate renewables percentage
  const renewablesPercent = useMemo(() => {
    if (!dashboard) return 0;
    return (
      dashboard.hydro_percent +
      dashboard.wind_percent +
      dashboard.solar_percent +
      dashboard.biofuel_percent
    );
  }, [dashboard]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
      {/* Demand KPI */}
      <KPICard
        label="Ontario Demand"
        value={dashboard ? formatMW(dashboard.current_demand_mw).split(' ')[0] : '--'}
        unit={(dashboard?.current_demand_mw ?? 0) >= 1000 ? 'GW' : 'MW'}
        trendData={demandSparkline}
        currentValue={dashboard?.current_demand_mw}
        min24h={dashboard?.demand_24h_low_mw}
        max24h={dashboard?.demand_24h_high_mw}
        accentColor="#06b6d4"
        isLoading={isLoading}
      />

      {/* Price KPI */}
      <KPICard
        label="Market Price (HOEP)"
        value={dashboard ? `$${dashboard.current_price_hoep.toFixed(2)}` : '--'}
        unit="/MWh"
        trendData={priceSparkline}
        currentValue={dashboard?.current_price_hoep}
        min24h={dashboard?.price_24h_low}
        max24h={dashboard?.price_24h_high}
        accentColor={
          dashboard && dashboard.current_price_hoep > dashboard.price_24h_avg * 1.5
            ? '#f59e0b'
            : '#22c55e'
        }
        alertLevel={
          dashboard && dashboard.current_price_hoep > dashboard.price_24h_avg * 2
            ? 'warning'
            : 'normal'
        }
        isLoading={isLoading}
      />

      {/* Net Interchange KPI */}
      <KPICard
        label="Net Interchange"
        value={
          dashboard
            ? formatMW(Math.abs(dashboard.net_interchange_mw)).split(' ')[0]
            : '--'
        }
        unit={Math.abs(dashboard?.net_interchange_mw ?? 0) >= 1000 ? 'GW' : 'MW'}
        trend={dashboard?.is_exporting ? 'up' : 'down'}
        accentColor={dashboard?.is_exporting ? '#22d3ee' : '#f97316'}
        isLoading={isLoading}
      />

      {/* Nuclear KPI */}
      <KPICard
        label="Nuclear"
        value={dashboard ? formatPercent(dashboard.nuclear_percent).split('%')[0] : '--'}
        unit="%"
        accentColor="#a78bfa"
        isLoading={isLoading}
      />

      {/* Renewables KPI */}
      <KPICard
        label="Renewables"
        value={dashboard ? formatPercent(renewablesPercent).split('%')[0] : '--'}
        unit="%"
        accentColor="#34d399"
        isLoading={isLoading}
      />

      {/* Gas/Fossil KPI */}
      <KPICard
        label="Gas / Peaking"
        value={dashboard ? formatPercent(dashboard.gas_percent).split('%')[0] : '--'}
        unit="%"
        accentColor="#fb923c"
        alertLevel={dashboard && dashboard.gas_percent > 10 ? 'warning' : 'normal'}
        isLoading={isLoading}
      />
    </div>
  );
}

function MainVisualizationGrid() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      {/* Left Column: GA Predator takes priority */}
      <div className="lg:col-span-2">
        <GAPredatorGauge />
      </div>

      {/* Fuel Mix Treemap */}
      <FuelMixTreemap />

      {/* Intertie Flows */}
      <IntertieFlows />
    </div>
  );
}

function DispatchSection() {
  return (
    <div className="mb-6">
      <DispatchStackChart hours={24} showPrice={true} height={320} />
    </div>
  );
}

function SecondaryMetricsRow() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* System Frequency */}
      <SystemFrequencyTicker frequency={60.0} />

      {/* Cost Ticker - Financial Context */}
      <CostTicker />

      {/* Data Source */}
      <div className="cockpit-card p-4">
        <div className="data-label mb-2">Data Source</div>
        <div className="text-sm text-hmi-secondary">
          IESO (Independent Electricity System Operator)
        </div>
        <div className="text-xs text-hmi-muted mt-2">
          Real-time data updated every 5 minutes
        </div>
      </div>

      {/* Grid Status */}
      <div className="cockpit-card p-4">
        <div className="data-label mb-2">Grid Status</div>
        <div className="flex items-center gap-2">
          <div className="status-dot status-dot--live" />
          <span className="text-sm text-status-live">Nominal Operations</span>
        </div>
        <div className="text-xs text-hmi-muted mt-2">
          All systems operating within normal parameters
        </div>
      </div>
    </div>
  );
}

export default function CockpitDashboard() {
  return (
    <div className="space-y-6">
      <DashboardHeader />
      <KPIGrid />
      <MainVisualizationGrid />
      <DispatchSection />
      <SecondaryMetricsRow />
    </div>
  );
}
