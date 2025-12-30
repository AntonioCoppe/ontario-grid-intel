"""
Weather Service - OpenMeteo Integration with Caching.

Provides temperature data for Toronto (Ontario's load center)
to enable peak demand prediction.
"""

import logging
from datetime import datetime
from typing import Optional
import os

import openmeteo_requests
import requests_cache
from retry_requests import retry

from app.core.config import settings

logger = logging.getLogger(__name__)

# Setup OpenMeteo Client with caching (1 hour cache)
# Cache directory in /tmp for container compatibility
cache_dir = os.environ.get("WEATHER_CACHE_DIR", "/tmp/weather_cache")
cache_session = requests_cache.CachedSession(cache_dir, expire_after=3600)
retry_session = retry(cache_session, retries=5, backoff_factor=0.2)
openmeteo = openmeteo_requests.Client(session=retry_session)

# Toronto coordinates (Ontario's load center)
TORONTO_LAT = 43.7
TORONTO_LON = -79.42


class WeatherService:
    """Handles weather data retrieval with caching and retry logic."""

    def __init__(self):
        self.api_url = settings.openmeteo_api_url
        self.lat = TORONTO_LAT
        self.lon = TORONTO_LON

    def get_current_weather(self) -> Optional[dict]:
        """
        Fetch current weather conditions for Toronto.

        Returns:
            Dictionary with temperature, conditions, and metadata
        """
        try:
            params = {
                "latitude": self.lat,
                "longitude": self.lon,
                "current": ["temperature_2m", "relative_humidity_2m", "apparent_temperature", "is_day", "weather_code"],
                "timezone": "America/Toronto"
            }

            responses = openmeteo.weather_api(self.api_url, params=params)
            response = responses[0]

            current = response.Current()
            temp = current.Variables(0).Value()
            humidity = current.Variables(1).Value()
            feels_like = current.Variables(2).Value()
            is_day = bool(current.Variables(3).Value())
            weather_code = int(current.Variables(4).Value())

            return {
                "location": "Toronto",
                "temp_c": round(temp, 1),
                "feels_like_c": round(feels_like, 1),
                "humidity_percent": round(humidity, 0),
                "is_day": is_day,
                "condition": self._weather_code_to_condition(weather_code),
                "timestamp": datetime.now().isoformat(),
                "cached": cache_session.cache.contains(url=self.api_url)
            }
        except Exception as e:
            logger.error(f"Weather API Error: {e}")
            return None

    def get_hourly_forecast(self, hours: int = 24) -> Optional[list]:
        """
        Fetch hourly temperature forecast.

        Args:
            hours: Number of hours to forecast

        Returns:
            List of hourly forecasts
        """
        try:
            params = {
                "latitude": self.lat,
                "longitude": self.lon,
                "hourly": ["temperature_2m", "apparent_temperature"],
                "forecast_days": min(hours // 24 + 1, 7),
                "timezone": "America/Toronto"
            }

            responses = openmeteo.weather_api(self.api_url, params=params)
            response = responses[0]

            hourly = response.Hourly()
            temps = hourly.Variables(0).ValuesAsNumpy()
            feels_like = hourly.Variables(1).ValuesAsNumpy()

            # Get timestamps
            times = hourly.Time()
            time_end = hourly.TimeEnd()

            forecasts = []
            for i in range(min(hours, len(temps))):
                forecasts.append({
                    "hour": i,
                    "temp_c": round(float(temps[i]), 1),
                    "feels_like_c": round(float(feels_like[i]), 1)
                })

            return forecasts
        except Exception as e:
            logger.error(f"Forecast API Error: {e}")
            return None

    def get_temperature(self) -> Optional[float]:
        """
        Get just the current temperature (simplified call).

        Returns:
            Current temperature in Celsius, or None on error
        """
        weather = self.get_current_weather()
        return weather.get("temp_c") if weather else None

    def get_peak_risk_weather(self) -> dict:
        """
        Get weather data relevant for peak prediction.

        Returns:
            Dictionary with temperature, forecast high, and risk factors
        """
        current = self.get_current_weather()
        forecast = self.get_hourly_forecast(12)

        if not current:
            return {
                "temp_c": None,
                "forecast_high_c": None,
                "is_extreme": False,
                "risk_level": "unknown"
            }

        temp = current["temp_c"]

        # Calculate forecast high
        forecast_high = temp
        if forecast:
            forecast_high = max(f["temp_c"] for f in forecast)

        # Determine if extreme conditions
        is_extreme = temp > 30 or temp < -10

        # Risk level based on temperature
        if temp > 35 or temp < -20:
            risk_level = "critical"
        elif temp > 30 or temp < -10:
            risk_level = "high"
        elif temp > 25 or temp < 0:
            risk_level = "elevated"
        else:
            risk_level = "normal"

        return {
            "temp_c": temp,
            "feels_like_c": current.get("feels_like_c"),
            "humidity_percent": current.get("humidity_percent"),
            "forecast_high_c": forecast_high,
            "is_extreme": is_extreme,
            "risk_level": risk_level,
            "condition": current.get("condition"),
            "timestamp": current.get("timestamp")
        }

    @staticmethod
    def _weather_code_to_condition(code: int) -> str:
        """Convert WMO weather code to human-readable condition."""
        conditions = {
            0: "Clear",
            1: "Mainly Clear",
            2: "Partly Cloudy",
            3: "Overcast",
            45: "Foggy",
            48: "Depositing Rime Fog",
            51: "Light Drizzle",
            53: "Moderate Drizzle",
            55: "Dense Drizzle",
            61: "Slight Rain",
            63: "Moderate Rain",
            65: "Heavy Rain",
            71: "Slight Snow",
            73: "Moderate Snow",
            75: "Heavy Snow",
            77: "Snow Grains",
            80: "Slight Rain Showers",
            81: "Moderate Rain Showers",
            82: "Violent Rain Showers",
            85: "Slight Snow Showers",
            86: "Heavy Snow Showers",
            95: "Thunderstorm",
            96: "Thunderstorm with Slight Hail",
            99: "Thunderstorm with Heavy Hail"
        }
        return conditions.get(code, "Unknown")


# Singleton instance for easy import
weather_service = WeatherService()


def get_toronto_weather() -> Optional[dict]:
    """
    Convenience function to get Toronto weather.

    Used by peak predictor and other services.
    """
    return weather_service.get_current_weather()
