"""
IESO Data Ingestion Engine using gridstatus library.

This module handles fetching data from IESO and storing it in TimescaleDB.
Uses the gridstatus library which provides clean Pandas DataFrames.

Includes data freshness monitoring for production reliability.
"""

import logging
from datetime import datetime, timedelta
from typing import Optional
import pandas as pd

try:
    import gridstatus
except ImportError:
    gridstatus = None

from sqlalchemy.orm import Session
from sqlalchemy import text

from app.db.session import get_db_context
from app.core.config import settings

logger = logging.getLogger(__name__)

# Data freshness thresholds (in seconds)
STALE_DATA_THRESHOLD = 1800  # 30 minutes
CRITICAL_STALE_THRESHOLD = 3600  # 1 hour


def check_data_freshness() -> dict:
    """
    Check if database data is stale (Dead Man's Switch).

    Returns:
        Dictionary with freshness status for each data type
    """
    freshness_report = {
        "timestamp": datetime.utcnow().isoformat(),
        "status": "healthy",
        "alerts": [],
        "data_types": {}
    }

    data_checks = [
        ("load", "fact_grid_load", "time"),
        ("prices", "fact_market_price", "time"),
        ("fuel_mix", "fact_generation_by_fuel", "time"),
        ("interties", "fact_intertie_flow", "time"),
    ]

    with get_db_context() as db:
        for name, table, time_col in data_checks:
            try:
                result = db.execute(text(f"""
                    SELECT {time_col}, EXTRACT(EPOCH FROM (NOW() - {time_col})) as age_seconds
                    FROM {table}
                    ORDER BY {time_col} DESC
                    LIMIT 1
                """))
                row = result.fetchone()

                if row:
                    last_update = row[0]
                    age_seconds = float(row[1])

                    if age_seconds > CRITICAL_STALE_THRESHOLD:
                        status = "critical"
                        freshness_report["status"] = "critical"
                        freshness_report["alerts"].append(
                            f"CRITICAL: {name} data is {age_seconds/60:.0f} minutes stale!"
                        )
                        logger.error(f"CRITICAL: {name} data is stale! Last update: {last_update}")
                    elif age_seconds > STALE_DATA_THRESHOLD:
                        status = "stale"
                        if freshness_report["status"] != "critical":
                            freshness_report["status"] = "degraded"
                        freshness_report["alerts"].append(
                            f"WARNING: {name} data is {age_seconds/60:.0f} minutes old"
                        )
                        logger.warning(f"WARNING: {name} data is stale. Last update: {last_update}")
                    else:
                        status = "fresh"

                    freshness_report["data_types"][name] = {
                        "last_update": last_update.isoformat() if last_update else None,
                        "age_seconds": age_seconds,
                        "status": status
                    }
                else:
                    freshness_report["data_types"][name] = {
                        "last_update": None,
                        "age_seconds": None,
                        "status": "no_data"
                    }
                    freshness_report["alerts"].append(f"WARNING: No {name} data in database")
                    if freshness_report["status"] == "healthy":
                        freshness_report["status"] = "degraded"
            except Exception as e:
                logger.error(f"Error checking {name} freshness: {e}")
                freshness_report["data_types"][name] = {
                    "error": str(e),
                    "status": "error"
                }

    return freshness_report


