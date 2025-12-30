'use client';

import { useMemo } from 'react';
import { useInterties, useDashboard } from '@/hooks/useGridData';
import { cn, formatMW, formatPrice } from '@/lib/utils';
import type { IntertieData } from '@/types/grid';
import {
  BoltIcon,
  UserIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from '@heroicons/react/24/solid';

// Interconnector arc visualization
function InterconnectorGauge({
  flow,
  importLimit,
  exportLimit,
  isImporting,
  isCongested,
}: {
  flow: number;
  importLimit: number;
  exportLimit: number;
  isImporting: boolean;
  isCongested: boolean;
}) {
  // Calculate arc percentage (0-100)
  const limit = isImporting ? Math.abs(importLimit) : Math.abs(exportLimit);
  const percentage = limit > 0 ? Math.min(100, (Math.abs(flow) / limit) * 100) : 0;

  // Arc path calculation
  const radius = 28;
  const circumference = Math.PI * radius; // Half circle
  const strokeDashoffset = circumference - (circumference * percentage) / 100;

  // Color based on direction and congestion
  const arcColor = isCongested
    ? '#ef4444'
    : isImporting
    ? '#f97316'
    : '#22d3ee';

  return (
    <svg viewBox="0 0 70 45" className="w-full h-auto">
      {/* Background arc */}
      <path
        d="M 6 40 A 28 28 0 0 1 64 40"
        fill="none"
        stroke="var(--cockpit-border)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Value arc */}
      <path
        d="M 6 40 A 28 28 0 0 1 64 40"
        fill="none"
        stroke={arcColor}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${circumference}`}
        strokeDashoffset={strokeDashoffset}
        className={cn(isCongested && 'animate-pulse')}
      />
      {/* Value text */}
      <text
        x="35"
        y="38"
        textAnchor="middle"
        className="text-[11px] font-data tabular-nums"
        fill={arcColor}
      >
        {Math.abs(flow).toLocaleString()}
      </text>
    </svg>
  );
}

// Flow direction arrow
function FlowArrow({
  direction,
  isHighlighted,
}: {
  direction: 'in' | 'out';
  isHighlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-center gap-0.5 px-2 py-1 rounded transition-colors',
        isHighlighted
          ? direction === 'in'
            ? 'text-flow-import bg-flow-import/20'
            : 'text-flow-export bg-flow-export/20'
          : 'text-hmi-muted'
      )}
    >
      {direction === 'in' ? (
        <>
          <ArrowLeftIcon className="h-3 w-3" />
          <ArrowLeftIcon className="h-3 w-3" />
        </>
      ) : (
        <>
          <ArrowRightIcon className="h-3 w-3" />
          <ArrowRightIcon className="h-3 w-3" />
        </>
      )}
    </div>
  );
}

// Demand vs Generation bar
function DemandGenerationBar({
  demand,
  generation,
  maxValue,
}: {
  demand: number;
  generation: number;
  maxValue: number;
}) {
  const demandPercent = Math.min(100, (demand / maxValue) * 100);
  const genPercent = Math.min(100, (generation / maxValue) * 100);

  return (
    <div className="space-y-1.5">
      {/* Demand bar */}
      <div className="flex items-center gap-2">
        <div className="w-4 flex-shrink-0">
          <UserIcon className="h-3 w-3 text-hmi-muted" />
        </div>
        <div className="flex-1 h-2.5 bg-cockpit-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-500"
            style={{ width: `${demandPercent}%` }}
          />
        </div>
        <span className="text-[10px] font-data tabular-nums text-hmi-secondary w-14 text-right">
          {formatMW(demand)}
        </span>
      </div>
      {/* Generation bar */}
      <div className="flex items-center gap-2">
        <div className="w-4 flex-shrink-0">
          <BoltIcon className="h-3 w-3 text-hmi-muted" />
        </div>
        <div className="flex-1 h-2.5 bg-cockpit-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
            style={{ width: `${genPercent}%` }}
          />
        </div>
        <span className="text-[10px] font-data tabular-nums text-hmi-secondary w-14 text-right">
          {formatMW(generation)}
        </span>
      </div>
    </div>
  );
}

// Region card component (for Ontario and external regions)
function RegionCard({
  name,
  price,
  demand,
  generation,
  maxValue,
  isMain = false,
  isNegativePrice = false,
}: {
  name: string;
  price: number;
  demand?: number;
  generation?: number;
  maxValue?: number;
  isMain?: boolean;
  isNegativePrice?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border transition-all',
        isMain
          ? 'bg-cockpit-surface border-status-live/50 shadow-lg'
          : 'bg-cockpit-elevated border-cockpit-border'
      )}
    >
      <div className="p-3">
        {/* Region name */}
        <div className="text-center mb-2">
          <span
            className={cn(
              'text-xs font-semibold uppercase tracking-wider',
              isMain ? 'text-status-live' : 'text-hmi-primary'
            )}
          >
            {name}
          </span>
        </div>

        {/* Price */}
        <div className="text-center mb-2">
          <div className="text-[9px] text-hmi-muted uppercase">HOEP</div>
          <div
            className={cn(
              'font-data text-lg tabular-nums font-bold',
              isNegativePrice
                ? 'text-blue-400'
                : price > 100
                ? 'text-alert-warning'
                : 'text-hmi-primary'
            )}
          >
            {formatPrice(price)}
          </div>
        </div>

        {/* Demand vs Generation (only for Ontario) */}
        {demand !== undefined && generation !== undefined && maxValue && (
          <div className="pt-2 border-t border-cockpit-border">
            <div className="text-[8px] text-hmi-muted uppercase text-center mb-1">
              Demand vs Generation
            </div>
            <DemandGenerationBar
              demand={demand}
              generation={generation}
              maxValue={maxValue}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// Interconnector component
function Interconnector({
  name,
  flow,
  importLimit,
  exportLimit,
  direction,
  isVertical = false,
}: {
  name: string;
  flow: number;
  importLimit: number;
  exportLimit: number;
  direction: 'import' | 'export' | 'neutral';
  isVertical?: boolean;
}) {
  const isImporting = direction === 'import';
  const congestionPercent =
    direction === 'import'
      ? Math.abs(importLimit) > 0
        ? (Math.abs(flow) / Math.abs(importLimit)) * 100
        : 0
      : Math.abs(exportLimit) > 0
      ? (Math.abs(flow) / Math.abs(exportLimit)) * 100
      : 0;
  const isCongested = congestionPercent >= 90;

  return (
    <div
      className={cn(
        'flex items-center gap-2',
        isVertical ? 'flex-col' : 'flex-row'
      )}
    >
      {/* Interconnector info */}
      <div
        className={cn(
          'text-center',
          isVertical ? 'order-1' : ''
        )}
      >
        <div className="text-[9px] text-hmi-muted font-medium mb-1">{name}</div>
        <div className="w-16">
          <InterconnectorGauge
            flow={flow}
            importLimit={importLimit}
            exportLimit={exportLimit}
            isImporting={isImporting}
            isCongested={isCongested}
          />
        </div>
        <div className="flex justify-between text-[8px] text-hmi-muted mt-0.5 px-1">
          <span>{Math.abs(importLimit).toLocaleString()}</span>
          <span>{Math.abs(exportLimit).toLocaleString()}</span>
        </div>
      </div>

      {/* Flow arrow */}
      <FlowArrow
        direction={isImporting ? 'in' : 'out'}
        isHighlighted={Math.abs(flow) > 100}
      />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="cockpit-card">
      <div className="skeleton h-6 w-40 mb-4 rounded" />
      <div className="grid grid-cols-3 gap-4">
        <div className="skeleton h-24 rounded" />
        <div className="skeleton h-32 rounded" />
        <div className="skeleton h-24 rounded" />
      </div>
      <div className="skeleton h-16 w-full mt-4 rounded" />
    </div>
  );
}

export function IntertieFlows() {
  const { data: intertieData, isLoading: intertiesLoading } = useInterties();
  const { data: dashboardData, isLoading: dashboardLoading } = useDashboard();

  const isLoading = intertiesLoading || dashboardLoading;

  // Process intertie data
  const interties = useMemo(() => {
    if (!intertieData?.interties) return {};

    const result: Record<string, IntertieData> = {};
    intertieData.interties.forEach((i: IntertieData) => {
      const key = i.connected_region.toLowerCase().replace(/\s+/g, '-');
      result[key] = i;
    });
    return result;
  }, [intertieData]);

  // Calculate total generation
  const totalGeneration = useMemo(() => {
    if (!dashboardData) return 0;
    return dashboardData.current_demand_mw + (dashboardData.is_exporting ? dashboardData.net_interchange_mw : -dashboardData.net_interchange_mw);
  }, [dashboardData]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!intertieData || !dashboardData) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">
          Intertie Flows
        </h3>
        <p className="text-hmi-muted">Unable to load intertie data</p>
      </div>
    );
  }

  // Get specific interties
  const quebec = interties['quebec'];
  const newYork = interties['new-york'] || interties['newyork'];
  const michigan = interties['michigan'];
  const manitoba = interties['manitoba'];
  const minnesota = interties['minnesota'];

  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-hmi-primary">
            Intertie Overview
          </h3>
          <p className="text-xs text-hmi-muted">
            Real-time power exchange with neighbors
          </p>
        </div>
        <div className="text-right">
          <div className="data-label">Net Flow</div>
          <div
            className={cn(
              'font-data text-lg tabular-nums',
              dashboardData.is_exporting ? 'text-flow-export' : 'text-flow-import'
            )}
          >
            {dashboardData.is_exporting ? '+' : '-'}
            {formatMW(Math.abs(dashboardData.net_interchange_mw))}
          </div>
        </div>
      </div>

      {/* Main grid layout - NEM-inspired */}
      <div className="grid grid-cols-3 gap-3">
        {/* Row 1: Manitoba (spans 3 cols centered) */}
        <div className="col-span-3 flex justify-center">
          <div className="flex items-center gap-3">
            {manitoba && (
              <>
                <RegionCard
                  name="Manitoba"
                  price={dashboardData.current_price_hoep - 5} // Simulated differential
                  isNegativePrice={false}
                />
                <Interconnector
                  name="MB-ON"
                  flow={manitoba.scheduled_flow_mw}
                  importLimit={manitoba.max_import_mw}
                  exportLimit={manitoba.max_export_mw}
                  direction={manitoba.flow_direction}
                />
              </>
            )}
          </div>
        </div>

        {/* Row 2: Michigan | Ontario | Quebec/NY */}
        <div className="flex items-center justify-end">
          {michigan && (
            <div className="flex items-center gap-2">
              <RegionCard
                name="Michigan"
                price={dashboardData.current_price_hoep + 8}
              />
              <Interconnector
                name="MI-ON"
                flow={michigan.scheduled_flow_mw}
                importLimit={michigan.max_import_mw}
                exportLimit={michigan.max_export_mw}
                direction={michigan.flow_direction}
              />
            </div>
          )}
        </div>

        {/* Ontario Center */}
        <div className="flex items-center justify-center">
          <RegionCard
            name="Ontario"
            price={dashboardData.current_price_hoep}
            demand={dashboardData.current_demand_mw}
            generation={totalGeneration}
            maxValue={Math.max(dashboardData.current_demand_mw, totalGeneration) * 1.2}
            isMain
          />
        </div>

        <div className="flex items-center justify-start">
          <div className="space-y-2">
            {quebec && (
              <div className="flex items-center gap-2">
                <Interconnector
                  name="QC-ON"
                  flow={quebec.scheduled_flow_mw}
                  importLimit={quebec.max_import_mw}
                  exportLimit={quebec.max_export_mw}
                  direction={quebec.flow_direction}
                />
                <RegionCard
                  name="Quebec"
                  price={dashboardData.current_price_hoep - 12}
                  isNegativePrice={dashboardData.current_price_hoep - 12 < 0}
                />
              </div>
            )}
            {newYork && (
              <div className="flex items-center gap-2">
                <Interconnector
                  name="NY-ON"
                  flow={newYork.scheduled_flow_mw}
                  importLimit={newYork.max_import_mw}
                  exportLimit={newYork.max_export_mw}
                  direction={newYork.flow_direction}
                />
                <RegionCard
                  name="New York"
                  price={dashboardData.current_price_hoep + 15}
                />
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Minnesota centered */}
        <div className="col-span-3 flex justify-center">
          {minnesota && (
            <div className="flex items-center gap-3">
              <Interconnector
                name="MN-ON"
                flow={minnesota.scheduled_flow_mw}
                importLimit={minnesota.max_import_mw}
                exportLimit={minnesota.max_export_mw}
                direction={minnesota.flow_direction}
                isVertical
              />
              <RegionCard
                name="Minnesota"
                price={dashboardData.current_price_hoep + 3}
              />
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between mt-4 pt-4 border-t border-cockpit-border">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1.5 rounded-full bg-flow-export" />
            <span className="text-[10px] text-hmi-secondary">Export</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1.5 rounded-full bg-flow-import" />
            <span className="text-[10px] text-hmi-secondary">Import</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1.5 rounded-full bg-alert-critical animate-pulse" />
            <span className="text-[10px] text-hmi-secondary">Congested</span>
          </div>
        </div>
        <div className="text-[10px] text-hmi-muted">
          {dashboardData.is_exporting ? 'Net Exporter' : 'Net Importer'}
        </div>
      </div>
    </div>
  );
}
