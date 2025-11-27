"""API module exports"""
from .auth import router as auth_router
from .kubernetes import router as kubernetes_router
from .health import router as health_router

__all__ = ['auth_router', 'kubernetes_router', 'health_router']