# Ontario Grid Intelligence

Real-time monitoring and analytics for the Ontario electricity grid. An ETL-first architecture that ingests data from IESO, stores it in TimescaleDB, and presents engineering-grade visualizations following ISA-101 High-Performance HMI standards.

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
                        │   Next.js 15     │◀───────────┘
                        │  (HP-HMI UI)     │
                        └──────────────────┘
```

## Features

### Data Ingestion
- **gridstatus** library for clean IESO data parsing
- 5-minute interval data for prices, load, and generation
- Celery Beat for scheduled data collection

### Analytics
- **Shadow Price Calculator**: Identifies transmission congestion by zone
- **GA Predator**: Predicts Global Adjustment coincident peaks

### HP-HMI Dashboard
- **Dark Cockpit Design**: ISA-101 compliant interface where color signals anomalies
- **KPI Cards**: Sparklines with 24-hour context bars
- **Fuel Mix Treemap**: Hierarchical visualization of generation sources
- **GA Predator Gauge**: Peak probability with pulsing alerts
- **Zonal Pricing Map**: Schematic heatmap of Ontario's 9 electricity zones
- **Intertie Flows**: Animated import/export diagram with congestion indicators

---

## Quick Start (Docker)

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- 4GB+ available RAM
- Ports 3000, 8000, 5432, 5050, 6379 available

### Step 1: Clone the Repository

```bash
git clone https://github.com/AntonioCoppe/ontario-grid-intel.git
cd ontario-grid-intel
```

### Step 2: Configure Environment

Copy the example environment file and customize it:

```bash
cp .env.example .env
```

Edit `.env` with your preferred credentials (the defaults work for local development).

### Step 3: Start All Services

```bash
docker compose up -d --build
```

This starts 6 containers:
| Container | Description |
|-----------|-------------|
| `ontario_grid_db` | TimescaleDB database |
| `ontario_grid_backend` | FastAPI server |
| `ontario_grid_celery` | Celery worker for data ingestion |
| `ontario_grid_redis` | Redis message broker |
| `ontario_grid_frontend` | Next.js dashboard |
| `ontario_grid_pgadmin` | Database GUI |

### Step 4: Verify Services Are Running

```bash
docker ps
```

Expected output:
```
CONTAINER ID   IMAGE                          STATUS          PORTS
...            ontario-grid-intel-frontend    Up X minutes    0.0.0.0:3000->3000/tcp
...            ontario-grid-intel-backend     Up X minutes    0.0.0.0:8000->8000/tcp
...            timescale/timescaledb          Up X minutes    0.0.0.0:5432->5432/tcp
...            redis:7.4-alpine               Up X minutes    0.0.0.0:6379->6379/tcp
...            dpage/pgadmin4                 Up X minutes    0.0.0.0:5050->80/tcp
```

### Step 5: Trigger Initial Data Load

```bash
curl -X POST http://localhost:8000/api/v1/grid/trigger-ingestion
```

This fetches the latest IESO data and populates the database. The Celery worker will continue to fetch new data every 5 minutes automatically.

### Step 6: Access the Application

| Service | URL | Description |
|---------|-----|-------------|
| **Dashboard** | http://localhost:3000 | Main HP-HMI interface |
| **API** | http://localhost:8000 | FastAPI backend |
| **API Docs** | http://localhost:8000/docs | Interactive Swagger UI |
| **pgAdmin** | http://localhost:5050 | Database management GUI |

---

## Docker Commands Reference

### Start Services
```bash
# Start all services (build if needed)
docker compose up -d --build

# Start only specific services
docker compose up -d frontend backend db

# Start with logs visible
docker compose up --build
```

### Stop Services
```bash
# Stop all services (keep data)
docker compose down

# Stop and remove all data (fresh start)
docker compose down -v
```

### View Logs
```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f frontend
docker compose logs -f backend
docker compose logs -f celery_worker
```

### Rebuild After Code Changes
```bash
# Rebuild and restart a single service
docker compose up -d --build frontend

# Rebuild everything
docker compose up -d --build
```

### Access Container Shell
```bash
# Backend container
docker exec -it ontario_grid_backend bash

# Frontend container
docker exec -it ontario_grid_frontend sh

# Database
docker exec -it ontario_grid_db psql -U ontario_admin -d ontario_grid_data
```

---

## Local Development (Without Docker)

### Backend Setup

**Prerequisites**: Python 3.12+, PostgreSQL with TimescaleDB

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set environment variables
export DATABASE_URL="postgresql://ontario_admin:grid_secret_123@localhost:5432/ontario_grid_data"
export CELERY_BROKER_URL="redis://localhost:6379/0"

# Run the API server
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup

**Prerequisites**: Node.js 22+

```bash
cd frontend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env.local

