"""
Ontario Grid Intelligence - FastAPI Application

A high-performance backend for real-time Ontario electricity grid monitoring,
analytics, and Global Adjustment peak prediction.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging

from app.core.config import settings
from app.api import router

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events."""
    # Startup
    logger.info(f"Starting {settings.app_name}")
    logger.info(f"Debug mode: {settings.debug}")

    yield

    # Shutdown
    logger.info("Shutting down...")


app = FastAPI(
    title=settings.app_name,
    description="""
    ## Ontario Grid Intelligence API

    Real-time monitoring and analytics for the Ontario electricity grid.

    ### Key Features:

    * **Real-time Data**: 5-minute interval updates from IESO
    * **Supply Mix**: Generation breakdown by fuel type
    * **Market Prices**: HOEP (Hourly Ontario Energy Price) tracking
    * **Intertie Flows**: Import/export with Michigan, New York, Quebec, Manitoba
    * **Shadow Prices**: Congestion analysis and heatmap
    * **GA Predator**: Global Adjustment peak prediction for Class A customers

    ### Data Sources:
    * IESO (Independent Electricity System Operator) - http://reports.ieso.ca/public/
    * OpenMeteo API for temperature data

    ### Built For:
    * Industrial energy managers
    * Grid operators
    * Energy traders
    * Sustainability analysts
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(router, prefix=settings.api_prefix)


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "name": settings.app_name,
        "version": "1.0.0",
        "docs": "/docs",
        "health": f"{settings.api_prefix}/health",
        "dashboard": f"{settings.api_prefix}/grid/dashboard"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.debug
    )
