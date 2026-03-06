"""BidWise FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from app.api.router import api_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="BidWise API",
    description="AI-powered blueprint takeoff and bid generation for trade contractors.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount all routes under /api/v1
app.include_router(api_router, prefix="/api/v1")


@app.get("/health", tags=["health"])
def health():
    """Health-check endpoint for load balancers / uptime monitors."""
    return {"status": "ok", "service": settings.APP_NAME}


@app.on_event("startup")
async def startup():
    logger.info(f"{settings.APP_NAME} API starting up…")
