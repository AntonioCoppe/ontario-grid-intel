"""
Alert Service - Push notification system for GA peak events.

This service monitors peak probability and triggers alerts when
thresholds are crossed. Supports mock notifications for development
and can be extended to real SMS/Email (Twilio/SendGrid).
"""

import logging
from datetime import datetime, timedelta
from typing import Optional, List
from sqlalchemy import text

from app.db.session import get_db_context
from app.services.peak_predictor import PeakPredictor

logger = logging.getLogger(__name__)


class AlertService:
    """
    Manages peak event alerts for Class A industrial customers.

    Monitors peak_probability and triggers notifications when
    user-defined thresholds are crossed.
    """

    # Cooldown period between alerts (minutes)
    ALERT_COOLDOWN_MINUTES = 30

    def __init__(self):
        self.predictor = PeakPredictor()

    def check_and_alert(self) -> dict:
        """
        Check current conditions and trigger alerts if thresholds exceeded.

        This is called periodically by the Celery worker.

        Returns:
            Summary of alerts triggered
        """
        # Get current prediction
        prediction = self.predictor.get_enhanced_prediction()
        current_prob = prediction.get("peak_probability", 0)
        alert_level = prediction.get("alert_level", "low")

        # Get all user alert settings
        settings = self._get_all_alert_settings()

        alerts_triggered = []

        for setting in settings:
            user_id = setting["user_id"]
            threshold = setting["alert_threshold"]
            last_alert = setting.get("last_alert_time")

            # Check if alert should be triggered
            if self._should_trigger_alert(current_prob, threshold, last_alert):
                alert = self._trigger_alert(
                    user_id=user_id,
                    probability=current_prob,
                    alert_level=alert_level,
                    prediction=prediction,
                    channels=setting.get("channels", ["in_app"])
                )
                if alert:
                    alerts_triggered.append(alert)

        return {
            "timestamp": datetime.utcnow().isoformat(),
            "current_probability": current_prob,
            "alert_level": alert_level,
            "alerts_triggered": len(alerts_triggered),
            "alerts": alerts_triggered
        }

    def _should_trigger_alert(
        self,
        current_prob: float,
        threshold: float,
        last_alert: Optional[datetime]
    ) -> bool:
        """Determine if an alert should be triggered."""
        # Must exceed threshold
        if current_prob < threshold:
            return False

        # Check cooldown
        if last_alert:
            cooldown_end = last_alert + timedelta(minutes=self.ALERT_COOLDOWN_MINUTES)
            if datetime.utcnow() < cooldown_end:
                return False

        return True

    def _trigger_alert(
        self,
        user_id: str,
        probability: float,
        alert_level: str,
        prediction: dict,
        channels: List[str]
    ) -> Optional[dict]:
        """
        Trigger an alert through specified channels.

        Channels:
        - in_app: Store in database for UI display
        - email: Send email (mock for now)
        - sms: Send SMS (mock for now)
        """
        alert_data = {
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
            "probability": probability,
            "alert_level": alert_level,
            "message": self._generate_alert_message(probability, alert_level, prediction),
            "channels_notified": [],
            "ytd_context": prediction.get("ytd_context", {})
        }

        # Always store in-app notification
        if "in_app" in channels:
            self._store_in_app_alert(user_id, alert_data)
            alert_data["channels_notified"].append("in_app")

        # Mock email notification
        if "email" in channels:
            self._send_mock_email(user_id, alert_data)
            alert_data["channels_notified"].append("email")

        # Mock SMS notification
        if "sms" in channels:
            self._send_mock_sms(user_id, alert_data)
            alert_data["channels_notified"].append("sms")

        # Update last alert time
        self._update_last_alert_time(user_id)

        logger.info(f"Alert triggered for user {user_id}: {alert_level} ({probability*100:.0f}%)")

        return alert_data

    def _generate_alert_message(
        self,
        probability: float,
        alert_level: str,
        prediction: dict
    ) -> str:
        """Generate human-readable alert message."""
        ytd = prediction.get("ytd_context", {})
        current_demand = ytd.get("current_demand_mw", 0)
        threshold = ytd.get("threshold_5th_peak_mw", 0)
        distance = ytd.get("distance_to_threshold_mw", 0)

        if alert_level == "critical":
            return (
                f"🚨 CRITICAL PEAK ALERT: {probability*100:.0f}% probability of coincident peak. "
                f"Current demand: {current_demand:,.0f} MW. "
                f"You are {abs(distance):,.0f} MW {'above' if distance < 0 else 'below'} the Top 5 threshold. "
                f"IMMEDIATE LOAD CURTAILMENT RECOMMENDED."
            )
        elif alert_level == "high":
            return (
                f"⚠️ HIGH PEAK RISK: {probability*100:.0f}% probability. "
                f"Current demand: {current_demand:,.0f} MW ({distance:,.0f} MW below threshold). "
                f"Prepare for potential load reduction."
            )
        else:
            return (
                f"📊 ELEVATED PEAK RISK: {probability*100:.0f}% probability. "
                f"Current demand: {current_demand:,.0f} MW. Monitor conditions."
            )

    def _store_in_app_alert(self, user_id: str, alert_data: dict):
        """Store alert in database for UI display."""
        with get_db_context() as db:
            db.execute(text("""
                INSERT INTO user_alerts
                (user_id, alert_time, alert_level, probability, message, is_read)
                VALUES (:user_id, NOW(), :level, :prob, :message, FALSE)
            """), {
                "user_id": user_id,
                "level": alert_data["alert_level"],
                "prob": alert_data["probability"],
                "message": alert_data["message"]
            })

    def _send_mock_email(self, user_id: str, alert_data: dict):
        """Mock email notification (logs instead of sending)."""
        logger.info(f"[MOCK EMAIL] To: {user_id}")
        logger.info(f"[MOCK EMAIL] Subject: Ontario Grid - {alert_data['alert_level'].upper()} Peak Alert")
        logger.info(f"[MOCK EMAIL] Body: {alert_data['message']}")

    def _send_mock_sms(self, user_id: str, alert_data: dict):
        """Mock SMS notification (logs instead of sending)."""
        # Truncate message for SMS
        sms_message = alert_data["message"][:160]
        logger.info(f"[MOCK SMS] To: {user_id}")
        logger.info(f"[MOCK SMS] Message: {sms_message}")

    def _update_last_alert_time(self, user_id: str):
        """Update the last alert timestamp for a user."""
        with get_db_context() as db:
            db.execute(text("""
                UPDATE user_alert_settings
                SET last_alert_time = NOW()
                WHERE user_id = :user_id
            """), {"user_id": user_id})

    def _get_all_alert_settings(self) -> List[dict]:
        """Get all active user alert settings."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    user_id,
                    alert_threshold,
                    channels,
                    last_alert_time,
                    facility_load_mw
                FROM user_alert_settings
                WHERE alerts_enabled = TRUE
            """))

            rows = result.fetchall()
            settings = []
            for row in rows:
                settings.append({
                    "user_id": row[0],
                    "alert_threshold": float(row[1]) if row[1] else 0.8,
                    "channels": row[2].split(",") if row[2] else ["in_app"],
                    "last_alert_time": row[3],
                    "facility_load_mw": float(row[4]) if row[4] else None
                })

            return settings

    def get_user_alerts(self, user_id: str, limit: int = 20) -> List[dict]:
        """Get recent alerts for a user."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    id,
                    alert_time,
                    alert_level,
                    probability,
                    message,
                    is_read
                FROM user_alerts
                WHERE user_id = :user_id
                ORDER BY alert_time DESC
                LIMIT :limit
            """), {"user_id": user_id, "limit": limit})

            alerts = []
            for row in result.fetchall():
                alerts.append({
                    "id": row[0],
                    "timestamp": row[1].isoformat() if row[1] else None,
                    "alert_level": row[2],
                    "probability": float(row[3]) if row[3] else 0,
                    "message": row[4],
                    "is_read": row[5]
                })

            return alerts

    def mark_alert_read(self, user_id: str, alert_id: int):
        """Mark an alert as read."""
        with get_db_context() as db:
            db.execute(text("""
                UPDATE user_alerts
                SET is_read = TRUE
                WHERE id = :alert_id AND user_id = :user_id
            """), {"alert_id": alert_id, "user_id": user_id})

    def get_unread_count(self, user_id: str) -> int:
        """Get count of unread alerts for a user."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT COUNT(*)
                FROM user_alerts
                WHERE user_id = :user_id AND is_read = FALSE
            """), {"user_id": user_id})
            return result.scalar() or 0


