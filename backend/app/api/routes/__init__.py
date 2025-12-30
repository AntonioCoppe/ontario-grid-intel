"""API routes package."""

from fastapi import APIRouter

from app.api.routes import grid, analytics, health

router = APIRouter()

router.include_router(health.router, tags=["Health"])
router.include_router(grid.router, prefix="/grid", tags=["Grid Data"])
router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
