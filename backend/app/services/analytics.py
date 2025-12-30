"""
Analytics Service - Shadow Price Calculator and Grid Analysis.

This service calculates:
1. Shadow prices (congestion costs at specific nodes)
2. Grid efficiency metrics
3. Renewable integration analysis
"""

import logging
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_db_context

logger = logging.getLogger(__name__)


class AnalyticsService:
    """
    Handles grid analytics calculations.

    Key Features:
    - Shadow Price calculation: When shadow price at a node is negative,
      it indicates transmission line congestion
    - Price volatility tracking
    - Renewable curtailment detection
    """

    def run_hourly_analysis(self) -> dict:
        """
        Run hourly analytics calculations.

        Returns:
            Dictionary with analysis results
        """
        results = {
            "timestamp": datetime.utcnow().isoformat(),
            "shadow_price_analysis": self._analyze_shadow_prices(),
            "congestion_zones": self._identify_congestion_zones(),
            "renewable_curtailment": self._check_renewable_curtailment()
        }
        return results

    def _analyze_shadow_prices(self) -> dict:
        """
        Analyze shadow prices to identify congestion patterns.

        Shadow Price Logic:
        - Negative shadow price = line congestion (too much supply)
        - Positive shadow price = deficit (high demand)
        - Near zero = balanced flow
        """
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    time_bucket('1 hour', time) AS hour,
                    AVG(shadow_price) AS avg_shadow_price,
                    MIN(shadow_price) AS min_shadow_price,
                    MAX(shadow_price) AS max_shadow_price,
                    COUNT(*) FILTER (WHERE shadow_price < -5) AS congestion_periods
                FROM fact_market_price
                WHERE time > NOW() - INTERVAL '24 hours'
                GROUP BY hour
                ORDER BY hour DESC
                LIMIT 24
            """))

            rows = result.fetchall()

            return {
                "hourly_data": [
                    {
                        "hour": str(row[0]),
                        "avg_shadow_price": float(row[1]) if row[1] else 0,
                        "min_shadow_price": float(row[2]) if row[2] else 0,
                        "max_shadow_price": float(row[3]) if row[3] else 0,
                        "congestion_periods": row[4] or 0
                    }
                    for row in rows
                ],
                "total_congestion_events": sum(row[4] or 0 for row in rows)
            }

    def _identify_congestion_zones(self) -> list[dict]:
        """
        Identify zones with transmission congestion.

        In Ontario, congestion typically occurs at:
        - Bruce Nuclear area (southwest)
        - Northwest Ontario import constraints
        - GTA/Toronto load pocket
        """
        with get_db_context() as db:
            # Check intertie congestion
            result = db.execute(text("""
                SELECT
                    i.intertie_name,
                    i.connected_region,
                    AVG(f.congestion_percent) AS avg_congestion,
                    MAX(f.congestion_percent) AS max_congestion,
                    COUNT(*) FILTER (WHERE f.congestion_percent > 80) AS high_congestion_count
                FROM fact_intertie_flow f
                JOIN dim_interties i ON f.intertie_id = i.intertie_id
                WHERE f.time > NOW() - INTERVAL '24 hours'
                GROUP BY i.intertie_id, i.intertie_name, i.connected_region
                ORDER BY avg_congestion DESC
            """))

            return [
                {
                    "zone": row[0],
                    "region": row[1],
                    "avg_congestion_percent": float(row[2]) if row[2] else 0,
                    "max_congestion_percent": float(row[3]) if row[3] else 0,
                    "high_congestion_events": row[4] or 0,
                    "status": "critical" if (row[2] or 0) > 80 else "warning" if (row[2] or 0) > 50 else "normal"
                }
                for row in result.fetchall()
            ]

    def _check_renewable_curtailment(self) -> dict:
        """
        Check for renewable energy curtailment.

        Curtailment indicators:
        - Negative prices combined with high wind/solar output
        - Shadow prices at renewable-heavy nodes going negative
        """
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    time_bucket('1 hour', g.time) AS hour,
                    SUM(CASE WHEN f.fuel_name = 'Wind' THEN g.output_mw ELSE 0 END) AS wind_mw,
                    SUM(CASE WHEN f.fuel_name = 'Solar' THEN g.output_mw ELSE 0 END) AS solar_mw,
                    p.hoep AS price
                FROM fact_generation_by_fuel g
                JOIN dim_fuel_types f ON g.fuel_id = f.fuel_id
                LEFT JOIN fact_market_price p ON time_bucket('1 hour', g.time) = time_bucket('1 hour', p.time)
                WHERE g.time > NOW() - INTERVAL '24 hours'
                    AND f.fuel_name IN ('Wind', 'Solar')
                GROUP BY hour, p.hoep
                ORDER BY hour DESC
            """))

            rows = result.fetchall()
            curtailment_periods = [
                row for row in rows
                if row[3] and row[3] < 0 and (row[1] or 0) + (row[2] or 0) > 1000
            ]

            return {
                "curtailment_events_24h": len(curtailment_periods),
                "likely_curtailed": len(curtailment_periods) > 0,
                "periods": [
                    {
                        "hour": str(row[0]),
                        "wind_mw": float(row[1]) if row[1] else 0,
                        "solar_mw": float(row[2]) if row[2] else 0,
                        "price": float(row[3]) if row[3] else 0
                    }
                    for row in curtailment_periods[:5]  # Top 5 events
                ]
            }

    def get_shadow_price_heatmap(self) -> dict:
        """
        Generate shadow price heatmap data for visualization.

        Returns data suitable for a geographic heatmap showing
        congestion intensity across Ontario.
        """
        # For now, return zone-based data
        # In production, this would use actual node data from IESO
        zones = [
            {"name": "Bruce", "lat": 44.33, "lng": -81.60, "type": "nuclear"},
            {"name": "Darlington", "lat": 43.87, "lng": -78.72, "type": "nuclear"},
            {"name": "Pickering", "lat": 43.81, "lng": -79.07, "type": "nuclear"},
            {"name": "Toronto", "lat": 43.65, "lng": -79.38, "type": "load_center"},
            {"name": "Niagara", "lat": 43.08, "lng": -79.07, "type": "hydro"},
            {"name": "Ottawa", "lat": 45.42, "lng": -75.69, "type": "load_center"},
        ]

        with get_db_context() as db:
            result = db.execute(text("""
                SELECT AVG(shadow_price) as avg_shadow
                FROM fact_market_price
                WHERE time > NOW() - INTERVAL '1 hour'
            """))
            avg_shadow = result.scalar() or 0

        # Simulate zone-specific shadow prices based on avg
        import random
        for zone in zones:
            base = float(avg_shadow)
            if zone["type"] == "nuclear":
                # Nuclear zones often have lower/negative shadow prices
                zone["shadow_price"] = base - random.uniform(0, 10)
            elif zone["type"] == "load_center":
                # Load centers have higher shadow prices
                zone["shadow_price"] = base + random.uniform(0, 15)
            else:
                zone["shadow_price"] = base + random.uniform(-5, 5)

            # Determine congestion status
            if zone["shadow_price"] < -5:
                zone["status"] = "surplus"  # Congested, excess supply
            elif zone["shadow_price"] > 20:
                zone["status"] = "deficit"  # High demand
            else:
                zone["status"] = "balanced"

        return {
            "timestamp": datetime.utcnow().isoformat(),
            "zones": zones,
            "ontario_avg_shadow_price": float(avg_shadow)
        }
