'use client';

import { useState, useMemo } from 'react';
import { useShadowPriceHeatmap } from '@/hooks/useGridData';
import { cn, formatPrice } from '@/lib/utils';

/**
 * Ontario Electricity Zones - Schematic Layout
 *
 * This is a topological schematic representation optimized for HP-HMI readability.
 * Zones are positioned to reflect their approximate geographic relationships
 * while maintaining clean geometry for quick visual parsing.
 *
 * Layout (North at top):
 *   ┌─────────────┬─────────────┐
 *   │  Northwest  │  Northeast  │
 *   ├──────┬──────┼──────┬──────┤
 *   │ Bruce│ West │ East │Ottawa│
 *   ├──────┼──────┴──────┼──────┤
 *   │  SW  │   Toronto   │Niagara
 *   └──────┴─────────────┴──────┘
 */

interface ZoneConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  shortLabel?: string;
}

// Grid-based schematic layout (viewBox: 0 0 400 280)
const ONTARIO_ZONES: Record<string, ZoneConfig> = {
  Northwest: {
    x: 20,
    y: 20,
    width: 175,
    height: 70,
    label: 'Northwest',
    shortLabel: 'NW',
  },
  Northeast: {
    x: 205,
    y: 20,
    width: 175,
    height: 70,
    label: 'Northeast',
    shortLabel: 'NE',
  },
  Bruce: {
    x: 20,
    y: 100,
    width: 85,
    height: 60,
    label: 'Bruce',
  },
  West: {
    x: 115,
    y: 100,
    width: 85,
    height: 60,
    label: 'West',
  },
  East: {
    x: 210,
    y: 100,
    width: 85,
    height: 60,
    label: 'East',
  },
  Ottawa: {
    x: 305,
    y: 100,
    width: 75,
    height: 60,
    label: 'Ottawa',
  },
  Southwest: {
    x: 20,
    y: 170,
    width: 100,
    height: 70,
    label: 'Southwest',
    shortLabel: 'SW',
  },
  Toronto: {
    x: 130,
    y: 170,
    width: 150,
    height: 70,
    label: 'Toronto',
    shortLabel: 'GTA',
  },
  Niagara: {
    x: 290,
    y: 170,
    width: 90,
    height: 70,
    label: 'Niagara',
  },
};

// Transmission interconnections between zones
const ZONE_CONNECTIONS = [
  { from: 'Northwest', to: 'Northeast' },
  { from: 'Northwest', to: 'Bruce' },
  { from: 'Northwest', to: 'West' },
  { from: 'Northeast', to: 'East' },
  { from: 'Northeast', to: 'Ottawa' },
  { from: 'Bruce', to: 'West' },
  { from: 'Bruce', to: 'Southwest' },
  { from: 'West', to: 'Toronto' },
  { from: 'West', to: 'East' },
  { from: 'East', to: 'Ottawa' },
  { from: 'East', to: 'Toronto' },
  { from: 'Southwest', to: 'Toronto' },
  { from: 'Toronto', to: 'Niagara' },
  { from: 'East', to: 'Niagara' },
];

interface ZoneData {
  name: string;
  shadowPrice: number;
  status: 'surplus' | 'balanced' | 'deficit';
}

interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  zone: ZoneData | null;
}

function getZoneColor(shadowPrice: number, avgPrice: number): string {
  const deviation = shadowPrice - avgPrice;
  const maxDeviation = 50;

  if (Math.abs(deviation) < 5) {
    return '#475569'; // Slate-600 - Neutral
  }

  if (deviation < 0) {
    // Surplus (blue scale) - lower price = excess generation
    const intensity = Math.min(1, Math.abs(deviation) / maxDeviation);
    return `rgba(59, 130, 246, ${0.4 + intensity * 0.6})`; // Blue with varying opacity
  } else {
    // Scarcity (red scale) - higher price = constrained
    const intensity = Math.min(1, deviation / maxDeviation);
    return `rgba(239, 68, 68, ${0.4 + intensity * 0.6})`; // Red with varying opacity
  }
}

function getZoneGlow(shadowPrice: number, avgPrice: number): string {
  const deviation = shadowPrice - avgPrice;
  if (Math.abs(deviation) < 10) return 'none';

  if (deviation < -20) {
    return '0 0 15px rgba(59, 130, 246, 0.5)';
  } else if (deviation > 20) {
    return '0 0 15px rgba(239, 68, 68, 0.5)';
  }
  return 'none';
}

