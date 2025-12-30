"""Grid data API endpoints."""

from fastapi import APIRouter, Query, HTTPException
from datetime import datetime
from typing import Optional

from app.services.grid_data import GridDataService
from app.services.peak_predictor import PeakPredictor
from app.services.weather import weather_service
from app.etl.scraper_ieso import check_data_freshness
from app.schemas.grid import (
    DashboardSummary,
    GridLoadResponse,
    FuelMixResponse,
    MarketPriceResponse,
    IntertieFlowResponse,
    DispatchStackResponse
)

router = APIRouter()


@router.get("/dashboard", response_model=DashboardSummary)
async def get_dashboard_summary():
    """
    Get comprehensive dashboard summary.

    Returns current grid status including:
    - Current demand and price
    - Fuel mix breakdown (%)
    - Net interchange (import/export)
    - Peak prediction alert
    - 24h high/low statistics
    """
    service = GridDataService()
    return service.get_dashboard_summary()


@router.get("/load", response_model=list[GridLoadResponse])
async def get_load_history(
    hours: int = Query(default=24, ge=1, le=168, description="Hours of history to return")
):
    """
    Get Ontario grid load (demand) history.

    Args:
        hours: Number of hours of historical data (1-168, default 24)

    Returns:
        List of load data points with timestamps
    """
    service = GridDataService()
    return service.get_load_history(hours)


@router.get("/prices", response_model=list[MarketPriceResponse])
async def get_price_history(
    hours: int = Query(default=24, ge=1, le=168, description="Hours of history to return")
):
    """
    Get market price (HOEP) history.

    HOEP = Hourly Ontario Energy Price ($/MWh)

    Args:
        hours: Number of hours of historical data (1-168, default 24)

    Returns:
        List of price data points with timestamps
    """
    service = GridDataService()
    return service.get_price_history(hours)


@router.get("/fuel-mix", response_model=FuelMixResponse)
async def get_current_fuel_mix():
    """
    Get current generation fuel mix breakdown.

    Returns output (MW) by fuel type:
    - Nuclear
    - Hydro
    - Wind
    - Solar
    - Gas
    - Biofuel
    """
    service = GridDataService()
    return service.get_fuel_mix_current()


@router.get("/interties", response_model=IntertieFlowResponse)
async def get_intertie_flows():
    """
    Get current intertie (interconnection) flow data.

    Ontario connects to:
    - Michigan (US)
    - New York (US)
    - Quebec (Canada)
    - Manitoba (Canada)

    Positive flow = Export from Ontario
    Negative flow = Import to Ontario
    """
    service = GridDataService()
    return service.get_intertie_flows()


@router.get("/dispatch-stack", response_model=DispatchStackResponse)
async def get_dispatch_stack(
    hours: int = Query(default=24, ge=1, le=168, description="Hours of history")
):
    """
    Get dispatch stack data for stacked area chart visualization.

    The dispatch stack shows how different fuel types contribute
    to total generation over time, with price overlay.

    Engineering insight: Observe correlation between fuel mix changes
    and price movements (e.g., "Wind dropped, Gas spun up, Price spiked")
    """
    service = GridDataService()
    return service.get_dispatch_stack(hours)


@router.post("/trigger-ingestion")
async def trigger_data_ingestion(date: str = "today"):
    """
    Manually trigger data ingestion from IESO.

    This is useful for:
    - Initial data population
    - Backfilling historical data
    - Testing the ingestion pipeline

    Args:
        date: Date to ingest ("today", "latest", or YYYY-MM-DD)
    """
    try:
        from app.worker import run_full_ingestion
        task = run_full_ingestion.delay(date)
        return {
            "status": "queued",
            "task_id": task.id,
            "message": f"Data ingestion queued for date: {date}"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to queue ingestion: {str(e)}")


@router.get("/peak-prediction")
async def get_peak_prediction():
    """
    Get Global Adjustment peak prediction.

    Returns probability of a coincident peak event based on:
    - Current Ontario demand vs historical top 5 peaks
    - Current temperature (heat waves drive AC load)
    - Time of day (peaks typically 2-6 PM)
    - Season (summer peaks cost more)

    Alert levels:
    - critical: >80% probability, immediate curtailment recommended
    - high: >60% probability, consider load reduction
    - medium: >30% probability, stay alert
    - low: Normal conditions

    Engineering value: Class A customers can save millions by
    curtailing load during the top 5 coincident peaks.
    """
    try:
        predictor = PeakPredictor()
        prediction = predictor.get_current_prediction()
        return prediction
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Peak prediction failed: {str(e)}")


@router.get("/weather")
async def get_current_weather():
    """
    Get current weather conditions for Toronto (Ontario load center).

    Weather data is used for peak prediction:
    - High temps (>30°C) drive AC load and increase peak probability
    - Low temps (<-10°C) drive heating load in winter
    - Humidity affects apparent temperature and comfort cooling

    Data is cached for 1 hour to reduce API calls.
    """
    try:
        weather = weather_service.get_current_weather()
        if weather:
            return weather
        raise HTTPException(status_code=503, detail="Weather service unavailable")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Weather fetch failed: {str(e)}")


@router.get("/weather/peak-risk")
async def get_weather_peak_risk():
    """
    Get weather context for peak prediction.

    Returns:
    - Current temperature and feels-like
    - 12-hour forecast high
    - Weather risk level (normal/elevated/high/critical)
    - Whether conditions are extreme
    """
    try:
        return weather_service.get_peak_risk_weather()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Weather risk assessment failed: {str(e)}")


@router.get("/data-health")
async def get_data_health():
    """
    Get data freshness status (Dead Man's Switch).

    Monitors the age of data in each table:
    - load: fact_grid_load
    - prices: fact_market_price
    - fuel_mix: fact_generation_by_fuel
    - interties: fact_intertie_flow

    Status levels:
    - healthy: All data fresh (<30 min)
    - degraded: Some data stale (30-60 min)
    - critical: Data critically stale (>60 min)

    Use this endpoint for monitoring/alerting in production.
    """
    try:
        return check_data_freshness()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Health check failed: {str(e)}")


@router.get("/ga-hunter")
async def get_ga_hunter_prediction():
    """
    Get Global Adjustment Hunter prediction with YTD context.

    This is the core decision support endpoint for Class A industrial customers.

    Returns:
    - Current demand and YTD ranking
    - Top 5 peak threshold (5th highest peak since May 1)
    - Distance to threshold
    - Is current load a Top 5 candidate?
    - Actionable recommendation (CURTAIL_NOW, PREPARE, MONITOR, NORMAL)
    - Financial impact assessment

    Engineering value: This endpoint tells Class A customers exactly
    what action to take RIGHT NOW to minimize their Global Adjustment costs.

    IESO Fiscal Year: May 1 to April 30
    """
    try:
        predictor = PeakPredictor()
        return predictor.get_enhanced_prediction()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"GA Hunter prediction failed: {str(e)}")


@router.get("/ga-hunter/ytd-context")
async def get_ytd_peak_context():
    """
    Get Year-to-Date peak context for the GA Hunter.

    Returns:
    - Top 5 daily peaks since fiscal year start (May 1)
    - Current demand ranking
    - Threshold (5th highest peak)
    - Distance to threshold in MW
    - Whether current load is a Top 5 candidate

    Use this for historical analysis and understanding peak patterns.
    """
    try:
        predictor = PeakPredictor()
        return predictor.get_ytd_peak_context()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"YTD context fetch failed: {str(e)}")
