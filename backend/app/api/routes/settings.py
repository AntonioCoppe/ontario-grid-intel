"""User settings and alert management API endpoints."""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Optional, List

from app.services.alert_service import (
    alert_service,
    get_user_settings,
    save_user_settings
)

router = APIRouter()


class UserSettingsUpdate(BaseModel):
    """Request model for updating user settings."""
    alert_threshold: Optional[float] = Field(None, ge=0.0, le=1.0, description="Alert threshold (0-1)")
    alerts_enabled: Optional[bool] = Field(None, description="Enable/disable alerts")
    channels: Optional[List[str]] = Field(None, description="Notification channels")
    facility_load_mw: Optional[float] = Field(None, ge=0, description="Facility average load in MW")
    facility_name: Optional[str] = Field(None, max_length=200, description="Facility name")


class UserSettingsResponse(BaseModel):
    """Response model for user settings."""
    user_id: str
    alert_threshold: float
    alerts_enabled: bool
    channels: List[str]
    facility_load_mw: Optional[float]
    facility_name: Optional[str]


class AlertResponse(BaseModel):
    """Response model for an alert."""
    id: int
    timestamp: Optional[str]
    alert_level: str
    probability: float
    message: str
    is_read: bool


class CostCalculation(BaseModel):
    """Response model for cost calculation."""
    facility_load_mw: float
    current_price_hoep: float
    hourly_cost: float
    daily_cost_estimate: float
    monthly_cost_estimate: float
    currency: str = "CAD"


@router.get("/settings", response_model=UserSettingsResponse)
async def get_settings(
    user_id: str = Query(default="default", description="User ID")
):
    """
    Get user settings including alert preferences and facility info.

    The default user_id is 'default' for demo purposes.
    In production, this would be authenticated.
    """
    settings = get_user_settings(user_id)
    return UserSettingsResponse(**settings)


@router.post("/settings", response_model=UserSettingsResponse)
async def update_settings(
    settings: UserSettingsUpdate,
    user_id: str = Query(default="default", description="User ID")
):
    """
    Update user settings.

    Allows setting:
    - alert_threshold: Peak probability threshold for alerts (0-1, default 0.8)
    - alerts_enabled: Whether to send alerts
    - channels: List of notification channels (in_app, email, sms)
    - facility_load_mw: User's facility average load for cost calculations
    - facility_name: Display name for the facility
    """
    # Get existing settings
    existing = get_user_settings(user_id)

    # Merge with updates
    updated = save_user_settings(
        user_id=user_id,
        alert_threshold=settings.alert_threshold if settings.alert_threshold is not None else existing["alert_threshold"],
        alerts_enabled=settings.alerts_enabled if settings.alerts_enabled is not None else existing["alerts_enabled"],
        channels=settings.channels if settings.channels is not None else existing["channels"],
        facility_load_mw=settings.facility_load_mw if settings.facility_load_mw is not None else existing["facility_load_mw"],
        facility_name=settings.facility_name if settings.facility_name is not None else existing["facility_name"]
    )

    return UserSettingsResponse(**updated)


@router.get("/alerts", response_model=List[AlertResponse])
async def get_alerts(
    user_id: str = Query(default="default", description="User ID"),
    limit: int = Query(default=20, ge=1, le=100, description="Max alerts to return")
):
    """
    Get recent alerts for a user.

    Returns alerts in reverse chronological order (newest first).
    """
    alerts = alert_service.get_user_alerts(user_id, limit)
    return [AlertResponse(**alert) for alert in alerts]


@router.get("/alerts/unread-count")
async def get_unread_count(
    user_id: str = Query(default="default", description="User ID")
):
    """Get count of unread alerts for badge display."""
    count = alert_service.get_unread_count(user_id)
    return {"unread_count": count}


@router.post("/alerts/{alert_id}/read")
async def mark_alert_read(
    alert_id: int,
    user_id: str = Query(default="default", description="User ID")
):
    """Mark an alert as read."""
    alert_service.mark_alert_read(user_id, alert_id)
    return {"status": "success", "alert_id": alert_id}


@router.post("/alerts/mark-all-read")
async def mark_all_alerts_read(
    user_id: str = Query(default="default", description="User ID")
):
    """Mark all alerts as read for a user."""
    from app.db.session import get_db_context
    from sqlalchemy import text

    with get_db_context() as db:
        db.execute(text("""
            UPDATE user_alerts
            SET is_read = TRUE
            WHERE user_id = :user_id AND is_read = FALSE
        """), {"user_id": user_id})

    return {"status": "success"}


@router.get("/cost-calculator", response_model=CostCalculation)
async def calculate_cost(
    facility_load_mw: float = Query(..., ge=0, description="Facility load in MW"),
    user_id: str = Query(default="default", description="User ID")
):
    """
    Calculate real-time energy cost based on facility load.

    This is the "Financial Translation" feature that converts
    grid data into dollars.

    Returns:
    - hourly_cost: Current burn rate in $/hr
    - daily_cost_estimate: Projected daily cost at current rate
    - monthly_cost_estimate: Projected monthly cost
    """
    from app.services.grid_data import GridDataService

    service = GridDataService()
    dashboard = service.get_dashboard_summary()

    current_price = dashboard.current_price_hoep

    # Calculate costs
    hourly_cost = facility_load_mw * current_price
    daily_cost = hourly_cost * 24
    monthly_cost = daily_cost * 30

    return CostCalculation(
        facility_load_mw=facility_load_mw,
        current_price_hoep=current_price,
        hourly_cost=round(hourly_cost, 2),
        daily_cost_estimate=round(daily_cost, 2),
        monthly_cost_estimate=round(monthly_cost, 2)
    )


@router.get("/cost-ticker")
async def get_cost_ticker(
    user_id: str = Query(default="default", description="User ID")
):
    """
    Get real-time cost ticker based on user's facility load.

    This powers the "Current Burn Rate: $X/hour" display.
    Uses the facility_load_mw from user settings.
    """
    from app.services.grid_data import GridDataService

    # Get user's facility load
    settings = get_user_settings(user_id)
    facility_load = settings.get("facility_load_mw")

    if not facility_load:
        return {
            "configured": False,
            "message": "Set your facility load in Settings to see cost calculations"
        }

    service = GridDataService()
    dashboard = service.get_dashboard_summary()

    current_price = dashboard.current_price_hoep
    hourly_cost = facility_load * current_price

    # Determine cost trend
    avg_price = dashboard.price_24h_avg
    if current_price > avg_price * 1.2:
        cost_status = "elevated"
    elif current_price < avg_price * 0.8:
        cost_status = "favorable"
    else:
        cost_status = "normal"

    return {
        "configured": True,
        "facility_name": settings.get("facility_name", "My Facility"),
        "facility_load_mw": facility_load,
        "current_price_hoep": current_price,
        "hourly_cost": round(hourly_cost, 2),
        "daily_cost_estimate": round(hourly_cost * 24, 2),
        "cost_status": cost_status,
        "price_vs_avg_percent": round((current_price / avg_price - 1) * 100, 1) if avg_price > 0 else 0,
        "timestamp": dashboard.timestamp if hasattr(dashboard, 'timestamp') else None
    }
