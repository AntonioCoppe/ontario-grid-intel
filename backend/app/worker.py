"""
Celery worker for scheduled data ingestion tasks.

This module configures Celery with Redis as the broker and defines
periodic tasks for scraping IESO data.
"""

import logging
from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

logger = logging.getLogger(__name__)

# Initialize Celery
celery_app = Celery(
    "ontario_grid_worker",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend
)

# Celery configuration
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="America/Toronto",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=300,  # 5 minute timeout
)

# Periodic task schedule (Celery Beat)
celery_app.conf.beat_schedule = {
    # Fetch load data every 5 minutes
    "fetch-load-every-5-min": {
        "task": "app.worker.fetch_load_data",
        "schedule": 300.0,  # seconds
    },
    # Fetch fuel mix every 5 minutes
    "fetch-fuel-mix-every-5-min": {
        "task": "app.worker.fetch_fuel_mix_data",
        "schedule": 300.0,
    },
    # Fetch prices every 5 minutes
    "fetch-prices-every-5-min": {
        "task": "app.worker.fetch_price_data",
        "schedule": 300.0,
    },
    # Run analytics every hour
    "run-analytics-hourly": {
        "task": "app.worker.run_analytics",
        "schedule": crontab(minute=5),  # 5 minutes past every hour
    },
    # Update peak predictions every 15 minutes
    "update-peak-prediction-every-15-min": {
        "task": "app.worker.update_peak_prediction",
        "schedule": 900.0,
    },
}


@celery_app.task(bind=True, max_retries=3)
def fetch_load_data(self):
    """Fetch Ontario grid load data from IESO."""
    try:
        from app.etl.scraper_ieso import IESOScraper
        scraper = IESOScraper()
        count = scraper.fetch_and_store_load("today")
        logger.info(f"Fetched {count} load records")
        return {"status": "success", "records": count}
    except Exception as e:
        logger.error(f"Error fetching load data: {e}")
        self.retry(countdown=60, exc=e)


@celery_app.task(bind=True, max_retries=3)
def fetch_fuel_mix_data(self):
    """Fetch generation by fuel type from IESO."""
    try:
        from app.etl.scraper_ieso import IESOScraper
        scraper = IESOScraper()
        count = scraper.fetch_and_store_fuel_mix("today")
        logger.info(f"Fetched {count} fuel mix records")
        return {"status": "success", "records": count}
    except Exception as e:
        logger.error(f"Error fetching fuel mix: {e}")
        self.retry(countdown=60, exc=e)


@celery_app.task(bind=True, max_retries=3)
def fetch_price_data(self):
    """Fetch market prices (HOEP/LMP) from IESO."""
    try:
        from app.etl.scraper_ieso import IESOScraper
        scraper = IESOScraper()
        count = scraper.fetch_and_store_lmp("today")
        logger.info(f"Fetched {count} price records")
        return {"status": "success", "records": count}
    except Exception as e:
        logger.error(f"Error fetching prices: {e}")
        self.retry(countdown=60, exc=e)


@celery_app.task
def run_analytics():
    """Run hourly analytics calculations."""
    try:
        from app.services.analytics import AnalyticsService
        service = AnalyticsService()
        results = service.run_hourly_analysis()
        logger.info(f"Analytics completed: {results}")
        return results
    except Exception as e:
        logger.error(f"Error running analytics: {e}")
        return {"status": "error", "message": str(e)}


@celery_app.task
def update_peak_prediction():
    """Update Global Adjustment peak probability predictions."""
    try:
        from app.services.peak_predictor import PeakPredictor
        predictor = PeakPredictor()
        result = predictor.update_prediction()
        logger.info(f"Peak prediction updated: {result}")
        return result
    except Exception as e:
        logger.error(f"Error updating peak prediction: {e}")
        return {"status": "error", "message": str(e)}


@celery_app.task
def run_full_ingestion(date: str = "today"):
    """Run a complete data ingestion cycle (manual trigger)."""
    from app.etl.scraper_ieso import run_full_ingestion as ingest
    return ingest(date)
