"""Upgrade a single-restaurant database to the multi-restaurant layout.

Runs at startup. Rows created before restaurants existed (restaurant_id NULL),
including the original admin login, are attached to one "default" restaurant
whose settings come from the legacy restaurant_settings.json. Safe to run
repeatedly: it only touches rows that still have no restaurant.
"""

import json

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.models.restaurant import Restaurant

TENANT_TABLES = ("categories", "menu_items", "banners", "staff", "locations", "reviews", "qr_codes", "admins")


def column_statements(is_postgres: bool):
    out = []
    for table in TENANT_TABLES:
        out.append(
            f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS restaurant_id INTEGER"
            if is_postgres
            else f"ALTER TABLE {table} ADD COLUMN restaurant_id INTEGER"
        )
    for col in ("max_products", "max_categories", "max_banners", "max_team_members"):
        out.append(
            f"ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS {col} INTEGER"
            if is_postgres
            else f"ALTER TABLE restaurants ADD COLUMN {col} INTEGER"
        )
    out.append(
        "ALTER TABLE admins ADD COLUMN IF NOT EXISTS permissions TEXT"
        if is_postgres
        else "ALTER TABLE admins ADD COLUMN permissions TEXT"
    )
    return out


def ensure_default_restaurant(db: Session) -> None:
    orphans = 0
    for table in TENANT_TABLES:
        try:
            orphans += db.execute(text(f"SELECT COUNT(*) FROM {table} WHERE restaurant_id IS NULL")).scalar() or 0
        except Exception as e:  # table missing in an odd setup
            db.rollback()
            logger.debug(f"tenant bootstrap: skip {table}: {e}")
    if not orphans:
        return

    restaurant = db.query(Restaurant).order_by(Restaurant.id.asc()).first()
    if restaurant is None:
        from app.services.settings_service import settings_service

        legacy = settings_service.get_settings()
        name = legacy.get("restaurant_name") or "My Restaurant"
        restaurant = Restaurant(name=name, slug="default", settings=json.dumps(legacy, ensure_ascii=False))
        db.add(restaurant)
        db.commit()
        db.refresh(restaurant)
        logger.info(f"Created default restaurant '{name}' (id={restaurant.id}) for existing data.")

    for table in TENANT_TABLES:
        try:
            db.execute(text(f"UPDATE {table} SET restaurant_id = :rid WHERE restaurant_id IS NULL"), {"rid": restaurant.id})
        except Exception as e:
            db.rollback()
            logger.debug(f"tenant bootstrap: update {table} failed: {e}")
    db.commit()
    logger.info(f"Attached {orphans} existing rows to restaurant id={restaurant.id}.")
