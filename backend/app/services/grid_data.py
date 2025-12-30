"""
Grid Data Service - Handles data retrieval for API endpoints.

Implements Smart Downsampling:
- < 48 hours: Use raw 5-minute data (high precision)
- >= 48 hours: Use hourly continuous aggregates (performance)
- >= 7 days: Use daily aggregates (ultra performance)

This prevents browser crashes when querying large date ranges.
"""

import logging
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_db_context
from app.schemas.grid import (
    DashboardSummary, GridLoadResponse, FuelMixResponse,
    MarketPriceResponse, IntertieFlowResponse, PeakPrediction,
    FuelTypeData, IntertieData, DispatchStackData, DispatchStackResponse
)

logger = logging.getLogger(__name__)

# Smart downsampling thresholds (in hours)
RAW_DATA_THRESHOLD = 48  # Use raw data for < 48 hours
HOURLY_AGG_THRESHOLD = 168  # Use hourly for < 7 days, daily for >= 7 days


class GridDataService:
    """Service for retrieving grid data from the database."""

    def get_dashboard_summary(self) -> DashboardSummary:
        """Get comprehensive dashboard summary data."""
        with get_db_context() as db:
            # Current demand
            demand_result = db.execute(text("""
                SELECT time, ontario_demand_mw, total_output_mw
                FROM fact_grid_load
                ORDER BY time DESC
                LIMIT 1
            """))
            demand_row = demand_result.fetchone()
            current_demand = float(demand_row[1]) if demand_row else 0

            # Current price
            price_result = db.execute(text("""
                SELECT hoep FROM fact_market_price
                ORDER BY time DESC LIMIT 1
            """))
            current_price = float(price_result.scalar() or 0)

            # Fuel mix (latest)
            fuel_result = db.execute(text("""
                SELECT f.fuel_name, g.output_mw
                FROM fact_generation_by_fuel g
                JOIN dim_fuel_types f ON g.fuel_id = f.fuel_id
                WHERE g.time = (SELECT MAX(time) FROM fact_generation_by_fuel)
            """))
            fuel_rows = fuel_result.fetchall()

            total_gen = sum(float(row[1] or 0) for row in fuel_rows)
            fuel_percents = {row[0].lower(): float(row[1] or 0) / total_gen * 100 if total_gen > 0 else 0 for row in fuel_rows}

            # Net interchange
            intertie_result = db.execute(text("""
                SELECT SUM(scheduled_flow_mw)
                FROM fact_intertie_flow
                WHERE time = (SELECT MAX(time) FROM fact_intertie_flow)
            """))
            net_interchange = float(intertie_result.scalar() or 0)

            # 24h stats
            stats_result = db.execute(text("""
                SELECT
                    MAX(ontario_demand_mw), MIN(ontario_demand_mw)
                FROM fact_grid_load
                WHERE time > NOW() - INTERVAL '24 hours'
            """))
            stats_row = stats_result.fetchone()

            price_stats = db.execute(text("""
                SELECT MAX(hoep), MIN(hoep), AVG(hoep)
                FROM fact_market_price
                WHERE time > NOW() - INTERVAL '24 hours'
            """))
            price_row = price_stats.fetchone()

            # Peak prediction
            from app.services.peak_predictor import PeakPredictor
            predictor = PeakPredictor()
            peak_data = predictor.get_current_prediction()

            return DashboardSummary(
                timestamp=datetime.utcnow(),
                current_demand_mw=current_demand,
                current_price_hoep=current_price,
                total_generation_mw=total_gen,
                nuclear_percent=fuel_percents.get("nuclear", 0),
                hydro_percent=fuel_percents.get("hydro", 0),
                wind_percent=fuel_percents.get("wind", 0),
                solar_percent=fuel_percents.get("solar", 0),
                gas_percent=fuel_percents.get("gas", 0),
                biofuel_percent=fuel_percents.get("biofuel", 0),
                net_interchange_mw=net_interchange,
                is_exporting=net_interchange > 0,
                peak_prediction=PeakPrediction(**peak_data),
                demand_24h_high_mw=float(stats_row[0] or 0) if stats_row else 0,
                demand_24h_low_mw=float(stats_row[1] or 0) if stats_row else 0,
                price_24h_high=float(price_row[0] or 0) if price_row else 0,
                price_24h_low=float(price_row[1] or 0) if price_row else 0,
                price_24h_avg=float(price_row[2] or 0) if price_row else 0
            )

    def get_load_history(self, hours: int = 24) -> list[GridLoadResponse]:
        """
        Get load history with smart downsampling.

        - < 48 hours: Raw 5-minute data
        - >= 48 hours: Hourly aggregates
        - >= 168 hours (7 days): Daily aggregates
        """
        with get_db_context() as db:
            if hours < RAW_DATA_THRESHOLD:
                # Use raw 5-minute data for short ranges
                query = """
                    SELECT time, ontario_demand_mw, total_output_mw, surplus_baseload_mw
                    FROM fact_grid_load
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    ORDER BY time ASC
                """.replace(":hours", str(hours))
            elif hours < HOURLY_AGG_THRESHOLD:
                # Use hourly aggregates for medium ranges
                query = """
                    SELECT
                        time_bucket('1 hour', time) AS time,
                        AVG(ontario_demand_mw) AS ontario_demand_mw,
                        AVG(total_output_mw) AS total_output_mw,
                        AVG(surplus_baseload_mw) AS surplus_baseload_mw
                    FROM fact_grid_load
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    GROUP BY time_bucket('1 hour', time)
                    ORDER BY time ASC
                """.replace(":hours", str(hours))
            else:
                # Use daily aggregates for long ranges
                query = """
                    SELECT
                        time_bucket('1 day', time) AS time,
                        AVG(ontario_demand_mw) AS ontario_demand_mw,
                        AVG(total_output_mw) AS total_output_mw,
                        AVG(surplus_baseload_mw) AS surplus_baseload_mw
                    FROM fact_grid_load
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    GROUP BY time_bucket('1 day', time)
                    ORDER BY time ASC
                """.replace(":hours", str(hours))

            result = db.execute(text(query))

            return [
                GridLoadResponse(
                    time=row[0],
                    ontario_demand_mw=float(row[1] or 0),
                    total_output_mw=float(row[2]) if row[2] else None,
                    surplus_baseload_mw=float(row[3]) if row[3] else None
                )
                for row in result.fetchall()
            ]

    def get_price_history(self, hours: int = 24) -> list[MarketPriceResponse]:
        """
        Get price history with smart downsampling.

        - < 48 hours: Raw 5-minute data
        - >= 48 hours: Hourly aggregates
        - >= 168 hours (7 days): Daily aggregates
        """
        with get_db_context() as db:
            if hours < RAW_DATA_THRESHOLD:
                # Use raw 5-minute data for short ranges
                query = """
                    SELECT time, hoep, predispatch_price, shadow_price, zone_name
                    FROM fact_market_price
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    ORDER BY time ASC
                """.replace(":hours", str(hours))
            elif hours < HOURLY_AGG_THRESHOLD:
                # Use hourly aggregates for medium ranges
                query = """
                    SELECT
                        time_bucket('1 hour', time) AS time,
                        AVG(hoep) AS hoep,
                        AVG(predispatch_price) AS predispatch_price,
                        AVG(shadow_price) AS shadow_price,
                        'Ontario' AS zone_name
                    FROM fact_market_price
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    GROUP BY time_bucket('1 hour', time)
                    ORDER BY time ASC
                """.replace(":hours", str(hours))
            else:
                # Use daily aggregates for long ranges
                query = """
                    SELECT
                        time_bucket('1 day', time) AS time,
                        AVG(hoep) AS hoep,
                        AVG(predispatch_price) AS predispatch_price,
                        AVG(shadow_price) AS shadow_price,
                        'Ontario' AS zone_name
                    FROM fact_market_price
                    WHERE time > NOW() - INTERVAL ':hours hours'
                    GROUP BY time_bucket('1 day', time)
                    ORDER BY time ASC
                """.replace(":hours", str(hours))

            result = db.execute(text(query))

            return [
                MarketPriceResponse(
                    time=row[0],
                    hoep=float(row[1] or 0),
                    predispatch_price=float(row[2]) if row[2] else None,
                    shadow_price=float(row[3]) if row[3] else None,
                    zone_name=row[4] or "Ontario"
                )
                for row in result.fetchall()
            ]

    def get_fuel_mix_current(self) -> FuelMixResponse:
        """Get current fuel mix breakdown."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT g.time, f.fuel_id, f.fuel_name, f.fuel_category,
                       f.color_hex, g.output_mw, g.capacity_factor
                FROM fact_generation_by_fuel g
                JOIN dim_fuel_types f ON g.fuel_id = f.fuel_id
                WHERE g.time = (SELECT MAX(time) FROM fact_generation_by_fuel)
                ORDER BY f.display_order
            """))

            rows = result.fetchall()
            if not rows:
                return FuelMixResponse(
                    time=datetime.utcnow(),
                    fuel_mix=[],
                    total_generation_mw=0
                )

            fuel_mix = [
                FuelTypeData(
                    fuel_id=row[1],
                    fuel_name=row[2],
                    fuel_category=row[3],
                    color_hex=row[4] or "#888888",
                    output_mw=float(row[5] or 0),
                    capacity_factor=float(row[6]) if row[6] else None
                )
                for row in rows
            ]

            total = sum(f.output_mw for f in fuel_mix)

            return FuelMixResponse(
                time=rows[0][0],
                fuel_mix=fuel_mix,
                total_generation_mw=total
            )

    def get_intertie_flows(self) -> IntertieFlowResponse:
        """Get current intertie flow data."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    f.time, i.intertie_id, i.intertie_name, i.connected_region,
                    f.scheduled_flow_mw, f.actual_flow_mw, f.congestion_percent,
                    i.max_import_mw, i.max_export_mw,
                    i.latitude_start, i.longitude_start,
                    i.latitude_end, i.longitude_end
                FROM fact_intertie_flow f
                JOIN dim_interties i ON f.intertie_id = i.intertie_id
                WHERE f.time = (SELECT MAX(time) FROM fact_intertie_flow)
            """))

            rows = result.fetchall()
            if not rows:
                # Return default data if no data in DB
                return self._get_default_intertie_data()

            interties = []
            for row in rows:
                flow = float(row[4] or 0)
                if flow > 0:
                    direction = "export"
                elif flow < 0:
                    direction = "import"
                else:
                    direction = "neutral"

                interties.append(IntertieData(
                    intertie_id=row[1],
                    intertie_name=row[2],
                    connected_region=row[3],
                    scheduled_flow_mw=flow,
                    actual_flow_mw=float(row[5]) if row[5] else None,
                    congestion_percent=float(row[6] or 0),
                    max_import_mw=float(row[7] or 0),
                    max_export_mw=float(row[8] or 0),
                    flow_direction=direction,
                    latitude_start=float(row[9] or 0),
                    longitude_start=float(row[10] or 0),
                    latitude_end=float(row[11] or 0),
                    longitude_end=float(row[12] or 0)
                ))

            net_flow = sum(i.scheduled_flow_mw for i in interties)

            return IntertieFlowResponse(
                time=rows[0][0],
                interties=interties,
                net_flow_mw=net_flow
            )

    def _get_default_intertie_data(self) -> IntertieFlowResponse:
        """Return default intertie data when DB is empty."""
        default_interties = [
            IntertieData(
                intertie_id=1, intertie_name="Michigan", connected_region="Michigan",
                scheduled_flow_mw=0, actual_flow_mw=0, congestion_percent=0,
                max_import_mw=1900, max_export_mw=1900, flow_direction="neutral",
                latitude_start=42.3149, longitude_start=-83.0364,
                latitude_end=42.3314, longitude_end=-83.0458
            ),
            IntertieData(
                intertie_id=2, intertie_name="New York", connected_region="New York",
                scheduled_flow_mw=0, actual_flow_mw=0, congestion_percent=0,
                max_import_mw=2025, max_export_mw=1650, flow_direction="neutral",
                latitude_start=44.1312, longitude_start=-76.3067,
                latitude_end=44.2253, longitude_end=-76.4997
            ),
            IntertieData(
                intertie_id=3, intertie_name="Quebec", connected_region="Quebec",
                scheduled_flow_mw=0, actual_flow_mw=0, congestion_percent=0,
                max_import_mw=1295, max_export_mw=1310, flow_direction="neutral",
                latitude_start=45.5017, longitude_start=-73.5673,
                latitude_end=45.5088, longitude_end=-73.5878
            ),
            IntertieData(
                intertie_id=4, intertie_name="Manitoba", connected_region="Manitoba",
                scheduled_flow_mw=0, actual_flow_mw=0, congestion_percent=0,
                max_import_mw=315, max_export_mw=315, flow_direction="neutral",
                latitude_start=49.8951, longitude_start=-97.1384,
                latitude_end=49.9000, longitude_end=-97.1500
            )
        ]
        return IntertieFlowResponse(
            time=datetime.utcnow(),
            interties=default_interties,
            net_flow_mw=0
        )

    def get_dispatch_stack(self, hours: int = 24) -> DispatchStackResponse:
        """Get dispatch stack data for visualization."""
        with get_db_context() as db:
            result = db.execute(text("""
                SELECT
                    time_bucket('1 hour', g.time) AS hour,
                    MAX(CASE WHEN f.fuel_name = 'Nuclear' THEN g.output_mw END) AS nuclear,
                    MAX(CASE WHEN f.fuel_name = 'Hydro' THEN g.output_mw END) AS hydro,
                    MAX(CASE WHEN f.fuel_name = 'Wind' THEN g.output_mw END) AS wind,
                    MAX(CASE WHEN f.fuel_name = 'Solar' THEN g.output_mw END) AS solar,
                    MAX(CASE WHEN f.fuel_name = 'Gas' THEN g.output_mw END) AS gas,
                    MAX(CASE WHEN f.fuel_name = 'Biofuel' THEN g.output_mw END) AS biofuel
                FROM fact_generation_by_fuel g
                JOIN dim_fuel_types f ON g.fuel_id = f.fuel_id
                WHERE g.time > NOW() - INTERVAL ':hours hours'
                GROUP BY hour
                ORDER BY hour ASC
            """.replace(":hours", str(hours))))

            gen_rows = result.fetchall()

            # Get prices for the same period
            price_result = db.execute(text("""
                SELECT time_bucket('1 hour', time) AS hour, AVG(hoep) AS avg_price
                FROM fact_market_price
                WHERE time > NOW() - INTERVAL ':hours hours'
                GROUP BY hour
                ORDER BY hour ASC
            """.replace(":hours", str(hours))))

            price_dict = {row[0]: float(row[1] or 0) for row in price_result.fetchall()}

            data = []
            for row in gen_rows:
                hour = row[0]
                data.append(DispatchStackData(
                    time=hour,
                    nuclear_mw=float(row[1] or 0),
                    hydro_mw=float(row[2] or 0),
                    wind_mw=float(row[3] or 0),
                    solar_mw=float(row[4] or 0),
                    gas_mw=float(row[5] or 0),
                    biofuel_mw=float(row[6] or 0),
                    price_hoep=price_dict.get(hour, 0)
                ))

            fuel_colors = {
                "nuclear": "#8B5CF6",
                "hydro": "#06B6D4",
                "wind": "#22C55E",
                "solar": "#FBBF24",
                "gas": "#EF4444",
                "biofuel": "#84CC16"
            }

            return DispatchStackResponse(data=data, fuel_colors=fuel_colors)
