/**
 * CSV Export Utilities for Ontario Grid Intelligence
 *
 * Provides "Auditability & Reporting" - allows users to export
 * data for compliance, analysis, and decision justification.
 */

/**
 * Convert an array of objects to CSV format
 */
export function convertToCSV<T extends Record<string, unknown>>(
  data: T[],
  columns?: { key: keyof T; header: string }[]
): string {
  if (!data || data.length === 0) {
    return '';
  }

  // Determine columns
  const cols = columns || Object.keys(data[0]).map((key) => ({
    key: key as keyof T,
    header: key as string,
  }));

  // Create header row
  const headerRow = cols.map((col) => `"${col.header}"`).join(',');

  // Create data rows
  const dataRows = data.map((row) =>
    cols
      .map((col) => {
        const value = row[col.key];
        if (value === null || value === undefined) {
          return '';
        }
        if (typeof value === 'string') {
          // Escape quotes and wrap in quotes
          return `"${value.replace(/"/g, '""')}"`;
        }
        if (typeof value === 'number') {
          return value.toString();
        }
        if (typeof value === 'boolean') {
          return value ? 'true' : 'false';
        }
        if (value instanceof Date) {
          return `"${value.toISOString()}"`;
        }
        return `"${String(value).replace(/"/g, '""')}"`;
      })
      .join(',')
  );

  return [headerRow, ...dataRows].join('\n');
}

/**
 * Download a string as a file
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const link = document.createElement('a');

  if (navigator.msSaveBlob) {
    // IE 10+
    navigator.msSaveBlob(blob, filename);
  } else {
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

/**
 * Export data as CSV file
 */
export function exportToCSV<T extends Record<string, unknown>>(
  data: T[],
  filename: string,
  columns?: { key: keyof T; header: string }[]
): void {
  const csv = convertToCSV(data, columns);
  downloadFile(csv, filename);
}

/**
 * Export load history data
 */
export function exportLoadHistory(
  data: Array<{ time: string; ontario_demand_mw: number }>
): void {
  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(
    data.map((d) => ({
      timestamp: d.time,
      demand_mw: d.ontario_demand_mw,
    })),
    `ontario-load-history-${timestamp}.csv`,
    [
      { key: 'timestamp', header: 'Timestamp' },
      { key: 'demand_mw', header: 'Demand (MW)' },
    ]
  );
}

/**
 * Export price history data
 */
export function exportPriceHistory(
  data: Array<{ time: string; hoep: number }>
): void {
  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(
    data.map((d) => ({
      timestamp: d.time,
      price_hoep: d.hoep,
    })),
    `ontario-prices-${timestamp}.csv`,
    [
      { key: 'timestamp', header: 'Timestamp' },
      { key: 'price_hoep', header: 'HOEP ($/MWh)' },
    ]
  );
}

/**
 * Export dispatch stack data
 */
export function exportDispatchStack(
  data: Array<{
    time: string;
    nuclear_mw: number;
    hydro_mw: number;
    wind_mw: number;
    solar_mw: number;
    gas_mw: number;
    biofuel_mw: number;
    price_hoep: number;
  }>
): void {
  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(
    data,
    `ontario-dispatch-stack-${timestamp}.csv`,
    [
      { key: 'time', header: 'Timestamp' },
      { key: 'nuclear_mw', header: 'Nuclear (MW)' },
      { key: 'hydro_mw', header: 'Hydro (MW)' },
      { key: 'wind_mw', header: 'Wind (MW)' },
      { key: 'solar_mw', header: 'Solar (MW)' },
      { key: 'gas_mw', header: 'Gas (MW)' },
      { key: 'biofuel_mw', header: 'Biofuel (MW)' },
      { key: 'price_hoep', header: 'HOEP ($/MWh)' },
    ]
  );
}

/**
 * Export GA Hunter event report
 */
export function exportGAEventReport(
  prediction: {
    timestamp: string;
    current_demand_mw: number;
    peak_probability: number;
    alert_level: string;
    temperature_c?: number | null;
    ytd_context?: {
      threshold_5th_peak_mw: number;
      current_rank_ytd: number;
      recommendation: {
        action: string;
        message: string;
        financial_impact: string;
      };
    };
  }
): void {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const report = {
    report_generated: new Date().toISOString(),
    event_timestamp: prediction.timestamp,
    demand_mw: prediction.current_demand_mw,
    peak_probability: `${(prediction.peak_probability * 100).toFixed(1)}%`,
    alert_level: prediction.alert_level.toUpperCase(),
    temperature_c: prediction.temperature_c ?? 'N/A',
    threshold_mw: prediction.ytd_context?.threshold_5th_peak_mw ?? 'N/A',
    ytd_rank: prediction.ytd_context?.current_rank_ytd ?? 'N/A',
    recommended_action: prediction.ytd_context?.recommendation.action ?? 'N/A',
    action_message: prediction.ytd_context?.recommendation.message ?? 'N/A',
    financial_impact: prediction.ytd_context?.recommendation.financial_impact ?? 'N/A',
  };

  exportToCSV(
    [report],
    `ga-event-report-${timestamp}.csv`,
    [
      { key: 'report_generated', header: 'Report Generated' },
      { key: 'event_timestamp', header: 'Event Timestamp' },
      { key: 'demand_mw', header: 'Demand (MW)' },
      { key: 'peak_probability', header: 'Peak Probability' },
      { key: 'alert_level', header: 'Alert Level' },
      { key: 'temperature_c', header: 'Temperature (°C)' },
      { key: 'threshold_mw', header: 'Top 5 Threshold (MW)' },
      { key: 'ytd_rank', header: 'YTD Rank' },
      { key: 'recommended_action', header: 'Recommended Action' },
      { key: 'action_message', header: 'Action Message' },
      { key: 'financial_impact', header: 'Financial Impact' },
    ]
  );
}

// Extend Navigator interface for IE compatibility
declare global {
  interface Navigator {
    msSaveBlob?: (blob: Blob, defaultName?: string) => boolean;
  }
}
