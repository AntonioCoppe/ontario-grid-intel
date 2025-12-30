/**
 * React Query hooks for grid data fetching
 */

'use client';

import { useQuery } from '@tanstack/react-query';
import { gridApi } from '@/lib/api';

// Refetch intervals (in milliseconds)
const REALTIME_INTERVAL = 60000; // 1 minute
const SLOW_INTERVAL = 300000; // 5 minutes

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: gridApi.getDashboard,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useLoadHistory(hours = 24) {
  return useQuery({
    queryKey: ['loadHistory', hours],
    queryFn: () => gridApi.getLoadHistory(hours),
    refetchInterval: SLOW_INTERVAL,
    staleTime: 60000,
  });
}

export function usePriceHistory(hours = 24) {
  return useQuery({
    queryKey: ['priceHistory', hours],
    queryFn: () => gridApi.getPriceHistory(hours),
    refetchInterval: SLOW_INTERVAL,
    staleTime: 60000,
  });
}

export function useFuelMix() {
  return useQuery({
    queryKey: ['fuelMix'],
    queryFn: gridApi.getFuelMix,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useInterties() {
  return useQuery({
    queryKey: ['interties'],
    queryFn: gridApi.getInterties,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useDispatchStack(hours = 24) {
  return useQuery({
    queryKey: ['dispatchStack', hours],
    queryFn: () => gridApi.getDispatchStack(hours),
    refetchInterval: SLOW_INTERVAL,
    staleTime: 60000,
  });
}

export function usePeakPrediction() {
  return useQuery({
    queryKey: ['peakPrediction'],
    queryFn: gridApi.getPeakPrediction,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useWeather() {
  return useQuery({
    queryKey: ['weather'],
    queryFn: gridApi.getWeather,
    refetchInterval: SLOW_INTERVAL, // Weather doesn't change often
    staleTime: 300000, // 5 minutes
  });
}

export function useWeatherPeakRisk() {
  return useQuery({
    queryKey: ['weatherPeakRisk'],
    queryFn: gridApi.getWeatherPeakRisk,
    refetchInterval: SLOW_INTERVAL,
    staleTime: 300000,
  });
}

export function useDataHealth() {
  return useQuery({
    queryKey: ['dataHealth'],
    queryFn: gridApi.getDataHealth,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useShadowPriceHeatmap() {
  return useQuery({
    queryKey: ['shadowPriceHeatmap'],
    queryFn: gridApi.getShadowPriceHeatmap,
    refetchInterval: SLOW_INTERVAL,
    staleTime: 120000,
  });
}

export function useGAHunter() {
  return useQuery({
    queryKey: ['gaHunter'],
    queryFn: gridApi.getGAHunter,
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useYTDPeakContext() {
  return useQuery({
    queryKey: ['ytdPeakContext'],
    queryFn: gridApi.getYTDPeakContext,
    refetchInterval: SLOW_INTERVAL,
    staleTime: 60000,
  });
}

// User Settings & Alerts Hooks
export function useUserSettings(userId = 'default') {
  return useQuery({
    queryKey: ['userSettings', userId],
    queryFn: () => gridApi.getUserSettings(userId),
    staleTime: 300000, // 5 minutes
  });
}

export function useUserAlerts(userId = 'default', limit = 20) {
  return useQuery({
    queryKey: ['userAlerts', userId, limit],
    queryFn: () => gridApi.getUserAlerts(userId, limit),
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useUnreadAlertCount(userId = 'default') {
  return useQuery({
    queryKey: ['unreadAlertCount', userId],
    queryFn: () => gridApi.getUnreadAlertCount(userId),
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}

export function useCostTicker(userId = 'default') {
  return useQuery({
    queryKey: ['costTicker', userId],
    queryFn: () => gridApi.getCostTicker(userId),
    refetchInterval: REALTIME_INTERVAL,
    staleTime: 30000,
  });
}
