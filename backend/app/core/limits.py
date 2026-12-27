"""Per-restaurant usage limits set by the platform operator (empty = unlimited)."""

from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenError
from app.core.tenant import get_tenant

# kind -> (Restaurant column, label for messages)
LIMITS = {
    "products": ("max_products", "dishes"),
    "categories": ("max_categories", "categories"),
    "banners": ("max_banners", "banners"),
    "team": ("max_team_members", "team logins"),
}


def usage(db: Session, restaurant_id: int) -> dict:
    from app.models.admin import Admin
    from app.models.banner import Banner
    from app.models.category import Category
    from app.models.menu_item import MenuItem

    def count(q):
        return q.execution_options(skip_tenant_filter=True).count()

    return {
        "products": count(db.query(MenuItem).filter(MenuItem.restaurant_id == restaurant_id, MenuItem.is_active == True)),
        "categories": count(db.query(Category).filter(Category.restaurant_id == restaurant_id)),
        "banners": count(db.query(Banner).filter(Banner.restaurant_id == restaurant_id)),
        "team": db.query(Admin).filter(Admin.restaurant_id == restaurant_id).count(),
    }


def check_limit(db: Session, kind: str, restaurant_id=None) -> None:
    """Raise 403 if adding one more `kind` would go past the restaurant's limit."""
    from app.models.restaurant import Restaurant

    rid = restaurant_id if restaurant_id is not None else get_tenant(db)
    if rid is None:
        return
    restaurant = db.query(Restaurant).filter(Restaurant.id == rid).first()
    if restaurant is None:
        return
    column, label = LIMITS[kind]
    limit = getattr(restaurant, column, None)
    if limit is None:
        return
    if usage(db, rid)[kind] >= limit:
        raise ForbiddenError(
            f"Your plan allows up to {limit} {label}. Contact support to increase the limit.",
            error_code="LIMIT_REACHED",
        )
