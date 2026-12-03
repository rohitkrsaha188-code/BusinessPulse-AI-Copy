import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.db.base import Base, engine, SessionLocal
from app.models import User, Dataset, Sale, AIInsight, Activity
from app.api.routes import auth, uploads, dashboard, analytics, ai, reports, admin, notifications

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s – %(message)s",
)
logger = logging.getLogger(__name__)


def _bootstrap_admin():
    """Create the default admin if it does not exist yet."""
    from app.core.security import hash_password
    from app.models.user import UserRole

    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == settings.ADMIN_EMAIL).first()
        if not existing:
            admin = User(
                name=settings.ADMIN_NAME,
                email=settings.ADMIN_EMAIL,
                hashed_password=hash_password(settings.ADMIN_PASSWORD),
                role=UserRole.admin,
            )
            db.add(admin)
            db.commit()
            logger.info("Default admin created: %s", settings.ADMIN_EMAIL)
        else:
            logger.info("Admin already exists: %s", settings.ADMIN_EMAIL)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all tables (Alembic handles migrations in production)
    Base.metadata.create_all(bind=engine)
    _bootstrap_admin()
    logger.info("BusinessPulse AI backend started (env=%s)", settings.APP_ENV)
    yield
    logger.info("BusinessPulse AI backend shutting down")


app = FastAPI(
    title="BusinessPulse AI",
    description="AI-Powered Business Analytics Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routes
app.include_router(auth.router, prefix="/api")
app.include_router(uploads.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


# Serve sample data files - look in both locations
sample_dir = os.path.join(os.path.dirname(__file__), "..", "..", "sample_data")
if not os.path.isdir(os.path.abspath(sample_dir)):
    sample_dir = os.path.join(os.path.dirname(__file__), "..", "sample_data")
sample_dir = os.path.abspath(sample_dir)
if os.path.isdir(sample_dir):
    app.mount("/sample", StaticFiles(directory=sample_dir), name="sample")
