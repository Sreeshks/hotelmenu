"""Console staff (sales, technical) managed by users with `users.manage`."""

from typing import List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.core.platform_permissions import PLATFORM_PERMISSIONS, ROLE_PRESETS
from app.core.security import hash_password, require_platform
from app.models.admin import Admin
from app.schemas.admin import AdminResponse
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/platform/team", tags=["Platform Team"])


class StaffCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field("sales", pattern="^(sales|technical)$")
    permissions: Optional[List[str]] = None  # default: the role's preset


class StaffUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    role: Optional[str] = Field(None, pattern="^(sales|technical)$")
    permissions: Optional[List[str]] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6, max_length=128)


def _clean(perms) -> str:
    return ",".join(p for p in dict.fromkeys(perms) if p in PLATFORM_PERMISSIONS)


def _staff(db: Session, uid: int) -> Admin:
    user = db.query(Admin).filter(Admin.id == uid, Admin.role.in_(["sales", "technical"])).first()
    if not user:
        raise NotFoundError("Console user not found", error_code="ADMIN_NOT_FOUND")
    return user


@router.get("/presets", response_model=ApiResponse[dict], summary="Roles and Rights")
def presets(_: Admin = Depends(require_platform("users.manage"))):
    return ApiResponse(
        success=True,
        message="Presets",
        data={"permissions": list(PLATFORM_PERMISSIONS), "roles": {k: list(v) for k, v in ROLE_PRESETS.items()}},
    )


@router.get("", response_model=ApiResponse[List[AdminResponse]], summary="List Console Users")
def list_staff(db: Session = Depends(get_db), _: Admin = Depends(require_platform("users.manage"))):
    users = db.query(Admin).filter(Admin.role.in_(["super_admin", "sales", "technical"])).order_by(Admin.id).all()
    return ApiResponse(success=True, message="Console users", data=[AdminResponse.model_validate(u) for u in users])


@router.post("", response_model=ApiResponse[AdminResponse], status_code=201, summary="Add Console User")
def add_staff(data: StaffCreate, db: Session = Depends(get_db), _: Admin = Depends(require_platform("users.manage"))):
    email = data.email.lower()
    if db.query(Admin).filter(Admin.email == email).first():
        raise ConflictError(f"Email '{email}' is already registered", error_code="EMAIL_EXISTS")
    perms = data.permissions if data.permissions is not None else ROLE_PRESETS[data.role]
    user = Admin(
        name=data.name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        permissions=_clean(perms),
        restaurant_id=None,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return ApiResponse(success=True, message="Console user added", data=AdminResponse.model_validate(user))


@router.put("/{uid}", response_model=ApiResponse[AdminResponse], summary="Update Console User")
def update_staff(uid: int, data: StaffUpdate, db: Session = Depends(get_db), me: Admin = Depends(require_platform("users.manage"))):
    user = _staff(db, uid)
    if user.id == me.id and data.is_active is False:
        raise ForbiddenError("You can't disable yourself", error_code="SELF_CHANGE")
    if data.name is not None:
        user.name = data.name.strip()
    if data.role is not None:
        user.role = data.role
    if data.permissions is not None:
        user.permissions = _clean(data.permissions)
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.password:
        user.password_hash = hash_password(data.password)
    db.commit()
    db.refresh(user)
    return ApiResponse(success=True, message="Console user updated", data=AdminResponse.model_validate(user))


@router.delete("/{uid}", response_model=ApiResponse[None], summary="Remove Console User")
def remove_staff(uid: int, db: Session = Depends(get_db), me: Admin = Depends(require_platform("users.manage"))):
    user = _staff(db, uid)
    if user.id == me.id:
        raise ForbiddenError("You can't remove yourself", error_code="SELF_CHANGE")
    db.delete(user)
    db.commit()
    return ApiResponse(success=True, message="Console user removed")