class IESOScraper:
    """Handles data ingestion from IESO using gridstatus library."""

    def __init__(self):
        if gridstatus is None:
            raise ImportError("gridstatus library not installed")
        self.ieso = gridstatus.IESO()

    def fetch_and_store_load(self, date: str = "today") -> int:
        """
        Fetch Ontario grid load data and store in database.

        Args:
            date: Date to fetch ("today", "latest", or YYYY-MM-DD format)

        Returns:
            Number of records inserted
        """
        try:
            # Use get_real_time_totals after IESO Market Renewal (2025-05-01)
            df = self.ieso.get_real_time_totals(date=date)
            if df.empty:
                logger.warning(f"No load data returned for date: {date}")
                return 0

            # Standardize column names (get_real_time_totals returns these columns:
            # Interval Start, Interval End, Ontario Load, etc.)
            rename_map = {
                "Interval Start": "time",
                "Ontario Load": "ontario_demand_mw",
            }
            df = df.rename(columns=rename_map)

            records_inserted = self._insert_load_data(df)
            logger.info(f"Inserted {records_inserted} load records")
            return records_inserted

        except Exception as e:
            logger.error(f"Error fetching load data: {e}")
            raise

    def fetch_and_store_fuel_mix(self, date: str = "today") -> int:
        """
        Fetch generation by fuel type and store in database.

        Returns:
            Number of records inserted
        """
        try:
            df = self.ieso.get_fuel_mix(date=date)
            if df.empty:
                logger.warning(f"No fuel mix data returned for date: {date}")
                return 0

            # Rename columns to standard format
            # get_fuel_mix returns: Interval Start, Interval End, Biofuel, Gas, Hydro, Nuclear, Solar, Wind, Other
            if "Interval Start" in df.columns:
                df = df.rename(columns={"Interval Start": "Time"})

            records_inserted = self._insert_fuel_mix_data(df)
            logger.info(f"Inserted {records_inserted} fuel mix records")
            return records_inserted

        except Exception as e:
            logger.error(f"Error fetching fuel mix data: {e}")
            raise

    def fetch_and_store_lmp(self, date: str = "today") -> int:
        """
        Fetch Ontario Zonal Price (OZP) - the replacement for HOEP after Market Renewal.

        After IESO Market Renewal (2025-05-01), HOEP was replaced with LMP.
        The Ontario Zonal Price (ONZP) is the system-wide reference price.

        Returns:
            Number of records inserted
        """
        try:
            # Use the new Ontario Zonal Price method (replaces HOEP)
            df = self.ieso.get_lmp_real_time_5_min_ontario_zonal(date=date)
            if df.empty:
                logger.warning(f"No price data returned for date: {date}")
                return 0

            records_inserted = self._insert_price_data(df)
            logger.info(f"Inserted {records_inserted} price records")
            return records_inserted

        except Exception as e:
            logger.error(f"Error fetching prices: {e}")
            raise

    def fetch_and_store_intertie_flow(self, date: str = "today") -> int:
        """
        Fetch intertie (import/export) flow data.

        Returns:
            Number of records inserted
        """
        try:
            df = self.ieso.get_intertie_flow_5_min(date=date)
            if df.empty:
                logger.warning(f"No intertie flow data returned for date: {date}")
                return 0

            records_inserted = self._insert_intertie_data(df)
            logger.info(f"Inserted {records_inserted} intertie flow records")
            return records_inserted

        except Exception as e:
            logger.error(f"Error fetching intertie flow: {e}")
            raise

    def _insert_load_data(self, df: pd.DataFrame) -> int:
        """Insert load data into fact_grid_load table."""
        count = 0
        for _, row in df.iterrows():
            try:
                # Get timestamp from Time or time column
                time_val = row.get("time", row.get("Time"))
                if time_val is None:
                    continue

                # Get demand value
                demand_val = row.get("ontario_demand_mw", row.get("Ontario Load", row.get("Load", 0)))
                if pd.isna(demand_val):
                    demand_val = 0.0

                # Use separate transaction for each insert to avoid cascading failures
                with get_db_context() as db:
                    db.execute(
                        text("""
                            INSERT INTO fact_grid_load (time, ontario_demand_mw, total_output_mw)
                            VALUES (:time, :demand, :output)
                            ON CONFLICT (time) DO UPDATE SET
                                ontario_demand_mw = EXCLUDED.ontario_demand_mw,
                                total_output_mw = EXCLUDED.total_output_mw
                        """),
                        {
                            "time": time_val,
                            "demand": float(demand_val),
                            "output": float(demand_val)  # Same as demand initially
                        }
                    )
                    db.commit()
                    count += 1
            except Exception as e:
                logger.warning(f"Error inserting load row: {e}")
        return count

    def _insert_fuel_mix_data(self, df: pd.DataFrame) -> int:
        """Insert fuel mix data into fact_generation_by_fuel table."""
        fuel_mapping = {
            "Nuclear": 1,
            "Hydro": 2,
            "Wind": 3,
            "Solar": 4,
            "Gas": 5,
            "Biofuel": 6
        }

        count = 0
        for _, row in df.iterrows():
            # Get timestamp from Time or time column, not from index
            time_val = row.get("Time", row.get("time"))
            if time_val is None:
                logger.warning(f"No timestamp found in fuel mix row")
                continue

            for fuel_name, fuel_id in fuel_mapping.items():
                if fuel_name in row:
                    try:
                        output_val = row[fuel_name]
                        if pd.isna(output_val):
                            output_val = 0.0

                        # Use separate transaction for each insert
                        with get_db_context() as db:
                            db.execute(
                                text("""
                                    INSERT INTO fact_generation_by_fuel (time, fuel_id, output_mw)
                                    VALUES (:time, :fuel_id, :output)
                                    ON CONFLICT (time, fuel_id) DO UPDATE SET
                                        output_mw = EXCLUDED.output_mw
                                """),
                                {
                                    "time": time_val,
                                    "fuel_id": fuel_id,
                                    "output": float(output_val)
                                }
                            )
                            db.commit()
                            count += 1
                    except Exception as e:
                        logger.warning(f"Error inserting fuel mix row: {e}")
        return count

    def _insert_price_data(self, df: pd.DataFrame) -> int:
        """Insert price data into fact_market_price table.

        Handles new MRP format with columns:
        - Interval Start (timestamp)
        - LMP (Ontario Zonal Price in $/MWh)
        - Energy, Congestion, Loss components
        """
        count = 0
        for _, row in df.iterrows():
            try:
                # Get timestamp from Interval Start
                time_val = row.get("Interval Start")
                if time_val is None:
                    continue

                # Get LMP (the main price) and shadow price (congestion component)
                lmp_val = row.get("LMP", 0)
                congestion_val = row.get("Congestion", 0)

                if pd.isna(lmp_val):
                    lmp_val = 0.0
                if pd.isna(congestion_val):
                    congestion_val = 0.0

                with get_db_context() as db:
                    db.execute(
                        text("""
                            INSERT INTO fact_market_price (time, hoep, shadow_price)
                            VALUES (:time, :hoep, :shadow)
                            ON CONFLICT (time, zone_name) DO UPDATE SET
                                hoep = EXCLUDED.hoep,
                                shadow_price = EXCLUDED.shadow_price
                        """),
                        {
                            "time": time_val,
                            "hoep": float(lmp_val),
                            "shadow": float(congestion_val)
                        }
                    )
                    db.commit()
                    count += 1
            except Exception as e:
                logger.warning(f"Error inserting price row: {e}")
        return count

    def _insert_intertie_data(self, df: pd.DataFrame) -> int:
        """Insert intertie flow data into fact_intertie_flow table.

        Maps intertie flows to our dimension table:
        - Michigan (intertie_id=1)
        - New York (intertie_id=2)
        - Quebec (intertie_id=3) - sum of all PQ* flows
        - Manitoba (intertie_id=4)
        """
        # Map column names to our intertie IDs
        intertie_mapping = {
            "Michigan Flow": 1,
            "New York Flow": 2,
            "Manitoba Flow": 4,  # Note: 4 in our DB
        }

        # Quebec columns to sum
        quebec_columns = [col for col in df.columns if col.startswith("PQ")]

        count = 0
        for _, row in df.iterrows():
            try:
                time_val = row.get("Interval Start")
                if time_val is None:
                    continue

                # Insert individual intertie flows
                for col_name, intertie_id in intertie_mapping.items():
                    if col_name in row:
                        flow_val = row[col_name]
                        if pd.isna(flow_val):
                            flow_val = 0.0

                        with get_db_context() as db:
                            db.execute(
                                text("""
                                    INSERT INTO fact_intertie_flow (time, intertie_id, scheduled_flow_mw, actual_flow_mw)
                                    VALUES (:time, :intertie_id, :flow, :flow)
                                    ON CONFLICT DO NOTHING
                                """),
                                {
                                    "time": time_val,
                                    "intertie_id": intertie_id,
                                    "flow": float(flow_val)
                                }
                            )
                            db.commit()
                            count += 1

                # Sum Quebec flows and insert as intertie_id=3
                quebec_total = sum(
                    row[col] for col in quebec_columns
                    if col in row and not pd.isna(row[col])
                )
                with get_db_context() as db:
                    db.execute(
                        text("""
                            INSERT INTO fact_intertie_flow (time, intertie_id, scheduled_flow_mw, actual_flow_mw)
                            VALUES (:time, :intertie_id, :flow, :flow)
                            ON CONFLICT DO NOTHING
                        """),
                        {
                            "time": time_val,
                            "intertie_id": 3,  # Quebec
                            "flow": float(quebec_total)
                        }
                    )
                    db.commit()
                    count += 1

            except Exception as e:
                logger.warning(f"Error inserting intertie row: {e}")
        return count


