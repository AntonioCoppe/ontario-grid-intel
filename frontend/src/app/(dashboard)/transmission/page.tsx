'use client';

import { useDashboard, useInterties } from '@/hooks/useGridData';
import { IntertieFlows, LMPHeatmap, KPICard } from '@/components/hmi';
import { formatMW } from '@/lib/utils';
import { cn } from '@/lib/utils';

function TransmissionHeader() {
  const { data: dashboard } = useDashboard();

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-hmi-primary">Transmission</h1>
        <p className="text-sm text-hmi-muted mt-1">
          Intertie Flows & Grid Congestion
        </p>
      </div>
      {dashboard && (
        <div className="text-right">
          <div className="data-label">Net Interchange</div>
          <div
            className={cn(
              'font-data text-kpi-sm tabular-nums',
              dashboard.is_exporting ? 'text-flow-export' : 'text-flow-import'
            )}
          >
            {dashboard.is_exporting ? '+' : '-'}
            {formatMW(Math.abs(dashboard.net_interchange_mw))}
          </div>
          <div className="text-xs text-hmi-muted mt-1">
            {dashboard.is_exporting ? 'Exporting' : 'Importing'}
          </div>
        </div>
      )}
    </div>
  );
}

function IntertieKPIs() {
  const { data: intertieData, isLoading } = useInterties();
  const { data: dashboard } = useDashboard();

  if (isLoading || !intertieData) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="cockpit-card animate-pulse">
            <div className="skeleton h-4 w-20 mb-2 rounded" />
            <div className="skeleton h-8 w-24 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      {intertieData.interties.map((intertie) => (
        <KPICard
          key={intertie.intertie_id}
          label={intertie.connected_region}
          value={formatMW(Math.abs(intertie.scheduled_flow_mw)).split(' ')[0]}
          unit={Math.abs(intertie.scheduled_flow_mw) >= 1000 ? 'GW' : 'MW'}
          trend={intertie.flow_direction === 'export' ? 'up' : intertie.flow_direction === 'import' ? 'down' : 'neutral'}
          alertLevel={intertie.congestion_percent > 90 ? 'critical' : intertie.congestion_percent > 70 ? 'warning' : 'normal'}
          accentColor={
            intertie.flow_direction === 'export'
              ? '#22d3ee'
              : intertie.flow_direction === 'import'
              ? '#f97316'
              : '#64748b'
          }
          isLoading={false}
        />
      ))}
    </div>
  );
}

function IntertieTable() {
  const { data: intertieData, isLoading } = useInterties();

  if (isLoading || !intertieData) {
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
        Intertie Details
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-hmi-muted uppercase tracking-wider border-b border-cockpit-border">
              <th className="py-2 pr-4">Connection</th>
              <th className="py-2 pr-4">Flow</th>
              <th className="py-2 pr-4">Direction</th>
              <th className="py-2 pr-4">Congestion</th>
              <th className="py-2 pr-4">Capacity</th>
            </tr>
          </thead>
          <tbody>
            {intertieData.interties.map((intertie) => (
              <tr
                key={intertie.intertie_id}
                className="border-b border-cockpit-border/50 hover:bg-cockpit-elevated transition-colors"
              >
                <td className="py-3 pr-4 text-sm text-hmi-primary">
                  {intertie.connected_region}
                </td>
                <td className="py-3 pr-4">
                  <span className="font-data text-sm tabular-nums text-hmi-primary">
                    {formatMW(Math.abs(intertie.scheduled_flow_mw))}
                  </span>
                </td>
                <td className="py-3 pr-4">
                  <span
                    className={cn(
                      'text-xs px-2 py-1 rounded-full capitalize',
                      intertie.flow_direction === 'export'
                        ? 'bg-flow-export/20 text-flow-export'
                        : intertie.flow_direction === 'import'
                        ? 'bg-flow-import/20 text-flow-import'
                        : 'bg-cockpit-elevated text-hmi-secondary'
                    )}
                  >
                    {intertie.flow_direction}
                  </span>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-2 bg-cockpit-bg rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          intertie.congestion_percent >= 90
                            ? 'bg-alert-critical'
                            : intertie.congestion_percent >= 70
                            ? 'bg-alert-warning'
                            : 'bg-status-live'
                        )}
                        style={{ width: `${Math.min(100, intertie.congestion_percent)}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        'font-data text-xs tabular-nums',
                        intertie.congestion_percent >= 90
                          ? 'text-alert-critical'
                          : intertie.congestion_percent >= 70
                          ? 'text-alert-warning'
                          : 'text-hmi-secondary'
                      )}
                    >
                      {intertie.congestion_percent.toFixed(0)}%
                    </span>
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <div className="text-xs text-hmi-muted">
                    <div>Import: {formatMW(intertie.max_import_mw)}</div>
                    <div>Export: {formatMW(intertie.max_export_mw)}</div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CongestionAnalysis() {
  return (
    <div className="cockpit-card">
      <h3 className="text-lg font-semibold text-hmi-primary mb-4">
        Congestion Analysis
      </h3>
      <p className="text-sm text-hmi-muted mb-4">
        Monitor transmission constraints and their impact on market prices
      </p>
      <div className="grid grid-cols-2 gap-4">
        <div className="cockpit-elevated p-4 rounded-lg">
          <div className="data-label mb-2">Active Constraints</div>
          <div className="font-data text-xl tabular-nums text-hmi-primary">0</div>
          <div className="text-xs text-hmi-muted mt-1">No active transmission limits</div>
        </div>
        <div className="cockpit-elevated p-4 rounded-lg">
          <div className="data-label mb-2">Binding Constraints</div>
          <div className="font-data text-xl tabular-nums text-hmi-primary">0</div>
          <div className="text-xs text-hmi-muted mt-1">No binding thermal limits</div>
        </div>
      </div>
    </div>
  );
}

export default function TransmissionPage() {
  return (
    <div className="space-y-6">
      <TransmissionHeader />
      <IntertieKPIs />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <IntertieFlows />
        <LMPHeatmap />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <IntertieTable />
        <CongestionAnalysis />
      </div>
    </div>
  );
}