function ZoneTooltip({ tooltip }: { tooltip: TooltipState }) {
  if (!tooltip.visible || !tooltip.zone) return null;

  const { zone } = tooltip;

  return (
    <div
      className="hmi-tooltip fixed z-tooltip pointer-events-none min-w-[160px]"
      style={{
        left: Math.min(tooltip.x + 15, window.innerWidth - 200),
        top: tooltip.y - 10,
      }}
    >
      <div className="hmi-tooltip__title">{zone.name}</div>
      <div className="space-y-1">
        <div className="hmi-tooltip__row">
          <span className="hmi-tooltip__label">Shadow Price</span>
          <span
            className={cn(
              'hmi-tooltip__value font-semibold',
              zone.shadowPrice < 0 ? 'text-blue-400' :
              zone.shadowPrice > 20 ? 'text-alert-critical' : 'text-hmi-primary'
            )}
          >
            {formatPrice(zone.shadowPrice)}
          </span>
        </div>
        <div className="hmi-tooltip__row">
          <span className="hmi-tooltip__label">Status</span>
          <span
            className={cn(
              'text-xs px-2 py-0.5 rounded-full',
              zone.status === 'surplus'
                ? 'bg-blue-500/20 text-blue-400'
                : zone.status === 'deficit'
                ? 'bg-red-500/20 text-red-400'
                : 'bg-slate-500/20 text-slate-400'
            )}
          >
            {zone.status}
          </span>
        </div>
      </div>
    </div>
  );
}

function ConnectionLines({ zoneDataMap, avgPrice }: {
  zoneDataMap: Map<string, ZoneData>;
  avgPrice: number;
}) {
  return (
    <g className="connections" opacity={0.3}>
      {ZONE_CONNECTIONS.map(({ from, to }, idx) => {
        const fromZone = ONTARIO_ZONES[from];
        const toZone = ONTARIO_ZONES[to];
        if (!fromZone || !toZone) return null;

        const fromX = fromZone.x + fromZone.width / 2;
        const fromY = fromZone.y + fromZone.height / 2;
        const toX = toZone.x + toZone.width / 2;
        const toY = toZone.y + toZone.height / 2;

        return (
          <line
            key={`${from}-${to}-${idx}`}
            x1={fromX}
            y1={fromY}
            x2={toX}
            y2={toY}
            stroke="var(--cockpit-border)"
            strokeWidth={1}
            strokeDasharray="4 2"
          />
        );
      })}
    </g>
  );
}

function ZoneRect({
  zoneName,
  config,
  zoneData,
  avgPrice,
  onMouseEnter,
  onMouseLeave,
}: {
  zoneName: string;
  config: ZoneConfig;
  zoneData?: ZoneData;
  avgPrice: number;
  onMouseEnter: (e: React.MouseEvent, name: string) => void;
  onMouseLeave: () => void;
}) {
  const color = zoneData ? getZoneColor(zoneData.shadowPrice, avgPrice) : '#334155';
  const glow = zoneData ? getZoneGlow(zoneData.shadowPrice, avgPrice) : 'none';
  const isHighPrice = zoneData && zoneData.shadowPrice > avgPrice + 20;
  const isLowPrice = zoneData && zoneData.shadowPrice < avgPrice - 20;

  return (
    <g
      className="zone-group cursor-pointer"
      onMouseEnter={(e) => onMouseEnter(e, zoneName)}
      onMouseLeave={onMouseLeave}
    >
      {/* Zone Rectangle */}
      <rect
        x={config.x}
        y={config.y}
        width={config.width}
        height={config.height}
        rx={6}
        fill={color}
        stroke={isHighPrice ? '#ef4444' : isLowPrice ? '#3b82f6' : 'var(--cockpit-border)'}
        strokeWidth={isHighPrice || isLowPrice ? 2 : 1}
        className="transition-all duration-300"
        style={{ filter: glow !== 'none' ? `drop-shadow(${glow})` : undefined }}
      />

      {/* Zone Label */}
      <text
        x={config.x + config.width / 2}
        y={config.y + config.height / 2 - (zoneData ? 6 : 0)}
        textAnchor="middle"
        dominantBaseline="middle"
        className="text-[11px] font-semibold pointer-events-none"
        fill="var(--hmi-primary)"
      >
        {config.width < 100 ? (config.shortLabel || config.label) : config.label}
      </text>

      {/* Price Value */}
      {zoneData && (
        <text
          x={config.x + config.width / 2}
          y={config.y + config.height / 2 + 10}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-[12px] font-data tabular-nums pointer-events-none"
          fill={
            zoneData.shadowPrice < 0 ? '#60a5fa' :
            zoneData.shadowPrice > 30 ? '#f87171' :
            'var(--hmi-secondary)'
          }
        >
          ${zoneData.shadowPrice.toFixed(0)}
        </text>
      )}

      {/* Status Indicator Dot */}
      {zoneData && (zoneData.status === 'surplus' || zoneData.status === 'deficit') && (
        <circle
          cx={config.x + config.width - 10}
          cy={config.y + 10}
          r={4}
          fill={zoneData.status === 'surplus' ? '#3b82f6' : '#ef4444'}
          className={zoneData.status === 'deficit' ? 'animate-pulse' : ''}
        />
      )}
    </g>
  );
}

