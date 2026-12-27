"""Platform console API (developers / operator only).

See every restaurant that signed up, block or unblock it, set usage limits,
and enable or disable individual logins. Requires a `super_admin` login.
Queries here are deliberately not tenant-scoped.
"""

from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import ForbiddenError, NotFoundError
from app.core.limits import usage
from app.core.security import get_platform_admin, require_platform
from app.core.tenant import set_tenant
from app.models.admin import Admin
from app.models.restaurant import Restaurant
from app.schemas.admin import AdminResponse
from app.schemas.auth import SignupRequest
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/platform", tags=["Platform Console"])

LIMIT_FIELDS = ("max_products", "max_categories", "max_banners", "max_team_members")


def platform_admin(db: Session = Depends(get_db), admin: Admin = Depends(get_platform_admin)) -> Admin:
    set_tenant(db, None)  # see all restaurants
    return admin


class RestaurantRow(BaseModel):
    id: int
    name: str
    slug: str
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime
    owner_name: Optional[str] = None
    owner_email: Optional[str] = None
    usage: dict
    max_products: Optional[int] = None
    max_categories: Optional[int] = None
    max_banners: Optional[int] = None
    max_team_members: Optional[int] = None


class RestaurantUpdate(BaseModel):
    is_active: Optional[bool] = None
    # null = unlimited; to clear a limit send null explicitly
    max_products: Optional[int] = Field(None, ge=0)
    max_categories: Optional[int] = Field(None, ge=0)
    max_banners: Optional[int] = Field(None, ge=0)
    max_team_members: Optional[int] = Field(None, ge=0)


class UserUpdate(BaseModel):
    is_active: bool


class PlatformStats(BaseModel):
    restaurants: int
    active_restaurants: int
    blocked_restaurants: int
    logins: int
    dishes: int


def _row(db: Session, r: Restaurant) -> RestaurantRow:
    owner = (
        db.query(Admin)
        .filter(Admin.restaurant_id == r.id, Admin.role.in_(["owner", "super_admin", "admin"]))
        .order_by(Admin.id.asc())
        .first()
    )
    return RestaurantRow(
        id=r.id,
        name=r.name,
        slug=r.slug,
        phone=r.phone,
        is_active=r.is_active,
        created_at=r.created_at,
        owner_name=owner.name if owner else None,
        owner_email=owner.email if owner else None,
        usage=usage(db, r.id),
        **{f: getattr(r, f) for f in LIMIT_FIELDS},
    )


def _restaurant(db: Session, rid: int) -> Restaurant:
    r = db.query(Restaurant).filter(Restaurant.id == rid).first()
    if not r:
        raise NotFoundError("Restaurant not found", error_code="RESTAURANT_NOT_FOUND")
    return r


@router.get("/stats", response_model=ApiResponse[PlatformStats], summary="Platform Totals")
def stats(db: Session = Depends(get_db), _: Admin = Depends(require_platform("restaurants.manage"))):
    from app.models.menu_item import MenuItem

    total = db.query(Restaurant).count()
    active = db.query(Restaurant).filter(Restaurant.is_active == True).count()
    data = PlatformStats(
        restaurants=total,
        active_restaurants=active,
        blocked_restaurants=total - active,
        logins=db.query(Admin).count(),
        dishes=db.query(MenuItem).filter(MenuItem.is_active == True).count(),
    )
    return ApiResponse(success=True, message="Platform stats", data=data)


class RestaurantOption(BaseModel):
    id: int
    name: str


@router.get("/restaurants/options", response_model=ApiResponse[List[RestaurantOption]], summary="Restaurant Names (for requests)")
def restaurant_options(db: Session = Depends(get_db), _: Admin = Depends(require_platform("requests.create"))):
    rows = db.query(Restaurant.id, Restaurant.name).order_by(Restaurant.name).all()
    return ApiResponse(success=True, message="Options", data=[RestaurantOption(id=i, name=n) for i, n in rows])


@router.get("/restaurants", response_model=ApiResponse[List[RestaurantRow]], summary="List Restaurants")
def list_restaurants(
    q: Optional[str] = Query(None, description="Search by restaurant name, slug or owner email"),
    db: Session = Depends(get_db),
    _: Admin = Depends(require_platform("restaurants.manage")),
):
    restaurants = db.query(Restaurant).order_by(Restaurant.created_at.desc(), Restaurant.id.desc()).all()
    rows = [_row(db, r) for r in restaurants]
    if q:
        needle = q.strip().lower()
        rows = [
            r for r in rows
            if needle in r.name.lower() or needle in r.slug.lower() or needle in (r.owner_email or "").lower()
        ]
    return ApiResponse(success=True, message=f"{len(rows)} restaurants", data=rows)


@router.post("/restaurants", response_model=ApiResponse[RestaurantRow], status_code=201, summary="Create Restaurant Account")
def create_restaurant(data: SignupRequest, db: Session = Depends(get_db), _: Admin = Depends(require_platform("restaurants.manage"))):
    from app.routers.auth import create_restaurant_account

    owner = create_restaurant_account(db, data)
    set_tenant(db, None)
    return ApiResponse(success=True, message="Restaurant account created", data=_row(db, _restaurant(db, owner.restaurant_id)))


@router.patch("/restaurants/{rid}", response_model=ApiResponse[RestaurantRow], summary="Block / Unblock or Set Limits")
def update_restaurant(rid: int, data: RestaurantUpdate, db: Session = Depends(get_db), me: Admin = Depends(require_platform("restaurants.manage"))):
    r = _restaurant(db, rid)
    changes = data.model_dump(exclude_unset=True)
    if changes.get("is_active") is False and me.restaurant_id == r.id:
        raise ForbiddenError("You can't block the restaurant your platform login belongs to", error_code="SELF_BLOCK")
    for field, value in changes.items():
        setattr(r, field, value)
    db.commit()
    db.refresh(r)
    return ApiResponse(success=True, message="Restaurant updated", data=_row(db, r))


@router.get("/restaurants/{rid}/users", response_model=ApiResponse[List[AdminResponse]], summary="Logins of a Restaurant")
def restaurant_users(rid: int, db: Session = Depends(get_db), _: Admin = Depends(require_platform("restaurants.manage"))):
    _restaurant(db, rid)
    users = db.query(Admin).filter(Admin.restaurant_id == rid).order_by(Admin.id).all()
    return ApiResponse(success=True, message="Logins", data=[AdminResponse.model_validate(u) for u in users])


@router.patch("/users/{uid}", response_model=ApiResponse[AdminResponse], summary="Enable / Disable a Login")
def update_user(uid: int, data: UserUpdate, db: Session = Depends(get_db), me: Admin = Depends(require_platform("restaurants.manage"))):
    user = db.query(Admin).filter(Admin.id == uid).first()
    if not user:
        raise NotFoundError("Login not found", error_code="ADMIN_NOT_FOUND")
    if user.id == me.id and not data.is_active:
        raise ForbiddenError("You can't disable your own platform login", error_code="SELF_CHANGE")
    user.is_active = data.is_active
    db.commit()
    db.refresh(user)
    return ApiResponse(success=True, message="Login updated", data=AdminResponse.model_validate(user))
