"""Health check endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_db

router = APIRouter()


@router.get("/health")
async def health_check():
    """Basic health check endpoint."""
    return {"status": "healthy", "service": "Ontario Grid Intelligence API"}


@router.get("/health/db")
async def database_health(db: Session = Depends(get_db)):
    """Check database connectivity."""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        return {"status": "unhealthy", "database": "disconnected", "error": str(e)}


@router.get("/health/ready")
async def readiness_check(db: Session = Depends(get_db)):
    """
    Readiness check - verifies all required services are available.
    Used by Kubernetes/Docker for health checks.
    """
    checks = {"database": False, "tables_exist": False}

    try:
        db.execute(text("SELECT 1"))
        checks["database"] = True

        # Check if key tables exist
        result = db.execute(text("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables
                WHERE table_name = 'fact_grid_load'
            )
        """))
        checks["tables_exist"] = result.scalar()

    except Exception as e:
        return {
            "status": "not_ready",
            "checks": checks,
            "error": str(e)
        }

    all_ready = all(checks.values())
    return {
        "status": "ready" if all_ready else "not_ready",
        "checks": checks
    }
