'use client';

import { useMemo } from 'react';
import { useInterties } from '@/hooks/useGridData';
import { formatMW, getFlowColor, cn } from '@/lib/utils';
import type { IntertieData } from '@/types/grid';

// SVG-based intertie visualization (works without Mapbox token)
// Shows Ontario and its connections to neighboring regions

interface IntertieLineProps {
  intertie: IntertieData;
}

function IntertieLine({ intertie }: IntertieLineProps) {
  const { flow_direction, scheduled_flow_mw, congestion_percent, connected_region } = intertie;

  const flowColor = getFlowColor(congestion_percent);
  const isExport = flow_direction === 'export';
  const isImport = flow_direction === 'import';
  const flowMagnitude = Math.abs(scheduled_flow_mw);

  // Line thickness based on flow magnitude
  const strokeWidth = Math.max(2, Math.min(8, flowMagnitude / 200));

  return (
    <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
      <div className="flex items-center gap-3">
        {/* Flow direction indicator */}
        <div
          className={cn(
            'w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold',
            isExport ? 'bg-green-500/20 text-green-500' :
            isImport ? 'bg-blue-500/20 text-blue-500' :
            'bg-gray-600/20 text-gray-500'
          )}
        >
          {isExport ? '→' : isImport ? '←' : '−'}
        </div>

        <div>
          <div className="font-semibold">{connected_region}</div>
          <div className="text-sm text-gray-400">
            {isExport ? 'Exporting' : isImport ? 'Importing' : 'Neutral'}
          </div>
        </div>
      </div>

      <div className="text-right">
        <div className={cn(
          'font-mono font-bold',
          isExport ? 'text-green-500' :
          isImport ? 'text-blue-500' :
          'text-gray-500'
        )}>
          {isExport ? '+' : isImport ? '-' : ''}{formatMW(flowMagnitude)}
        </div>

        {/* Congestion bar */}
        <div className="mt-1 w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, congestion_percent)}%`,
              backgroundColor: flowColor,
            }}
          />
        </div>
        <div className="text-xs text-gray-500 mt-1">
          {congestion_percent.toFixed(0)}% capacity
        </div>
      </div>
    </div>
  );
}

export function IntertieMap() {
  const { data, isLoading, error } = useInterties();

  if (isLoading) {
    return (
      <div className="h-80 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="h-80 flex items-center justify-center text-gray-500">
        Unable to load intertie data
      </div>
    );
  }

  const netFlow = data.net_flow_mw;
  const isNetExport = netFlow > 0;

  return (
    <div className="space-y-4">
      {/* Map visualization (SVG) */}
      <div className="relative bg-gray-800/30 rounded-lg p-4 h-48">
        <svg viewBox="0 0 400 200" className="w-full h-full">
          {/* Ontario (center) */}
          <ellipse
            cx="200"
            cy="100"
            rx="60"
            ry="40"
            fill="#1F2937"
            stroke="#4B5563"
            strokeWidth="2"
          />
          <text x="200" y="105" textAnchor="middle" fill="#9CA3AF" fontSize="14">
            Ontario
          </text>

          {/* Michigan (left) */}
          <ellipse cx="50" cy="120" rx="35" ry="25" fill="#1F2937" stroke="#4B5563" strokeWidth="1" />
          <text x="50" y="125" textAnchor="middle" fill="#6B7280" fontSize="10">MI</text>
          {data.interties.find(i => i.connected_region === 'Michigan') && (
            <line
              x1="85" y1="115" x2="140" y2="105"
              stroke={getFlowColor(data.interties.find(i => i.connected_region === 'Michigan')!.congestion_percent)}
              strokeWidth="3"
              className={cn(
                'flow-line',
                data.interties.find(i => i.connected_region === 'Michigan')!.flow_direction === 'export' ? 'flow-export' : 'flow-import'
              )}
            />
          )}

          {/* New York (right) */}
          <ellipse cx="350" cy="100" rx="35" ry="25" fill="#1F2937" stroke="#4B5563" strokeWidth="1" />
          <text x="350" y="105" textAnchor="middle" fill="#6B7280" fontSize="10">NY</text>
          {data.interties.find(i => i.connected_region === 'New York') && (
            <line
              x1="260" y1="100" x2="315" y2="100"
              stroke={getFlowColor(data.interties.find(i => i.connected_region === 'New York')!.congestion_percent)}
              strokeWidth="3"
              className={cn(
                'flow-line',
                data.interties.find(i => i.connected_region === 'New York')!.flow_direction === 'export' ? 'flow-export' : 'flow-import'
              )}
            />
          )}

          {/* Quebec (top right) */}
          <ellipse cx="300" cy="30" rx="35" ry="20" fill="#1F2937" stroke="#4B5563" strokeWidth="1" />
          <text x="300" y="35" textAnchor="middle" fill="#6B7280" fontSize="10">QC</text>
          {data.interties.find(i => i.connected_region === 'Quebec') && (
            <line
              x1="240" y1="65" x2="275" y2="45"
              stroke={getFlowColor(data.interties.find(i => i.connected_region === 'Quebec')!.congestion_percent)}
              strokeWidth="3"
              className={cn(
                'flow-line',
                data.interties.find(i => i.connected_region === 'Quebec')!.flow_direction === 'export' ? 'flow-export' : 'flow-import'
              )}
            />
          )}

          {/* Manitoba (top left) */}
          <ellipse cx="80" cy="30" rx="35" ry="20" fill="#1F2937" stroke="#4B5563" strokeWidth="1" />
          <text x="80" y="35" textAnchor="middle" fill="#6B7280" fontSize="10">MB</text>
          {data.interties.find(i => i.connected_region === 'Manitoba') && (
            <line
              x1="110" y1="45" x2="155" y2="70"
              stroke={getFlowColor(data.interties.find(i => i.connected_region === 'Manitoba')!.congestion_percent)}
              strokeWidth="3"
              className={cn(
                'flow-line',
                data.interties.find(i => i.connected_region === 'Manitoba')!.flow_direction === 'export' ? 'flow-export' : 'flow-import'
              )}
            />
          )}
        </svg>

        {/* Net flow indicator */}
        <div className="absolute bottom-2 right-2 text-sm">
          <span className="text-gray-400">Net: </span>
          <span className={cn(
            'font-mono font-bold',
            isNetExport ? 'text-green-500' : 'text-blue-500'
          )}>
            {isNetExport ? '+' : ''}{formatMW(netFlow)}
          </span>
        </div>
      </div>

      {/* Detailed intertie list */}
      <div className="space-y-2">
        {data.interties.map((intertie) => (
          <IntertieLine key={intertie.intertie_id} intertie={intertie} />
        ))}
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-gray-500 justify-center">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span>&lt;25% capacity</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span>25-50%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-orange-500" />
          <span>50-80%</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span>&gt;80%</span>
        </div>
      </div>
    </div>
  );
}
