"""
BidWise FastAPI application entrypoint.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.api.router import api_router

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown logic."""
    logger.info("Starting BidWise API v%s [%s]", settings.APP_VERSION, settings.ENVIRONMENT)
    # Initialize DB tables (dev only; use Alembic migrations in production)
    if settings.ENVIRONMENT == "development" and settings.DATABASE_URL:
        try:
            from app.core.database import Base, engine
            from app.models import user, project  # noqa: F401 – registers models
            Base.metadata.create_all(bind=engine)
            logger.info("Database tables created/verified.")
        except Exception as exc:
            logger.warning("Could not initialize DB tables: %s", exc)
    yield
    logger.info("BidWise API shutting down.")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-powered estimating and bid generation for trade contractors.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount all API routes under /api/v1
app.include_router(api_router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
def health_check():
    """Simple health check endpoint for load balancers and uptime monitors."""
    return JSONResponse(
        content={
            "status": "healthy",
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
        }
    )


@app.get("/", include_in_schema=False)
def root():
    return {"message": f"Welcome to {settings.APP_NAME} API. Visit /docs for the API reference."}
