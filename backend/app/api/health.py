"""Health check endpoints"""
from fastapi import APIRouter
from typing import Dict

router = APIRouter()

@router.get("/health")
async def health_check() -> Dict[str, str]:
    """Health check endpoint"""
    return {"status": "healthy"}

@router.get("/ready")
async def readiness_check() -> Dict[str, str]:
    """Readiness check endpoint"""
    # TODO: Add actual readiness checks (Redis connection, etc.)
    return {"status": "ready"}