'use client';

import { useMemo, useState } from 'react';
import { Treemap, ResponsiveContainer, Tooltip } from 'recharts';
import { useFuelMix } from '@/hooks/useGridData';
import { cn, formatMW, formatPercent } from '@/lib/utils';

// HP-HMI Muted Pastel Fuel Colors
const FUEL_COLORS: Record<string, string> = {
  nuclear: '#a78bfa',
  hydro: '#22d3ee',
  wind: '#34d399',
  solar: '#fbbf24',
  gas: '#fb923c',
  biofuel: '#a3e635',
};

// Fuel category groupings for hierarchical display
const FUEL_CATEGORIES: Record<string, string[]> = {
  Baseload: ['nuclear'],
  Renewables: ['hydro', 'wind', 'solar', 'biofuel'],
  Peaking: ['gas'],
};

interface TreemapNode {
  name: string;
  value: number;
  color: string;
  percent: number;
  children?: TreemapNode[];
}

interface TooltipPayload {
  payload: {
    name: string;
    value: number;
    percent: number;
    root?: { name: string };
  };
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload[] }) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  const category = data.root?.name;

  return (
    <div className="hmi-tooltip">
      <div className="hmi-tooltip__title">{data.name}</div>
      {category && (
        <div className="hmi-tooltip__row">
          <span className="hmi-tooltip__label">Category</span>
          <span className="hmi-tooltip__value">{category}</span>
        </div>
      )}
      <div className="hmi-tooltip__row">
        <span className="hmi-tooltip__label">Output</span>
        <span className="hmi-tooltip__value">{formatMW(data.value)}</span>
      </div>
      <div className="hmi-tooltip__row">
        <span className="hmi-tooltip__label">Share</span>
        <span className="hmi-tooltip__value">{formatPercent(data.percent)}</span>
      </div>
    </div>
  );
}

interface CustomContentProps {
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
  color: string;
  percent: number;
  depth: number;
}

function CustomContent({
  x,
  y,
  width,
  height,
  name,
  color,
  percent,
  depth,
}: CustomContentProps) {
  const [isHovered, setIsHovered] = useState(false);

  // Only render leaf nodes (individual fuels)
  if (depth !== 2) return null;

  const showLabel = width > 60 && height > 40;
  const showPercent = width > 40 && height > 30;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={color}
        className="treemap-tile"
        style={{
          filter: isHovered ? 'brightness(1.2)' : 'none',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      />
      {showLabel && (
        <text
          x={x + width / 2}
          y={y + height / 2 - (showPercent ? 8 : 0)}
          textAnchor="middle"
          dominantBaseline="middle"
          className="treemap-label"
          style={{ fontSize: Math.max(10, Math.min(14, width / 6)) }}
        >
          {name}
        </text>
      )}
      {showPercent && (
        <text
          x={x + width / 2}
          y={y + height / 2 + 12}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="rgba(255,255,255,0.8)"
          style={{
            fontSize: Math.max(9, Math.min(12, width / 8)),
            fontFamily: 'JetBrains Mono, monospace',
          }}
        >
          {percent.toFixed(1)}%
        </text>
      )}
    </g>
  );
}

function LoadingSkeleton() {
  return (
    <div className="cockpit-card h-80">
      <div className="skeleton h-6 w-32 mb-4 rounded" />
      <div className="skeleton h-56 w-full rounded" />
    </div>
  );
}

export function FuelMixTreemap() {
  const { data: fuelMixData, isLoading, error } = useFuelMix();

  const treemapData = useMemo(() => {
    if (!fuelMixData?.fuel_mix) return [];

    const total = fuelMixData.total_generation_mw || 1;

    // Build hierarchical data
    const categories: TreemapNode[] = Object.entries(FUEL_CATEGORIES).map(
      ([categoryName, fuels]) => {
        const children: TreemapNode[] = fuels
          .map((fuelName) => {
            const fuelData = fuelMixData.fuel_mix.find(
              (f) => f.fuel_name.toLowerCase() === fuelName.toLowerCase()
            );
            if (!fuelData || fuelData.output_mw <= 0) return null;

            return {
              name: fuelData.fuel_name,
              value: fuelData.output_mw,
              percent: (fuelData.output_mw / total) * 100,
              color: FUEL_COLORS[fuelName] || '#64748b',
            };
          })
          .filter((item): item is TreemapNode => item !== null);

        const categoryTotal = children.reduce((sum, child) => sum + child.value, 0);

        return {
          name: categoryName,
          value: categoryTotal,
          percent: (categoryTotal / total) * 100,
          color: children[0]?.color || '#64748b',
          children,
        };
      }
    ).filter((cat) => cat.children.length > 0);

    return categories;
  }, [fuelMixData]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (error || !fuelMixData) {
    return (
      <div className="cockpit-card h-80 flex items-center justify-center">
        <p className="text-hmi-muted">Unable to load fuel mix data</p>
      </div>
    );
  }

  return (
    <div className="cockpit-card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-hmi-primary">Supply Mix</h3>
        <span className="font-data text-sm text-status-live tabular-nums">
          {formatMW(fuelMixData.total_generation_mw)}
        </span>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <Treemap
            data={treemapData}
            dataKey="value"
            aspectRatio={4 / 3}
            stroke="var(--cockpit-bg)"
            content={<CustomContent x={0} y={0} width={0} height={0} name="" color="" percent={0} depth={0} />}
          >
            <Tooltip content={<CustomTooltip />} />
          </Treemap>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-cockpit-border">
        {Object.entries(FUEL_CATEGORIES).map(([category, fuels]) => (
          <div key={category} className="flex items-center gap-2">
            <span className="text-xs text-hmi-muted uppercase tracking-wider">{category}:</span>
            {fuels.map((fuel) => (
              <div key={fuel} className="flex items-center gap-1">
                <div
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: FUEL_COLORS[fuel] }}
                />
                <span className="text-xs text-hmi-secondary capitalize">{fuel}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
