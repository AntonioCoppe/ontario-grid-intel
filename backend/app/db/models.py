"""SQLAlchemy ORM models for the Ontario Grid database."""

from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime,
    ForeignKey, DECIMAL, TIMESTAMP
)
from sqlalchemy.orm import relationship
from app.db.session import Base


class FuelType(Base):
    """Fuel types used in Ontario grid generation."""
    __tablename__ = "dim_fuel_types"

    fuel_id = Column(Integer, primary_key=True)
    fuel_name = Column(String(50), unique=True, nullable=False)
    fuel_category = Column(String(50))
    color_hex = Column(String(7))
    display_order = Column(Integer)

    generations = relationship("GenerationByFuel", back_populates="fuel_type")


class Generator(Base):
    """Power generators in Ontario."""
    __tablename__ = "dim_generators"

    generator_id = Column(Integer, primary_key=True)
    generator_name = Column(String(100), nullable=False)
    fuel_id = Column(Integer, ForeignKey("dim_fuel_types.fuel_id"))
    max_capacity_mw = Column(DECIMAL(10, 2))
    latitude = Column(DECIMAL(10, 6))
    longitude = Column(DECIMAL(10, 6))
    zone_name = Column(String(50))
    created_at = Column(TIMESTAMP, default=datetime.utcnow)

    fuel_type = relationship("FuelType")


class Intertie(Base):
    """Intertie connections to neighboring grids."""
    __tablename__ = "dim_interties"

    intertie_id = Column(Integer, primary_key=True)
    intertie_name = Column(String(50), unique=True, nullable=False)
    connected_region = Column(String(50), nullable=False)
    max_import_mw = Column(DECIMAL(10, 2))
    max_export_mw = Column(DECIMAL(10, 2))
    latitude_start = Column(DECIMAL(10, 6))
    longitude_start = Column(DECIMAL(10, 6))
    latitude_end = Column(DECIMAL(10, 6))
    longitude_end = Column(DECIMAL(10, 6))

    flows = relationship("IntertieFlow", back_populates="intertie")


class MarketPrice(Base):
    """Hourly Ontario Energy Price (HOEP) data."""
    __tablename__ = "fact_market_price"

    time = Column(TIMESTAMP, primary_key=True)
    hoep = Column(DECIMAL(10, 4))
    predispatch_price = Column(DECIMAL(10, 4))
    shadow_price = Column(DECIMAL(10, 4))
    zone_name = Column(String(50), default="Ontario")


class GridLoad(Base):
    """Ontario grid load/demand data."""
    __tablename__ = "fact_grid_load"

    time = Column(TIMESTAMP, primary_key=True)
    ontario_demand_mw = Column(DECIMAL(12, 2))
    total_output_mw = Column(DECIMAL(12, 2))
    surplus_baseload_mw = Column(DECIMAL(12, 2))


class GenerationByFuel(Base):
    """Generation output by fuel type."""
    __tablename__ = "fact_generation_by_fuel"

    time = Column(TIMESTAMP, primary_key=True)
    fuel_id = Column(Integer, ForeignKey("dim_fuel_types.fuel_id"), primary_key=True)
    output_mw = Column(DECIMAL(12, 2))
    capacity_mw = Column(DECIMAL(12, 2))
    capacity_factor = Column(DECIMAL(5, 4))

    fuel_type = relationship("FuelType", back_populates="generations")


class IntertieFlow(Base):
    """Intertie import/export flow data."""
    __tablename__ = "fact_intertie_flow"

    time = Column(TIMESTAMP, primary_key=True)
    intertie_id = Column(Integer, ForeignKey("dim_interties.intertie_id"), primary_key=True)
    scheduled_flow_mw = Column(DECIMAL(10, 2))
    actual_flow_mw = Column(DECIMAL(10, 2))
    congestion_percent = Column(DECIMAL(5, 2))

    intertie = relationship("Intertie", back_populates="flows")


class DemandPeak(Base):
    """Demand peak tracking for Global Adjustment prediction."""
    __tablename__ = "fact_demand_peaks"

    time = Column(TIMESTAMP, primary_key=True)
    demand_mw = Column(DECIMAL(12, 2))
    is_coincident_peak = Column(Boolean, default=False)
    temperature_c = Column(DECIMAL(5, 2))
    peak_probability = Column(DECIMAL(5, 4))
    alert_level = Column(String(20))


class HistoricalPeak(Base):
    """Historical peak records for GA analysis."""
    __tablename__ = "historical_peaks"

    peak_id = Column(Integer, primary_key=True)
    peak_date = Column(DateTime, nullable=False)
    peak_hour = Column(Integer)
    peak_demand_mw = Column(DECIMAL(12, 2))
    temperature_c = Column(DECIMAL(5, 2))
    year = Column(Integer)
    month = Column(Integer)
    is_top_5 = Column(Boolean, default=False)