function LoadingSkeleton() {
  return (
    <div className="cockpit-card">
      <div className="skeleton h-6 w-48 mb-4 rounded" />
      <div className="skeleton h-[280px] w-full rounded" />
    </div>
  );
}

export function LMPHeatmap() {
  const { data: heatmapData, isLoading, error } = useShadowPriceHeatmap();
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    zone: null,
  });

  const zoneDataMap = useMemo(() => {
    if (!heatmapData?.zones) return new Map<string, ZoneData>();

    const map = new Map<string, ZoneData>();
    heatmapData.zones.forEach((zone) => {
      map.set(zone.name, {
        name: zone.name,
        shadowPrice: zone.shadow_price,
        status: zone.status,
      });
    });
    return map;
  }, [heatmapData]);

  const avgPrice = heatmapData?.ontario_avg_shadow_price || 0;

  const handleMouseEnter = (e: React.MouseEvent, zoneName: string) => {
    const zone = zoneDataMap.get(zoneName);
    if (zone) {
      setTooltip({
        visible: true,
        x: e.clientX,
        y: e.clientY,
        zone,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (tooltip.visible) {
      setTooltip((prev) => ({
        ...prev,
        x: e.clientX,
        y: e.clientY,
      }));
    }
  };

  const handleMouseLeave = () => {
    setTooltip((prev) => ({ ...prev, visible: false }));
  };

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (error || !heatmapData) {
    return (
      <div className="cockpit-card">
        <h3 className="text-lg font-semibold text-hmi-primary mb-4">
          Zonal Pricing
        </h3>
        <div className="h-[280px] flex items-center justify-center">
          <p className="text-hmi-muted">Unable to load pricing data</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cockpit-card">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-hmi-primary">
            Zonal Pricing Map
          </h3>
          <p className="text-xs text-hmi-muted">
            Shadow prices by IESO zone
          </p>
        </div>
        <div className="text-right">
          <div className="data-label">Ontario Avg</div>
          <div className="font-data text-xl tabular-nums text-status-live">
            {formatPrice(avgPrice)}
          </div>
        </div>
      </div>

      {/* Schematic Map */}
      <div className="relative bg-cockpit-bg rounded-lg p-2">
        <svg
          viewBox="0 0 400 260"
          className="w-full h-auto"
          onMouseMove={handleMouseMove}
        >
          {/* Grid Background Pattern */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="var(--cockpit-border)"
                strokeWidth="0.5"
                opacity="0.3"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* Connection Lines (behind zones) */}
          <ConnectionLines zoneDataMap={zoneDataMap} avgPrice={avgPrice} />

          {/* Zone Rectangles */}
          {Object.entries(ONTARIO_ZONES).map(([zoneName, config]) => (
            <ZoneRect
              key={zoneName}
              zoneName={zoneName}
              config={config}
              zoneData={zoneDataMap.get(zoneName)}
              avgPrice={avgPrice}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            />
          ))}

          {/* Compass Rose */}
          <g transform="translate(375, 25)">
            <circle r="15" fill="var(--cockpit-surface)" stroke="var(--cockpit-border)" strokeWidth="1" />
            <text y="1" textAnchor="middle" className="text-[10px] font-bold" fill="var(--hmi-secondary)">
              N
            </text>
            <path d="M 0 -10 L 3 -4 L 0 -6 L -3 -4 Z" fill="var(--hmi-secondary)" />
          </g>

          {/* Region Labels */}
          <text x="10" y="12" className="text-[9px]" fill="var(--hmi-muted)">
            Northern Ontario
          </text>
          <text x="10" y="250" className="text-[9px]" fill="var(--hmi-muted)">
            Southern Ontario
          </text>
        </svg>

        {/* Tooltip */}
        <ZoneTooltip tooltip={tooltip} />
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between mt-4 pt-4 border-t border-cockpit-border">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-blue-500/60 border border-blue-500" />
            <span className="text-xs text-hmi-secondary">Surplus</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-slate-600 border border-slate-500" />
            <span className="text-xs text-hmi-secondary">Balanced</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-red-500/60 border border-red-500" />
            <span className="text-xs text-hmi-secondary">Scarcity</span>
          </div>
        </div>
        <div className="text-xs text-hmi-muted">
          Prices in $/MWh
        </div>
      </div>
    </div>
  );
}
