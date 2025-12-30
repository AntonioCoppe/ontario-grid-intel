# Ontario Grid Intelligence

Real-time monitoring and analytics for the Ontario electricity grid. An ETL-first architecture that ingests data from IESO, stores it in TimescaleDB, and presents engineering-grade visualizations.

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   IESO Reports  │────▶│  Python/FastAPI  │────▶│   TimescaleDB   │
│  (Data Source)  │     │ (ETL + Analytics)│     │  (Time-Series)  │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                               │                         │
                               ▼                         │
                        ┌──────────────────┐            │
                        │   Celery Worker  │            │
                        │ (Scheduled Jobs) │            │
                        └──────────────────┘            │
                                                        │
                        ┌──────────────────┐            │
                        │   Next.js/React  │◀───────────┘
                        │   (Dashboard)    │
                        └──────────────────┘
```

## Features

### Data Ingestion
- **gridstatus** library for clean IESO data parsing
- 5-minute interval data for prices, load, and generation
- Celery Beat for scheduled data collection

### Analytics
- **Shadow Price Calculator**: Identifies transmission congestion
- **GA Predator**: Predicts Global Adjustment coincident peaks

### Visualizations
- **Dashboard Summary**: Real-time grid status cards
- **Fuel Mix Chart**: Pie chart of generation by source
- **Dispatch Stack**: Stacked area with price overlay
- **Intertie Map**: Import/export flows with congestion levels
- **Peak Alerts**: GA peak probability warnings

## Quick Start

### Prerequisites
- Docker & Docker Compose
- (Optional) Mapbox token for enhanced maps

### 1. Start the Stack

```bash
docker compose up -d --build
```

### 2. Access Services

| Service   | URL                          | Description          |
|-----------|------------------------------|----------------------|
| Frontend  | http://localhost:3000        | Dashboard UI         |
| API       | http://localhost:8000        | FastAPI backend      |
| API Docs  | http://localhost:8000/docs   | Swagger documentation|
| pgAdmin   | http://localhost:5050        | Database GUI         |

### 3. Trigger Initial Data Load

```bash
curl -X POST http://localhost:8000/api/v1/grid/trigger-ingestion
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Database
POSTGRES_USER=ontario_admin
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=ontario_grid_data

# pgAdmin
PGADMIN_EMAIL=admin@example.com
PGADMIN_PASSWORD=admin

# Mapbox (optional, for enhanced maps)
MAPBOX_ACCESS_TOKEN=your_token_here
```

## API Endpoints

### Grid Data
- `GET /api/v1/grid/dashboard` - Complete dashboard summary
- `GET /api/v1/grid/load?hours=24` - Load history
- `GET /api/v1/grid/prices?hours=24` - Price history (HOEP)
- `GET /api/v1/grid/fuel-mix` - Current generation mix
- `GET /api/v1/grid/interties` - Intertie flows
- `GET /api/v1/grid/dispatch-stack?hours=24` - Stacked generation data

### Analytics
- `GET /api/v1/analytics/peak-prediction` - GA peak probability
- `GET /api/v1/analytics/shadow-price-heatmap` - Congestion data
- `GET /api/v1/analytics/congestion-zones` - Zone analysis

## Database Schema

### Fact Tables (Hypertables)
- `fact_market_price` - HOEP and shadow prices
- `fact_grid_load` - Demand data
- `fact_generation_by_fuel` - Generation by fuel type
- `fact_intertie_flow` - Import/export flows
- `fact_demand_peaks` - Peak prediction records

### Dimension Tables
- `dim_fuel_types` - Fuel type metadata
- `dim_generators` - Generator information
- `dim_interties` - Intertie definitions

## Development

### Backend (Python)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```

### Run Celery Worker
```bash
celery -A app.worker worker --loglevel=info --beat
```

## Data Sources

- **IESO Reports**: http://reports.ieso.ca/public/
- **OpenMeteo**: Temperature data for peak prediction

## Key Technologies

- **Backend**: Python, FastAPI, SQLAlchemy, Celery, gridstatus
- **Database**: TimescaleDB (PostgreSQL extension)
- **Frontend**: Next.js 14, React, TanStack Query, Recharts
- **Infrastructure**: Docker, Redis

## License

MIT
