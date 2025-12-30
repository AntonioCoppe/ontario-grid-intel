/**
 * TypeScript types for Ontario Grid Intelligence API responses
 */

export interface FuelTypeData {
  fuel_id: number;
  fuel_name: string;
  fuel_category: string;
  color_hex: string;
  output_mw: number;
  capacity_factor?: number;
}

export interface IntertieData {
  intertie_id: number;
  intertie_name: string;
  connected_region: string;
  scheduled_flow_mw: number;
  actual_flow_mw?: number;
  congestion_percent: number;
  max_import_mw: number;
  max_export_mw: number;
  flow_direction: 'import' | 'export' | 'neutral';
  latitude_start: number;
  longitude_start: number;
  latitude_end: number;
  longitude_end: number;
}

export interface PeakPrediction {
  timestamp: string;
  current_demand_mw: number;
  peak_probability: number;
  alert_level: 'low' | 'medium' | 'high' | 'critical';
  historical_threshold_mw: number;
  temperature_c?: number;
  message: string;
}

export interface WeatherData {
  location: string;
  temp_c: number;
  feels_like_c: number;
  humidity_percent: number;
  is_day: boolean;
  condition: string;
  timestamp: string;
}

export interface WeatherPeakRisk {
  temp_c: number | null;
  feels_like_c?: number;
  humidity_percent?: number;
  forecast_high_c: number | null;
  is_extreme: boolean;
  risk_level: 'normal' | 'elevated' | 'high' | 'critical' | 'unknown';
  condition?: string;
  timestamp?: string;
}

export interface DataHealthStatus {
  timestamp: string;
  status: 'healthy' | 'degraded' | 'critical';
  alerts: string[];
  data_types: Record<string, {
    last_update: string | null;
    age_seconds: number | null;
    status: 'fresh' | 'stale' | 'critical' | 'no_data' | 'error';
    error?: string;
  }>;
}

export interface DashboardSummary {
  timestamp: string;
  current_demand_mw: number;
  current_price_hoep: number;
  total_generation_mw: number;
  nuclear_percent: number;
  hydro_percent: number;
  wind_percent: number;
  solar_percent: number;
  gas_percent: number;
  biofuel_percent: number;
  net_interchange_mw: number;
  is_exporting: boolean;
  peak_prediction: PeakPrediction;
  demand_24h_high_mw: number;
  demand_24h_low_mw: number;
  price_24h_high: number;
  price_24h_low: number;
  price_24h_avg: number;
}

export interface GridLoadResponse {
  time: string;
  ontario_demand_mw: number;
  total_output_mw?: number;
  surplus_baseload_mw?: number;
}

export interface MarketPriceResponse {
  time: string;
  hoep: number;
  predispatch_price?: number;
  shadow_price?: number;
  zone_name: string;
}

export interface FuelMixResponse {
  time: string;
  fuel_mix: FuelTypeData[];
  total_generation_mw: number;
}

export interface IntertieFlowResponse {
  time: string;
  interties: IntertieData[];
  net_flow_mw: number;
}

export interface DispatchStackData {
  time: string;
  nuclear_mw: number;
  hydro_mw: number;
  wind_mw: number;
  solar_mw: number;
  gas_mw: number;
  biofuel_mw: number;
  price_hoep: number;
}

export interface DispatchStackResponse {
  data: DispatchStackData[];
  fuel_colors: Record<string, string>;
}

export interface ShadowPriceZone {
  name: string;
  lat: number;
  lng: number;
  type: string;
  shadow_price: number;
  status: 'surplus' | 'balanced' | 'deficit';
}

export interface ShadowPriceHeatmap {
  timestamp: string;
  zones: ShadowPriceZone[];
  ontario_avg_shadow_price: number;
}

// GA Hunter Types
export interface GARecommendation {
  action: 'CURTAIL_NOW' | 'PREPARE_TO_CURTAIL' | 'MONITOR_CLOSELY' | 'NORMAL_OPERATIONS';
  urgency: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  financial_impact: string;
}

export interface YTDPeak {
  date: string;
  peak_mw: number;
}

export interface YTDPeakContext {
  timestamp: string;
  fiscal_year_start: string;
  current_demand_mw: number;
  current_rank_ytd: number;
  threshold_5th_peak_mw: number;
  distance_to_threshold_mw: number;
  percent_of_threshold: number;
  is_top_5_candidate: boolean;
  is_breaching_threshold: boolean;
  top_5_peaks: YTDPeak[];
  temperature_c: number | null;
  recommendation: GARecommendation;
}

export interface GAHunterPrediction extends PeakPrediction {
  ytd_context: YTDPeakContext;
}

// User Settings & Alerts Types
export interface UserSettings {
  user_id: string;
  alert_threshold: number;
  alerts_enabled: boolean;
  channels: string[];
  facility_load_mw: number | null;
  facility_name: string | null;
}

export interface UserAlert {
  id: number;
  timestamp: string | null;
  alert_level: 'low' | 'medium' | 'high' | 'critical';
  probability: number;
  message: string;
  is_read: boolean;
}

export interface CostTicker {
  configured: boolean;
  facility_name?: string;
  facility_load_mw?: number;
  current_price_hoep?: number;
  hourly_cost?: number;
  daily_cost_estimate?: number;
  cost_status?: 'normal' | 'elevated' | 'favorable';
  price_vs_avg_percent?: number;
  message?: string;
  timestamp?: string;
}
