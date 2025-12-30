"""
Peak Predictor Service - Global Adjustment (GA) Predator.

This service predicts the probability of a coincident peak event,
which determines Global Adjustment costs for industrial customers.

The Logic:
- If Current Demand > 95% of Historical Top 5 Peaks AND Temperature > 30°C
  -> Alert Level: CRITICAL

Ontario's Top 5 Coincident Peaks determine Global Adjustment allocation
for Class A customers (>1MW demand). Predicting these peaks can save
industrial customers millions in GA costs annually.
"""

import logging
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy import text

from app.db.session import get_db_context
from app.core.config import settings
from app.services.weather import weather_service

logger = logging.getLogger(__name__)


class PeakPredictor:
    """
    Predicts probability of Global Adjustment coincident peaks.

    Ontario's Global Adjustment is a fee that covers the difference between
    the market price and the total cost of electricity. Large industrial
    customers (Class A) pay based on their consumption during the top 5
    coincident peak hours of the year.

    Predicting these peaks allows Class A customers to curtail load and
    reduce their GA costs significantly.

    The "GA Hunter" logic tracks Year-to-Date peaks and ranks current load
    against them to determine if this hour could become a Top 5 peak.
    """

    # IESO fiscal year starts May 1st
    FISCAL_YEAR_START_MONTH = 5
    FISCAL_YEAR_START_DAY = 1

    def __init__(self):
        self.peak_threshold_percent = settings.peak_threshold_percent
        self.critical_temp = settings.critical_temp_celsius

    def update_prediction(self) -> dict:
        """
        Update the peak prediction based on current conditions.

        Returns:
            Prediction result with probability and alert level
        """
        current_demand = self._get_current_demand()
        historical_threshold = self._get_historical_threshold()
        current_temp = self._get_current_temperature()

        probability = self._calculate_probability(
            current_demand,
            historical_threshold,
            current_temp
        )

        alert_level = self._determine_alert_level(
            probability,
            current_demand,
            historical_threshold,
            current_temp
        )

        # Store prediction in database
        self._store_prediction(current_demand, probability, alert_level, current_temp)

        message = self._generate_message(alert_level, probability)

        return {
            "timestamp": datetime.utcnow().isoformat(),
            "current_demand_mw": current_demand,
            "historical_threshold_mw": historical_threshold,
            "temperature_c": current_temp,
            "peak_probability": probability,
            "alert_level": alert_level,
            "message": message
        }

    def get_current_prediction(self) -> dict:
        """Get the most recent peak prediction."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT time, demand_mw, peak_probability, alert_level, temperature_c
                FROM fact_demand_peaks
                ORDER BY time DESC
                LIMIT 1
            """))
            row = result.fetchone()

            if row:
                return {
                    "timestamp": row[0].isoformat() if row[0] else None,
                    "current_demand_mw": float(row[1]) if row[1] else 0,
                    "peak_probability": float(row[2]) if row[2] else 0,
                    "alert_level": row[3] or "low",
                    "temperature_c": float(row[4]) if row[4] else None,
                    "historical_threshold_mw": self._get_historical_threshold(),
                    "message": self._generate_message(row[3] or "low", float(row[2]) if row[2] else 0)
                }

        return self.update_prediction()

    def _get_current_demand(self) -> float:
        """Get the current Ontario demand from the database."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT ontario_demand_mw
                FROM fact_grid_load
                ORDER BY time DESC
                LIMIT 1
            """))
            value = result.scalar()
            return float(value) if value else 15000.0  # Default fallback

    def _get_historical_threshold(self) -> float:
        """
        Get the threshold based on historical top 5 peaks.

        Returns:
            95th percentile of top 5 historical peaks
        """
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT AVG(peak_demand_mw) * :threshold
                FROM (
                    SELECT peak_demand_mw
                    FROM historical_peaks
                    WHERE is_top_5 = TRUE
                    ORDER BY peak_demand_mw DESC
                    LIMIT 5
                ) top_peaks
            """), {"threshold": self.peak_threshold_percent})

            value = result.scalar()
            if value:
                return float(value)

            # Fallback: calculate from recent data
            result = db.execute(text("""
                SELECT MAX(ontario_demand_mw) * :threshold
                FROM fact_grid_load
                WHERE time > NOW() - INTERVAL '365 days'
            """), {"threshold": self.peak_threshold_percent})

            value = result.scalar()
            return float(value) if value else 22000.0  # Typical Ontario summer peak

    def _get_current_temperature(self) -> Optional[float]:
        """
        Fetch current temperature from OpenMeteo API via weather service.

        Uses cached weather service with retry logic.
        Toronto coordinates used as representative of GTA load center.
        """
        try:
            return weather_service.get_temperature()
        except Exception as e:
            logger.warning(f"Failed to fetch temperature: {e}")
            return None

    def _get_weather_context(self) -> dict:
        """
        Get full weather context for peak prediction.

        Returns temperature, forecast, and risk assessment.
        """
        try:
            return weather_service.get_peak_risk_weather()
        except Exception as e:
            logger.warning(f"Failed to fetch weather context: {e}")
            return {"temp_c": None, "risk_level": "unknown"}

    def _calculate_probability(
        self,
        current_demand: float,
        threshold: float,
        temperature: Optional[float]
    ) -> float:
        """
        Calculate the probability of a coincident peak.

        Factors:
        1. How close is current demand to the threshold?
        2. Is it a hot day (high cooling load)?
        3. Is it a weekday during business hours?
        4. Is it summer (June-September)?
        """
        if threshold == 0:
            return 0.0

        # Base probability from demand ratio
        demand_ratio = current_demand / threshold
        if demand_ratio < 0.7:
            base_prob = 0.0
        elif demand_ratio < 0.85:
            base_prob = 0.1
        elif demand_ratio < 0.95:
            base_prob = 0.3
        elif demand_ratio < 1.0:
            base_prob = 0.6
        else:
            base_prob = 0.85

        # Temperature modifier
        temp_modifier = 0.0
        if temperature:
            if temperature >= 35:
                temp_modifier = 0.15
            elif temperature >= 30:
                temp_modifier = 0.10
            elif temperature >= 25:
                temp_modifier = 0.05

        # Time-of-day modifier (peaks typically 2-6 PM)
        now = datetime.now()
        hour = now.hour
        if 14 <= hour <= 18:
            time_modifier = 0.05
        else:
            time_modifier = -0.05

        # Season modifier (summer peaks are most costly)
        month = now.month
        if 6 <= month <= 9:  # Summer
            season_modifier = 0.05
        else:
            season_modifier = -0.10

        probability = base_prob + temp_modifier + time_modifier + season_modifier
        return max(0.0, min(1.0, probability))  # Clamp to [0, 1]

    def _determine_alert_level(
        self,
        probability: float,
        demand: float,
        threshold: float,
        temperature: Optional[float]
    ) -> str:
        """
        Determine the alert level based on conditions.

        Levels:
        - critical: High probability of peak, immediate action recommended
        - high: Elevated risk, consider load reduction
        - medium: Moderate risk, stay alert
        - low: Normal conditions
        """
        # Critical conditions
        if probability >= 0.8:
            return "critical"

        if demand > threshold and temperature and temperature >= self.critical_temp:
            return "critical"

        # High conditions
        if probability >= 0.6:
            return "high"

        if demand > threshold * 0.95:
            return "high"

        # Medium conditions
        if probability >= 0.3:
            return "medium"

        if demand > threshold * 0.85:
            return "medium"

        return "low"

    def _store_prediction(
        self,
        demand: float,
        probability: float,
        alert_level: str,
        temperature: Optional[float]
    ):
        """Store the prediction in the database."""
        with get_db_context() as db:
            db.execute(text("""
                INSERT INTO fact_demand_peaks
                (time, demand_mw, peak_probability, alert_level, temperature_c)
                VALUES (NOW(), :demand, :probability, :alert, :temp)
            """), {
                "demand": demand,
                "probability": probability,
                "alert": alert_level,
                "temp": temperature
            })

    def _generate_message(self, alert_level: str, probability: float) -> str:
        """Generate a human-readable message for the alert level."""
        messages = {
            "critical": f"CRITICAL: {probability*100:.0f}% peak probability. "
                       "Immediate load curtailment recommended for Class A customers.",
            "high": f"HIGH ALERT: {probability*100:.0f}% peak probability. "
                   "Consider reducing non-essential loads.",
            "medium": f"ELEVATED: {probability*100:.0f}% peak probability. "
                     "Monitor conditions closely.",
            "low": "Normal conditions. No peak risk detected."
        }
        return messages.get(alert_level, messages["low"])

    def _get_fiscal_year_start(self) -> datetime:
        """
        Get the start of the current IESO fiscal year.

        IESO fiscal year runs May 1 to April 30.
        """
        now = datetime.now()
        if now.month >= self.FISCAL_YEAR_START_MONTH:
            # We're in the current fiscal year (May onwards)
            return datetime(now.year, self.FISCAL_YEAR_START_MONTH, self.FISCAL_YEAR_START_DAY)
        else:
            # We're in Jan-April, fiscal year started last May
            return datetime(now.year - 1, self.FISCAL_YEAR_START_MONTH, self.FISCAL_YEAR_START_DAY)

    def get_ytd_peak_context(self) -> dict:
        """
        Get Year-to-Date peak context for the GA Hunter.

        Returns the top 5 daily peaks since the fiscal year start,
        current load ranking, and whether we're in "danger zone."

        This is the core logic that transforms monitoring into decision support:
        - If current load is below the 5th highest peak, Class A customers are SAFE
        - If current load approaches/exceeds the 5th peak, they need to CURTAIL
        """
        fiscal_year_start = self._get_fiscal_year_start()
        current_demand = self._get_current_demand()

        with get_db_context() as db:
            # Get the Top 5 daily peaks since fiscal year start
            result = db.execute(text("""
                SELECT
                    date_trunc('day', time) as peak_date,
                    MAX(ontario_demand_mw) as daily_peak
                FROM fact_grid_load
                WHERE time >= :fiscal_start
                GROUP BY date_trunc('day', time)
                ORDER BY daily_peak DESC
                LIMIT 5
            """), {"fiscal_start": fiscal_year_start})

            rows = result.fetchall()
            top_5_peaks = []
            for row in rows:
                top_5_peaks.append({
                    "date": row[0].strftime("%Y-%m-%d") if row[0] else None,
                    "peak_mw": float(row[1]) if row[1] else 0
                })

            # Determine threshold (5th highest peak)
            # If we have fewer than 5 peaks, use a default threshold
            if len(top_5_peaks) >= 5:
                threshold_5th_peak = top_5_peaks[4]["peak_mw"]
            elif len(top_5_peaks) > 0:
                threshold_5th_peak = top_5_peaks[-1]["peak_mw"]
            else:
                threshold_5th_peak = 18000.0  # Default fallback

            # Calculate current rank
            rank = 1
            for peak in top_5_peaks:
                if current_demand < peak["peak_mw"]:
                    rank += 1

            # Determine if we're in the "danger zone"
            # Within 2% of the 5th peak = high risk
            is_top_5_candidate = current_demand > (threshold_5th_peak * 0.98)
            is_breaching = current_demand > threshold_5th_peak

            # Distance calculations
            distance_to_threshold = threshold_5th_peak - current_demand
            percent_of_threshold = (current_demand / threshold_5th_peak * 100) if threshold_5th_peak > 0 else 0

            # Get temperature for context
            temp = self._get_current_temperature()

            return {
                "timestamp": datetime.utcnow().isoformat(),
                "fiscal_year_start": fiscal_year_start.strftime("%Y-%m-%d"),
                "current_demand_mw": current_demand,
                "current_rank_ytd": rank,
                "threshold_5th_peak_mw": threshold_5th_peak,
                "distance_to_threshold_mw": distance_to_threshold,
                "percent_of_threshold": round(percent_of_threshold, 1),
                "is_top_5_candidate": is_top_5_candidate,
                "is_breaching_threshold": is_breaching,
                "top_5_peaks": top_5_peaks,
                "temperature_c": temp,
                "recommendation": self._get_ga_recommendation(
                    is_breaching, is_top_5_candidate, rank, distance_to_threshold
                )
            }

    def _get_ga_recommendation(
        self,
        is_breaching: bool,
        is_candidate: bool,
        rank: int,
        distance_mw: float
    ) -> dict:
        """
        Generate actionable recommendation for Class A customers.

        This is where the "value" lives - telling customers exactly what to do.
        """
        if is_breaching:
            return {
                "action": "CURTAIL_NOW",
                "urgency": "critical",
                "message": f"Current load EXCEEDS the 5th highest peak. "
                          f"Immediate load reduction recommended to avoid GA exposure. "
                          f"You are currently ranked #{rank} for the fiscal year.",
                "financial_impact": "HIGH - This hour will count toward your GA allocation if it remains a Top 5 peak."
            }
        elif is_candidate:
            return {
                "action": "PREPARE_TO_CURTAIL",
                "urgency": "high",
                "message": f"Within 2% of the 5th highest peak threshold. "
                          f"Only {abs(distance_mw):.0f} MW below threshold. "
                          f"Prepare for immediate load reduction.",
                "financial_impact": "MODERATE - Risk of entering Top 5 if load increases."
            }
        elif rank <= 5:
            return {
                "action": "MONITOR_CLOSELY",
                "urgency": "medium",
                "message": f"Currently ranked #{rank} YTD. "
                          f"{distance_mw:.0f} MW below threshold. "
                          f"Monitor conditions and prepare contingency.",
                "financial_impact": "LOW - Currently safe but conditions may change."
            }
        else:
            return {
                "action": "NORMAL_OPERATIONS",
                "urgency": "low",
                "message": f"Load is {distance_mw:.0f} MW below the Top 5 threshold. "
                          f"Safe to operate normally.",
                "financial_impact": "NONE - No GA exposure risk at current load levels."
            }

    def get_enhanced_prediction(self) -> dict:
        """
        Get enhanced prediction with GA Hunter context.

        Combines traditional peak prediction with YTD ranking for
        complete decision support.
        """
        basic_prediction = self.get_current_prediction()
        ytd_context = self.get_ytd_peak_context()

        # Enhance alert level based on YTD context
        if ytd_context["is_breaching_threshold"]:
            enhanced_level = "critical"
        elif ytd_context["is_top_5_candidate"]:
            enhanced_level = max(basic_prediction["alert_level"], "high",
                                key=lambda x: ["low", "medium", "high", "critical"].index(x))
        else:
            enhanced_level = basic_prediction["alert_level"]

        return {
            **basic_prediction,
            "alert_level": enhanced_level,
            "ytd_context": ytd_context,
            "message": self._generate_enhanced_message(enhanced_level, ytd_context)
        }

    def _generate_enhanced_message(self, alert_level: str, ytd_context: dict) -> str:
        """Generate message incorporating YTD ranking."""
        rank = ytd_context["current_rank_ytd"]
        threshold = ytd_context["threshold_5th_peak_mw"]
        current = ytd_context["current_demand_mw"]
        pct = ytd_context["percent_of_threshold"]

        if alert_level == "critical":
            return (f"CRITICAL: Ranked #{rank} YTD. Load ({current:.0f} MW) is at {pct:.0f}% of "
                   f"Top 5 threshold ({threshold:.0f} MW). Immediate curtailment recommended.")
        elif alert_level == "high":
            return (f"HIGH ALERT: Ranked #{rank} YTD. Approaching Top 5 threshold. "
                   f"Consider reducing non-essential loads.")
        elif alert_level == "medium":
            return f"ELEVATED: Ranked #{rank} YTD. Monitor conditions closely."
        else:
            return f"Normal conditions. Currently ranked #{rank} YTD. Safe to operate normally."
