"""Analytics API endpoints."""

from fastapi import APIRouter

from app.services.analytics import AnalyticsService
from app.services.peak_predictor import PeakPredictor
from app.schemas.grid import PeakPrediction

router = APIRouter()


@router.get("/shadow-prices")
async def get_shadow_price_analysis():
    """
    Get shadow price analysis for congestion detection.

    Shadow Price Logic:
    - Negative shadow price = Transmission line congestion (surplus)
    - Positive shadow price = Deficit (high demand)
    - Near zero = Balanced flow

    This is key for understanding where the grid is constrained.
    """
    service = AnalyticsService()
    return service._analyze_shadow_prices()


@router.get("/shadow-price-heatmap")
async def get_shadow_price_heatmap():
    """
    Get shadow price heatmap data for geographic visualization.

    Returns zone-based congestion data suitable for mapping:
    - Zone locations (lat/lng)
    - Shadow price values
    - Congestion status (surplus/balanced/deficit)
    """
    service = AnalyticsService()
    return service.get_shadow_price_heatmap()


@router.get("/congestion-zones")
async def get_congestion_zones():
    """
    Identify zones with transmission congestion.

    Key congestion points in Ontario:
    - Bruce Nuclear area (southwest) - often has surplus
    - Northwest Ontario import constraints
    - GTA/Toronto load pocket - often has deficit
    """
    service = AnalyticsService()
    return service._identify_congestion_zones()


@router.get("/renewable-curtailment")
async def get_renewable_curtailment():
    """
    Check for renewable energy curtailment events.

    Curtailment indicators:
    - Negative prices + high wind/solar output
    - Shadow prices at renewable nodes going negative

    This helps identify when clean energy is being wasted.
    """
    service = AnalyticsService()
    return service._check_renewable_curtailment()


@router.get("/peak-prediction", response_model=PeakPrediction)
async def get_peak_prediction():
    """
    Get Global Adjustment peak probability prediction.

    This is the "GA Predator" feature - critical for Class A industrial customers.

    The Logic:
    - If Current Demand > 95% of Historical Top 5 Peaks
    - AND Temperature > 30°C
    - -> Alert Level: CRITICAL

    Class A customers can save millions by curtailing load during
    the top 5 coincident peak hours of the year.
    """
    predictor = PeakPredictor()
    data = predictor.get_current_prediction()
    return PeakPrediction(**data)


@router.post("/peak-prediction/refresh")
async def refresh_peak_prediction():
    """
    Force refresh the peak prediction calculation.

    This fetches the latest temperature data and recalculates probability.
    """
    predictor = PeakPredictor()
    return predictor.update_prediction()


@router.get("/hourly-analysis")
async def get_hourly_analysis():
    """
    Run comprehensive hourly analysis.

    Includes:
    - Shadow price trends
    - Congestion zone identification
    - Renewable curtailment detection
    """
    service = AnalyticsService()
    return service.run_hourly_analysis()