def run_full_ingestion(date: str = "today") -> dict:
    """
    Run a full data ingestion cycle.

    Args:
        date: Date to fetch data for

    Returns:
        Dictionary with counts of records inserted
    """
    scraper = IESOScraper()
    results = {
        "load_records": 0,
        "fuel_mix_records": 0,
        "price_records": 0,
        "intertie_records": 0,
        "timestamp": datetime.utcnow().isoformat()
    }

    try:
        results["load_records"] = scraper.fetch_and_store_load(date)
    except Exception as e:
        logger.error(f"Load ingestion failed: {e}")
        results["load_error"] = str(e)

    try:
        results["fuel_mix_records"] = scraper.fetch_and_store_fuel_mix(date)
    except Exception as e:
        logger.error(f"Fuel mix ingestion failed: {e}")
        results["fuel_mix_error"] = str(e)

    try:
        results["price_records"] = scraper.fetch_and_store_lmp(date)
    except Exception as e:
        logger.error(f"Price ingestion failed: {e}")
        results["price_error"] = str(e)

    try:
        results["intertie_records"] = scraper.fetch_and_store_intertie_flow(date)
    except Exception as e:
        logger.error(f"Intertie ingestion failed: {e}")
        results["intertie_error"] = str(e)

    return results


# Convenience function for quick testing
if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    results = run_full_ingestion("today")
    print(f"Ingestion results: {results}")
