"""Pydantic schemas for grid data API responses."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class TimeSeriesDataPoint(BaseModel):
    """Single data point in a time series."""
    time: datetime
    value: float


class FuelTypeData(BaseModel):
    """Generation data for a specific fuel type."""
    fuel_id: int
    fuel_name: str
    fuel_category: str
    color_hex: str
    output_mw: float
    capacity_factor: Optional[float] = None


class IntertieData(BaseModel):
    """Intertie connection data."""
    intertie_id: int
    intertie_name: str
    connected_region: str
    scheduled_flow_mw: float
    actual_flow_mw: Optional[float] = None
    congestion_percent: float
    max_import_mw: float
    max_export_mw: float
    flow_direction: str = Field(description="'import', 'export', or 'neutral'")
    latitude_start: float
    longitude_start: float
    latitude_end: float
    longitude_end: float


class GridLoadResponse(BaseModel):
    """Response schema for grid load/demand data."""
    time: datetime
    ontario_demand_mw: float
    total_output_mw: Optional[float] = None
    surplus_baseload_mw: Optional[float] = None

    class Config:
        from_attributes = True


class FuelMixResponse(BaseModel):
    """Response schema for generation fuel mix."""
    time: datetime
    fuel_mix: list[FuelTypeData]
    total_generation_mw: float


class MarketPriceResponse(BaseModel):
    """Response schema for market prices."""
    time: datetime
    hoep: float = Field(description="Hourly Ontario Energy Price ($/MWh)")
    predispatch_price: Optional[float] = None
    shadow_price: Optional[float] = None
    zone_name: str = "Ontario"

    class Config:
        from_attributes = True


class IntertieFlowResponse(BaseModel):
    """Response schema for intertie flows."""
    time: datetime
    interties: list[IntertieData]
    net_flow_mw: float = Field(description="Positive = net export, negative = net import")


class PeakPrediction(BaseModel):
    """Peak demand prediction for Global Adjustment."""
    current_demand_mw: float
    peak_probability: float = Field(ge=0, le=1)
    alert_level: str = Field(description="'low', 'medium', 'high', or 'critical'")
    historical_threshold_mw: float
    temperature_c: Optional[float] = None
    message: str


class DashboardSummary(BaseModel):
    """Summary data for the main dashboard."""
    timestamp: datetime

    # Current values
    current_demand_mw: float
    current_price_hoep: float
    total_generation_mw: float

    # Supply mix percentages
    nuclear_percent: float
    hydro_percent: float
    wind_percent: float
    solar_percent: float
    gas_percent: float
    biofuel_percent: float

    # Net interchange
    net_interchange_mw: float
    is_exporting: bool

    # Peak prediction
    peak_prediction: PeakPrediction

    # 24h stats
    demand_24h_high_mw: float
    demand_24h_low_mw: float
    price_24h_high: float
    price_24h_low: float
    price_24h_avg: float


class DispatchStackData(BaseModel):
    """Data for the dispatch stack visualization."""
    time: datetime
    nuclear_mw: float
    hydro_mw: float
    wind_mw: float
    solar_mw: float
    gas_mw: float
    biofuel_mw: float
    price_hoep: float


class DispatchStackResponse(BaseModel):
    """Response for dispatch stack chart (24h data)."""
    data: list[DispatchStackData]
    fuel_colors: dict[str, str]