# Settings management functions
def get_user_settings(user_id: str) -> dict:
    """Get user settings (alert preferences and facility info)."""
    with get_db_context() as db:
        result = db.execute(text("""
            SELECT
                alert_threshold,
                alerts_enabled,
                channels,
                facility_load_mw,
                facility_name
            FROM user_alert_settings
            WHERE user_id = :user_id
        """), {"user_id": user_id})

        row = result.fetchone()
        if row:
            return {
                "user_id": user_id,
                "alert_threshold": float(row[0]) if row[0] else 0.8,
                "alerts_enabled": row[1] if row[1] is not None else True,
                "channels": row[2].split(",") if row[2] else ["in_app"],
                "facility_load_mw": float(row[3]) if row[3] else None,
                "facility_name": row[4]
            }

        # Return defaults if no settings exist
        return {
            "user_id": user_id,
            "alert_threshold": 0.8,
            "alerts_enabled": False,
            "channels": ["in_app"],
            "facility_load_mw": None,
            "facility_name": None
        }


def save_user_settings(
    user_id: str,
    alert_threshold: float = 0.8,
    alerts_enabled: bool = True,
    channels: List[str] = None,
    facility_load_mw: float = None,
    facility_name: str = None
) -> dict:
    """Save or update user settings."""
    if channels is None:
        channels = ["in_app"]

    with get_db_context() as db:
        # Upsert settings
        db.execute(text("""
            INSERT INTO user_alert_settings
            (user_id, alert_threshold, alerts_enabled, channels, facility_load_mw, facility_name)
            VALUES (:user_id, :threshold, :enabled, :channels, :load, :name)
            ON CONFLICT (user_id)
            DO UPDATE SET
                alert_threshold = :threshold,
                alerts_enabled = :enabled,
                channels = :channels,
                facility_load_mw = :load,
                facility_name = :name,
                updated_at = NOW()
        """), {
            "user_id": user_id,
            "threshold": alert_threshold,
            "enabled": alerts_enabled,
            "channels": ",".join(channels),
            "load": facility_load_mw,
            "name": facility_name
        })

    return get_user_settings(user_id)


# Singleton instance
alert_service = AlertService()