# Run development server
npm run dev
```

### Celery Worker (for data ingestion)

```bash
cd backend
celery -A app.worker worker --loglevel=info --beat
```

---

## API Endpoints

### Grid Data
| Endpoint | Description |
|----------|-------------|
| `GET /api/v1/grid/dashboard` | Complete dashboard summary |
| `GET /api/v1/grid/load?hours=24` | Load history |
| `GET /api/v1/grid/prices?hours=24` | Price history (HOEP) |
| `GET /api/v1/grid/fuel-mix` | Current generation mix |
| `GET /api/v1/grid/interties` | Intertie flows |
| `GET /api/v1/grid/dispatch-stack?hours=24` | Stacked generation data |
| `POST /api/v1/grid/trigger-ingestion` | Manually trigger data fetch |

### Analytics
| Endpoint | Description |
|----------|-------------|
| `GET /api/v1/analytics/peak-prediction` | GA peak probability |
| `GET /api/v1/analytics/shadow-price-heatmap` | Zonal congestion data |
| `GET /api/v1/analytics/congestion-zones` | Zone analysis |

---

## Project Structure

```
ontario-grid-intel/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI application
│   │   ├── worker.py         # Celery worker
│   │   ├── routers/          # API route handlers
│   │   ├── services/         # Business logic
│   │   ├── models/           # SQLAlchemy models
│   │   └── schemas/          # Pydantic schemas
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (dashboard)/  # Route group with sidebar layout
│   │   │   │   ├── page.tsx          # L1 Cockpit Dashboard
│   │   │   │   ├── markets/page.tsx  # L2 Markets view
│   │   │   │   ├── supply/page.tsx   # L2 Supply view
│   │   │   │   ├── transmission/     # L2 Transmission view
│   │   │   │   └── ga-hunter/        # L2 GA Hunter view
│   │   │   ├── layout.tsx
│   │   │   └── globals.css
│   │   ├── components/
│   │   │   ├── hmi/          # HP-HMI components
│   │   │   │   ├── KPICard.tsx
│   │   │   │   ├── FuelMixTreemap.tsx
│   │   │   │   ├── GAPredatorGauge.tsx
│   │   │   │   ├── LMPHeatmap.tsx
│   │   │   │   ├── IntertieFlows.tsx
│   │   │   │   └── DispatchStackChart.tsx
│   │   │   └── layout/       # Layout components
│   │   │       ├── Sidebar.tsx
│   │   │       └── GlobalAlertBanner.tsx
│   │   ├── hooks/            # React Query hooks
│   │   ├── lib/              # Utilities
│   │   └── types/            # TypeScript types
│   ├── package.json
│   ├── tailwind.config.ts
│   └── Dockerfile
├── infrastructure/
│   └── postgres/
│       └── init.sql          # Database schema
├── docker-compose.yml
├── .env
└── README.md
```

---

## Database Schema

### Fact Tables (TimescaleDB Hypertables)
- `fact_market_price` - HOEP and shadow prices
- `fact_grid_load` - Demand data
- `fact_generation_by_fuel` - Generation by fuel type
- `fact_intertie_flow` - Import/export flows
- `fact_demand_peaks` - Peak prediction records

### Dimension Tables
- `dim_fuel_types` - Fuel type metadata
- `dim_generators` - Generator information
- `dim_interties` - Intertie definitions

---

## Troubleshooting

### Frontend not loading data
1. Check backend is running: `curl http://localhost:8000/health`
2. Check logs: `docker compose logs -f backend`
3. Verify data was ingested: `curl http://localhost:8000/api/v1/grid/dashboard`

### Database connection errors
1. Wait 30 seconds after starting for DB to initialize
2. Check DB logs: `docker compose logs -f db`
3. Verify connection: `docker exec -it ontario_grid_db psql -U ontario_admin -d ontario_grid_data -c "SELECT 1"`

### Celery not ingesting data
1. Check worker logs: `docker compose logs -f celery_worker`
2. Check Redis is running: `docker compose logs -f redis`
3. Manually trigger: `curl -X POST http://localhost:8000/api/v1/grid/trigger-ingestion`

### Port already in use
```bash
# Find process using port 3000
lsof -i :3000

# Kill process (replace PID)
kill -9 <PID>

# Or change port in docker-compose.yml
```

### Fresh start (reset everything)
```bash
docker compose down -v
docker compose up -d --build
curl -X POST http://localhost:8000/api/v1/grid/trigger-ingestion
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15, React 19, TanStack Query, Recharts, Tailwind CSS |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy, Celery |
| **Database** | TimescaleDB (PostgreSQL extension) |
| **Data** | gridstatus (IESO), OpenMeteo (weather) |
| **Infrastructure** | Docker, Redis |

---

## Data Sources

- **IESO Reports**: http://reports.ieso.ca/public/
- **OpenMeteo**: Temperature data for peak prediction

---

## License

MIT
