import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import settings
from app.core.logging import RequestLoggingMiddleware, logger
from app.core.exceptions import (
    AppException,
    app_exception_handler,
    validation_exception_handler,
    http_exception_handler,
    unhandled_exception_handler,
)

# Routers
from app.routers.auth import router as auth_router
from app.routers.customer_menu import router as customer_menu_router
from app.routers.categories import public_router as categories_public_router, admin_router as categories_admin_router
from app.routers.menu_items import public_router as menu_items_public_router, admin_router as menu_items_admin_router
from app.routers.banners import public_router as banners_public_router, admin_router as banners_admin_router
from app.routers.staff import public_router as staff_public_router, admin_router as staff_admin_router
from app.routers.locations import router as locations_router
from app.routers.reviews import public_router as reviews_public_router, admin_router as reviews_admin_router
from app.routers.admin import router as admin_router
from app.routers.websocket import router as websocket_router
from app.routers.health import router as health_router
from app.routers.settings import public_router as settings_public_router, admin_router as settings_admin_router
from app.routers.offers import router as offers_router
from app.routers.team import router as team_router
from app.routers.platform import router as platform_router
from app.routers.platform_requests import router as platform_requests_router
from app.routers.platform_team import router as platform_team_router
from app.core.security import require_permission
from app.core.tenant import tenant_from_qr_header
from fastapi import Depends


from app.core.database import Base, engine
import app.models  # Register all models for metadata


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database tables exist
    try:
        Base.metadata.create_all(bind=engine)
        try:
            with engine.connect() as conn:
                from sqlalchemy import text
                is_postgres = "postgresql" in str(engine.url)
                migration_statements = [
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS images TEXT"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN images TEXT"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_combo BOOLEAN DEFAULT FALSE"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN is_combo BOOLEAN DEFAULT FALSE"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS original_price FLOAT"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN original_price FLOAT"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS combo_items TEXT"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN combo_items TEXT"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_vegetarian BOOLEAN DEFAULT FALSE"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN is_vegetarian BOOLEAN DEFAULT FALSE"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_daily_offer BOOLEAN DEFAULT FALSE"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN is_daily_offer BOOLEAN DEFAULT FALSE"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS offer_days VARCHAR(255)"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN offer_days TEXT"
                    ),
                    (
                        "ALTER TABLE menu_items ALTER COLUMN is_daily_offer DROP NOT NULL"
                        if is_postgres
                        else "SELECT 1"
                    ),
                    (
                        "ALTER TABLE menu_items ALTER COLUMN is_daily_offer SET DEFAULT FALSE"
                        if is_postgres
                        else "SELECT 1"
                    ),
                    (
                        "ALTER TABLE categories ADD COLUMN IF NOT EXISTS available_slots TEXT"
                        if is_postgres
                        else "ALTER TABLE categories ADD COLUMN available_slots TEXT"
                    ),
                    (
                        "ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS available_slots TEXT"
                        if is_postgres
                        else "ALTER TABLE menu_items ADD COLUMN available_slots TEXT"
                    ),
                    (
                        "ALTER TABLE banners ADD COLUMN IF NOT EXISTS schedule_days VARCHAR(255)"
                        if is_postgres
                        else "ALTER TABLE banners ADD COLUMN schedule_days VARCHAR(255)"
                    ),
                    (
                        "ALTER TABLE banners ADD COLUMN IF NOT EXISTS start_time VARCHAR(10)"
                        if is_postgres
                        else "ALTER TABLE banners ADD COLUMN start_time VARCHAR(10)"
                    ),
                    (
                        "ALTER TABLE banners ADD COLUMN IF NOT EXISTS end_time VARCHAR(10)"
                        if is_postgres
                        else "ALTER TABLE banners ADD COLUMN end_time VARCHAR(10)"
                    ),
                ]
                from app.services.tenant_bootstrap import column_statements

                migration_statements += column_statements(is_postgres)
                for stmt in migration_statements:
                    try:
                        conn.execute(text(stmt))
                    except Exception as col_err:
                        logger.debug(f"Migration statement notice ({stmt}): {col_err}")
                conn.commit()
        except Exception as e:
            logger.warning(f"Notice during table migration checks: {e}")
        logger.info("Database tables initialized/verified.")

        # Run auto-seed if enabled
        if settings.AUTO_SEED:
            try:
                from seed import seed_database
                seed_database()
                logger.info("Database auto-seeded successfully on startup.")
            except Exception as se:
                logger.error(f"Error during startup database auto-seed: {se}")

        # Attach pre-multi-tenant data to a default restaurant
        try:
            from app.core.database import SessionLocal
            from app.services.tenant_bootstrap import ensure_default_restaurant

            _db = SessionLocal()
            try:
                ensure_default_restaurant(_db)
            finally:
                _db.close()
        except Exception as be:
            logger.error(f"Error attaching existing data to default restaurant: {be}")
    except Exception as e:
        logger.error(f"Error ensuring database tables: {e}")

    # Ensure upload directories exist
    upload_folders = ["banners", "menu_items", "staff", "reviews", "qrcodes", "categories", "logo", "general"]
    for folder in upload_folders:
        os.makedirs(os.path.join(settings.UPLOAD_DIR, folder), exist_ok=True)
    logger.info("Application starting up... Upload directories initialized.")
    yield
    logger.info("Application shutting down...")



app = FastAPI(
    title="Hotel Digital Menu System API",
    description="""
Production-ready REST API and WebSocket backend for Hotel Digital Menu / Restaurant Menu Display System.
Features:
- Live stock availability toggles via WebSockets
- QR code token location management
- Customer menu browsing, filtering, and search
- Customer ratings for food, waitstaff, and restaurant
- Comprehensive admin management dashboard
- Designed for Next.js customer and admin frontends
    """,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# Middlewares
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Centralized Exception Handlers
app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)

# Static file serving for uploads
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Health routes
app.include_router(health_router)

# API v1 Routers
api_v1_prefix = settings.API_V1_STR
app.include_router(auth_router, prefix=api_v1_prefix)
app.include_router(team_router, prefix=api_v1_prefix)
app.include_router(platform_requests_router, prefix=api_v1_prefix)
app.include_router(platform_team_router, prefix=api_v1_prefix)
app.include_router(platform_router, prefix=api_v1_prefix)
app.include_router(customer_menu_router, prefix=api_v1_prefix)
app.include_router(categories_public_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
app.include_router(categories_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("categories"))])
app.include_router(menu_items_public_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
app.include_router(menu_items_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("menu"))])
app.include_router(banners_public_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
app.include_router(banners_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("banners"))])
app.include_router(staff_public_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
app.include_router(staff_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("staff"))])
app.include_router(locations_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("locations"))])
app.include_router(reviews_public_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
app.include_router(reviews_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("reviews"))])
app.include_router(admin_router, prefix=api_v1_prefix)
app.include_router(websocket_router, prefix=api_v1_prefix)
app.include_router(settings_public_router, prefix=api_v1_prefix)
app.include_router(settings_admin_router, prefix=api_v1_prefix, dependencies=[Depends(require_permission("settings"))])
app.include_router(offers_router, prefix=api_v1_prefix, dependencies=[Depends(tenant_from_qr_header)])
