/**
 * Utility functions
 */

import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatMW(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)} GW`;
  }
  return `${value.toFixed(0)} MW`;
}

export function formatPrice(value: number): string {
  return `$${value.toFixed(2)}/MWh`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-CA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('en-CA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getAlertColor(level: string): string {
  switch (level) {
    case 'critical':
      return 'text-red-500 bg-red-500/10 border-red-500';
    case 'high':
      return 'text-orange-500 bg-orange-500/10 border-orange-500';
    case 'medium':
      return 'text-yellow-500 bg-yellow-500/10 border-yellow-500';
    default:
      return 'text-green-500 bg-green-500/10 border-green-500';
  }
}

export function getFlowColor(congestionPercent: number): string {
  if (congestionPercent >= 80) return '#EF4444'; // red
  if (congestionPercent >= 50) return '#F97316'; // orange
  if (congestionPercent >= 25) return '#FBBF24'; // yellow
  return '#22C55E'; // green
}
