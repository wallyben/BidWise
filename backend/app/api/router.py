"""
Central API router: mounts all endpoint sub-routers.
"""
from fastapi import APIRouter

from app.api.endpoints import auth, projects, subscriptions

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(projects.router)
api_router.include_router(subscriptions.router)
