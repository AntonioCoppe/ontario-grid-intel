/**
 * API client for Ontario Grid Intelligence backend
 */

import type {
  DashboardSummary,
  GridLoadResponse,
  MarketPriceResponse,
  FuelMixResponse,
  IntertieFlowResponse,
  DispatchStackResponse,
  PeakPrediction,
  ShadowPriceHeatmap,
  WeatherData,
  WeatherPeakRisk,
  DataHealthStatus,
  GAHunterPrediction,
  YTDPeakContext,
  UserSettings,
  UserAlert,
  CostTicker,
} from '@/types/grid';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

async function fetchAPI<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`);
  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

async function postAPI<T>(endpoint: string, data?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export const gridApi = {
  // Dashboard
  getDashboard: () => fetchAPI<DashboardSummary>('/grid/dashboard'),

  // Grid data
  getLoadHistory: (hours = 24) => fetchAPI<GridLoadResponse[]>(`/grid/load?hours=${hours}`),
  getPriceHistory: (hours = 24) => fetchAPI<MarketPriceResponse[]>(`/grid/prices?hours=${hours}`),
  getFuelMix: () => fetchAPI<FuelMixResponse>('/grid/fuel-mix'),
  getInterties: () => fetchAPI<IntertieFlowResponse>('/grid/interties'),
  getDispatchStack: (hours = 24) => fetchAPI<DispatchStackResponse>(`/grid/dispatch-stack?hours=${hours}`),

  // Peak Prediction & Weather (GA Prediction)
  getPeakPrediction: () => fetchAPI<PeakPrediction>('/grid/peak-prediction'),
  getWeather: () => fetchAPI<WeatherData>('/grid/weather'),
  getWeatherPeakRisk: () => fetchAPI<WeatherPeakRisk>('/grid/weather/peak-risk'),

  // Analytics
  getShadowPriceHeatmap: () => fetchAPI<ShadowPriceHeatmap>('/analytics/shadow-price-heatmap'),
  getCongestionZones: () => fetchAPI<any[]>('/analytics/congestion-zones'),
  getRenewableCurtailment: () => fetchAPI<any>('/analytics/renewable-curtailment'),

  // Health & Monitoring
  getHealth: () => fetchAPI<{ status: string }>('/health'),
  getDataHealth: () => fetchAPI<DataHealthStatus>('/grid/data-health'),

  // GA Hunter (Decision Support)
  getGAHunter: () => fetchAPI<GAHunterPrediction>('/grid/ga-hunter'),
  getYTDPeakContext: () => fetchAPI<YTDPeakContext>('/grid/ga-hunter/ytd-context'),

  // User Settings & Alerts
  getUserSettings: (userId = 'default') => fetchAPI<UserSettings>(`/user/settings?user_id=${userId}`),
  updateUserSettings: (settings: Partial<UserSettings>, userId = 'default') =>
    postAPI<UserSettings>(`/user/settings?user_id=${userId}`, settings),
  getUserAlerts: (userId = 'default', limit = 20) =>
    fetchAPI<UserAlert[]>(`/user/alerts?user_id=${userId}&limit=${limit}`),
  getUnreadAlertCount: (userId = 'default') =>
    fetchAPI<{ unread_count: number }>(`/user/alerts/unread-count?user_id=${userId}`),
  markAlertRead: (alertId: number, userId = 'default') =>
    postAPI<{ status: string }>(`/user/alerts/${alertId}/read?user_id=${userId}`),
  markAllAlertsRead: (userId = 'default') =>
    postAPI<{ status: string }>(`/user/alerts/mark-all-read?user_id=${userId}`),

  // Cost Calculator
  getCostTicker: (userId = 'default') => fetchAPI<CostTicker>(`/user/cost-ticker?user_id=${userId}`),
  calculateCost: (facilityLoadMw: number, userId = 'default') =>
    fetchAPI<CostTicker>(`/user/cost-calculator?facility_load_mw=${facilityLoadMw}&user_id=${userId}`),
};
