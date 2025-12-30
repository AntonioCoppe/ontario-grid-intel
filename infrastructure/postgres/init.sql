-- Ontario Grid Intelligence - TimescaleDB Schema
-- This script runs on database initialization

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;

-- ============================================
-- DIMENSION TABLES (Relational/Static Data)
-- ============================================

-- Fuel types used in Ontario grid
CREATE TABLE dim_fuel_types (
    fuel_id SERIAL PRIMARY KEY,
    fuel_name VARCHAR(50) NOT NULL UNIQUE,
    fuel_category VARCHAR(50), -- renewable, fossil, nuclear
    color_hex VARCHAR(7), -- for visualization
    display_order INT
);

-- Insert known fuel types
INSERT INTO dim_fuel_types (fuel_name, fuel_category, color_hex, display_order) VALUES
    ('Nuclear', 'nuclear', '#8B5CF6', 1),
    ('Hydro', 'renewable', '#06B6D4', 2),
    ('Wind', 'renewable', '#22C55E', 3),
    ('Solar', 'renewable', '#FBBF24', 4),
    ('Gas', 'fossil', '#EF4444', 5),
    ('Biofuel', 'renewable', '#84CC16', 6);

-- Generators in Ontario
CREATE TABLE dim_generators (
    generator_id SERIAL PRIMARY KEY,
    generator_name VARCHAR(100) NOT NULL,
    fuel_id INT REFERENCES dim_fuel_types(fuel_id),
    max_capacity_mw DECIMAL(10, 2),
    latitude DECIMAL(10, 6),
    longitude DECIMAL(10, 6),
    zone_name VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Intertie zones (connections to other grids)
CREATE TABLE dim_interties (
    intertie_id SERIAL PRIMARY KEY,
    intertie_name VARCHAR(50) NOT NULL UNIQUE,
    connected_region VARCHAR(50) NOT NULL, -- Michigan, New York, Quebec, Manitoba
    max_import_mw DECIMAL(10, 2),
    max_export_mw DECIMAL(10, 2),
    latitude_start DECIMAL(10, 6),
    longitude_start DECIMAL(10, 6),
    latitude_end DECIMAL(10, 6),
    longitude_end DECIMAL(10, 6)
);

-- Insert known interties
INSERT INTO dim_interties (intertie_name, connected_region, max_import_mw, max_export_mw, latitude_start, longitude_start, latitude_end, longitude_end) VALUES
    ('Michigan', 'Michigan', 1900, 1900, 42.3149, -83.0364, 42.3314, -83.0458),
    ('New York', 'New York', 2025, 1650, 44.1312, -76.3067, 44.2253, -76.4997),
    ('Quebec', 'Quebec', 1295, 1310, 45.5017, -73.5673, 45.5088, -73.5878),
    ('Manitoba', 'Manitoba', 315, 315, 49.8951, -97.1384, 49.9000, -97.1500);

-- ============================================
-- FACT TABLES (Time-Series Data - Hypertables)
-- ============================================

-- Market prices (HOEP - Hourly Ontario Energy Price)
CREATE TABLE fact_market_price (
    time TIMESTAMPTZ NOT NULL,
    hoep DECIMAL(10, 4), -- $/MWh
    predispatch_price DECIMAL(10, 4),
    shadow_price DECIMAL(10, 4),
    zone_name VARCHAR(50) DEFAULT 'Ontario',
    UNIQUE (time, zone_name)
);

-- Convert to hypertable (TimescaleDB magic)
SELECT create_hypertable('fact_market_price', 'time', if_not_exists => TRUE);

-- Grid load/demand
CREATE TABLE fact_grid_load (
    time TIMESTAMPTZ NOT NULL UNIQUE,
    ontario_demand_mw DECIMAL(12, 2),
    total_output_mw DECIMAL(12, 2),
    surplus_baseload_mw DECIMAL(12, 2)
);

SELECT create_hypertable('fact_grid_load', 'time', if_not_exists => TRUE);

-- Generation by fuel type
CREATE TABLE fact_generation_by_fuel (
    time TIMESTAMPTZ NOT NULL,
    fuel_id INT REFERENCES dim_fuel_types(fuel_id),
    output_mw DECIMAL(12, 2),
    capacity_mw DECIMAL(12, 2),
    capacity_factor DECIMAL(5, 4), -- output/capacity
    UNIQUE (time, fuel_id)
);

SELECT create_hypertable('fact_generation_by_fuel', 'time', if_not_exists => TRUE);

-- Intertie flows (imports/exports)
CREATE TABLE fact_intertie_flow (
    time TIMESTAMPTZ NOT NULL,
    intertie_id INT REFERENCES dim_interties(intertie_id),
    scheduled_flow_mw DECIMAL(10, 2), -- positive = export, negative = import
    actual_flow_mw DECIMAL(10, 2),
    congestion_percent DECIMAL(5, 2), -- abs(flow) / max_capacity * 100
    UNIQUE (time, intertie_id)
);

SELECT create_hypertable('fact_intertie_flow', 'time', if_not_exists => TRUE);

-- Global Adjustment tracking for peak prediction
CREATE TABLE fact_demand_peaks (
    time TIMESTAMPTZ NOT NULL,
    demand_mw DECIMAL(12, 2),
    is_coincident_peak BOOLEAN DEFAULT FALSE,
    temperature_c DECIMAL(5, 2),
    peak_probability DECIMAL(5, 4),
    alert_level VARCHAR(20) -- 'low', 'medium', 'high', 'critical'
);

SELECT create_hypertable('fact_demand_peaks', 'time', if_not_exists => TRUE);

-- Historical peak tracking (for GA prediction)
CREATE TABLE historical_peaks (
    peak_id SERIAL PRIMARY KEY,
    peak_date DATE NOT NULL,
    peak_hour INT,
    peak_demand_mw DECIMAL(12, 2),
    temperature_c DECIMAL(5, 2),
    year INT,
    month INT,
    is_top_5 BOOLEAN DEFAULT FALSE
);

-- ============================================
-- INDEXES for Query Performance
-- ============================================

CREATE INDEX idx_market_price_time ON fact_market_price (time DESC);
CREATE INDEX idx_grid_load_time ON fact_grid_load (time DESC);
CREATE INDEX idx_generation_fuel_time ON fact_generation_by_fuel (time DESC, fuel_id);
CREATE INDEX idx_intertie_flow_time ON fact_intertie_flow (time DESC, intertie_id);
CREATE INDEX idx_demand_peaks_time ON fact_demand_peaks (time DESC);

-- ============================================
-- CONTINUOUS AGGREGATES (Materialized Views)
-- ============================================

-- Hourly price aggregates
CREATE MATERIALIZED VIEW hourly_prices
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    AVG(hoep) AS avg_hoep,
    MAX(hoep) AS max_hoep,
    MIN(hoep) AS min_hoep,
    STDDEV(hoep) AS stddev_hoep
FROM fact_market_price
GROUP BY bucket
WITH NO DATA;

-- Hourly generation mix
CREATE MATERIALIZED VIEW hourly_generation_mix
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    fuel_id,
    AVG(output_mw) AS avg_output_mw,
    MAX(output_mw) AS max_output_mw,
    AVG(capacity_factor) AS avg_capacity_factor
FROM fact_generation_by_fuel
GROUP BY bucket, fuel_id
WITH NO DATA;

-- Daily load summary
CREATE MATERIALIZED VIEW daily_load_summary
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 day', time) AS bucket,
    MAX(ontario_demand_mw) AS peak_demand_mw,
    MIN(ontario_demand_mw) AS min_demand_mw,
    AVG(ontario_demand_mw) AS avg_demand_mw
FROM fact_grid_load
GROUP BY bucket
WITH NO DATA;

-- ============================================
-- REFRESH POLICIES for Continuous Aggregates
-- ============================================

SELECT add_continuous_aggregate_policy('hourly_prices',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE);

SELECT add_continuous_aggregate_policy('hourly_generation_mix',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE);

SELECT add_continuous_aggregate_policy('daily_load_summary',
    start_offset => INTERVAL '3 days',
    end_offset => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day',
    if_not_exists => TRUE);

-- ============================================
-- DATA RETENTION POLICIES
-- ============================================

-- Keep raw 5-minute data for 90 days, then drop
SELECT add_retention_policy('fact_market_price', INTERVAL '90 days', if_not_exists => TRUE);
SELECT add_retention_policy('fact_grid_load', INTERVAL '90 days', if_not_exists => TRUE);
SELECT add_retention_policy('fact_generation_by_fuel', INTERVAL '90 days', if_not_exists => TRUE);
SELECT add_retention_policy('fact_intertie_flow', INTERVAL '90 days', if_not_exists => TRUE);

-- Keep peak data longer (3 years for GA analysis)
SELECT add_retention_policy('fact_demand_peaks', INTERVAL '1095 days', if_not_exists => TRUE);
