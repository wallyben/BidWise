"""Central API router — mounts all endpoint routers."""

from fastapi import APIRouter

from app.api.endpoints import auth, projects, billing

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(projects.router)
api_router.include_router(billing.router)
