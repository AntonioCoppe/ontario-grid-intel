"""API routes package."""

from fastapi import APIRouter

from app.api.routes import grid, analytics, health, settings

router = APIRouter()

router.include_router(health.router, tags=["Health"])
router.include_router(grid.router, prefix="/grid", tags=["Grid Data"])
router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
router.include_router(settings.router, prefix="/user", tags=["User Settings"])
