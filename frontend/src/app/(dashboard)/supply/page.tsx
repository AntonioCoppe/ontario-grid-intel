'use client';

import { useDashboard, useFuelMix } from '@/hooks/useGridData';
import { FuelMixTreemap, DispatchStackChart, KPICard } from '@/components/hmi';
import { formatMW, formatPercent } from '@/lib/utils';

function SupplyHeader() {
  const { data: dashboard } = useDashboard();
  const { data: fuelMix } = useFuelMix();

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-hmi-primary">Supply</h1>
        <p className="text-sm text-hmi-muted mt-1">
          Generation Mix & Dispatch Analysis
        </p>
      </div>
      {fuelMix && (
        <div className="text-right">
          <div className="data-label">Total Generation</div>
          <div className="font-data text-kpi-sm tabular-nums text-status-live">
            {formatMW(fuelMix.total_generation_mw)}
          </div>
        </div>
      )}
    </div>
  );
}

function FuelBreakdownKPIs() {
  const { data: dashboard, isLoading } = useDashboard();

  const fuelTypes = [
    { key: 'nuclear', label: 'Nuclear', color: '#a78bfa' },
    { key: 'hydro', label: 'Hydro', color: '#22d3ee' },
    { key: 'wind', label: 'Wind', color: '#34d399' },
    { key: 'solar', label: 'Solar', color: '#fbbf24' },
    { key: 'gas', label: 'Gas', color: '#fb923c' },
    { key: 'biofuel', label: 'Biofuel', color: '#a3e635' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
      {fuelTypes.map((fuel) => {
        const percentKey = `${fuel.key}_percent` as keyof typeof dashboard;
        const value = dashboard ? (dashboard[percentKey] as number) : 0;

        return (
          <KPICard
            key={fuel.key}
            label={fuel.label}
            value={dashboard ? formatPercent(value).split('%')[0] : '--'}
            unit="%"
            accentColor={fuel.color}
            isLoading={isLoading}
          />
        );
      })}
    </div>
  );
}

function GenerationDetails() {
  const { data: fuelMix, isLoading } = useFuelMix();

  if (isLoading || !fuelMix) {
    return (
      <div className="cockpit-card">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-48 w-full rounded" />
      </div>
    );
  }

  const total = fuelMix.total_generation_mw;

  return (
    <div className="cockpit-card">
      <h3 className="text-lg font-semibold text-hmi-primary mb-4">
        Generation by Source
      </h3>
      <div className="space-y-3">
        {fuelMix.fuel_mix
          .sort((a, b) => b.output_mw - a.output_mw)
          .map((fuel) => {
            const percent = (fuel.output_mw / total) * 100;
            return (
              <div key={fuel.fuel_id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: fuel.color_hex }}
                    />
                    <span className="text-sm text-hmi-primary">{fuel.fuel_name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-data text-sm tabular-nums text-hmi-secondary">
                      {formatMW(fuel.output_mw)}
                    </span>
                    <span className="font-data text-sm tabular-nums text-hmi-primary w-16 text-right">
                      {percent.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2 bg-cockpit-bg rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${percent}%`,
                      backgroundColor: fuel.color_hex,
                    }}
                  />
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function CapacityFactors() {
  const { data: fuelMix, isLoading } = useFuelMix();

  if (isLoading || !fuelMix) {
    return (
      <div className="cockpit-card">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-48 w-full rounded" />
      </div>
    );
  }

  return (
    <div className="cockpit-card">
      <h3 className="text-lg font-semibold text-hmi-primary mb-4">
        Capacity Factors
      </h3>
      <p className="text-sm text-hmi-muted mb-4">
        Current output as percentage of installed capacity
      </p>
      <div className="grid grid-cols-2 gap-4">
        {fuelMix.fuel_mix
          .filter((fuel) => fuel.capacity_factor !== undefined)
          .map((fuel) => (
            <div
              key={fuel.fuel_id}
              className="cockpit-elevated p-3 rounded-lg"
            >
              <div className="flex items-center gap-2 mb-2">
                <div
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: fuel.color_hex }}
                />
                <span className="text-sm text-hmi-secondary">{fuel.fuel_name}</span>
              </div>
              <div className="font-data text-xl tabular-nums text-hmi-primary">
                {((fuel.capacity_factor || 0) * 100).toFixed(1)}%
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

export default function SupplyPage() {
  return (
    <div className="space-y-6">
      <SupplyHeader />
      <FuelBreakdownKPIs />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FuelMixTreemap />
        <GenerationDetails />
      </div>

      <DispatchStackChart hours={48} showPrice={true} height={400} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CapacityFactors />
        <div className="cockpit-card">
          <h3 className="text-lg font-semibold text-hmi-primary mb-4">
            Renewable Curtailment
          </h3>
          <p className="text-sm text-hmi-muted">
            Curtailment analysis features coming soon. This section will show
            instances where renewable generation was curtailed due to grid
            constraints or surplus baseload conditions.
          </p>
        </div>
      </div>
    </div>
  );
}
