"""Team logins: the owner adds staff accounts and chooses which sections each can use."""

from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.core.limits import check_limit
from app.core.permissions import ALL_PERMISSIONS, DEFAULT_STAFF_PERMISSIONS
from app.core.security import hash_password, require_permission
from app.models.admin import Admin
from app.schemas.admin import AdminResponse, TeamMemberCreate, TeamMemberUpdate
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/admin/team", tags=["Team & Staff Logins"])


def _clean(perms: List[str]) -> str:
    return ",".join(p for p in dict.fromkeys(perms) if p in ALL_PERMISSIONS)


def _member(db: Session, member_id: int, current: Admin) -> Admin:
    member = db.query(Admin).filter(Admin.id == member_id, Admin.restaurant_id == current.restaurant_id).first()
    if not member:
        raise NotFoundError("Team member not found", error_code="MEMBER_NOT_FOUND")
    return member


@router.get("/permissions", response_model=ApiResponse[List[str]], summary="List Assignable Sections")
def list_permissions(current: Admin = Depends(require_permission("team"))):
    return ApiResponse(success=True, message="Permissions", data=list(ALL_PERMISSIONS))


@router.get("", response_model=ApiResponse[List[AdminResponse]], summary="List Team Members")
def list_team(db: Session = Depends(get_db), current: Admin = Depends(require_permission("team"))):
    members = db.query(Admin).filter(Admin.restaurant_id == current.restaurant_id).order_by(Admin.id).all()
    return ApiResponse(success=True, message="Team retrieved", data=[AdminResponse.model_validate(m) for m in members])


@router.post("", response_model=ApiResponse[AdminResponse], status_code=status.HTTP_201_CREATED, summary="Add Team Member")
def add_member(data: TeamMemberCreate, db: Session = Depends(get_db), current: Admin = Depends(require_permission("team"))):
    if data.role == "owner" and not current.is_owner:
        raise ForbiddenError("Only an owner can add another owner", error_code="OWNER_REQUIRED")
    check_limit(db, "team", current.restaurant_id)
    email = data.email.lower()
    if db.query(Admin).filter(Admin.email == email).first():
        raise ConflictError(f"Email '{email}' is already registered", error_code="EMAIL_EXISTS")
    member = Admin(
        name=data.name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        permissions=_clean(data.permissions or list(DEFAULT_STAFF_PERMISSIONS)) if data.role == "staff" else None,
        restaurant_id=current.restaurant_id,
        is_active=True,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return ApiResponse(success=True, message="Team member added", data=AdminResponse.model_validate(member))


@router.put("/{member_id}", response_model=ApiResponse[AdminResponse], summary="Update Team Member")
def update_member(
    member_id: int, data: TeamMemberUpdate, db: Session = Depends(get_db), current: Admin = Depends(require_permission("team"))
):
    member = _member(db, member_id, current)
    if member.is_owner and not current.is_owner:
        raise ForbiddenError("Only an owner can change an owner", error_code="OWNER_REQUIRED")
    if member.id == current.id and (data.is_active is False or data.role == "staff"):
        raise ForbiddenError("You can't deactivate or demote your own account", error_code="SELF_CHANGE")
    if data.role == "owner" and not current.is_owner:
        raise ForbiddenError("Only an owner can make someone an owner", error_code="OWNER_REQUIRED")

    if data.name is not None:
        member.name = data.name.strip()
    if data.role is not None:
        member.role = data.role
    if data.permissions is not None:
        member.permissions = _clean(data.permissions)
    if data.is_active is not None:
        member.is_active = data.is_active
    if data.password:
        member.password_hash = hash_password(data.password)
    db.commit()
    db.refresh(member)
    return ApiResponse(success=True, message="Team member updated", data=AdminResponse.model_validate(member))


@router.delete("/{member_id}", response_model=ApiResponse[None], summary="Remove Team Member")
def remove_member(member_id: int, db: Session = Depends(get_db), current: Admin = Depends(require_permission("team"))):
    member = _member(db, member_id, current)
    if member.id == current.id:
        raise ForbiddenError("You can't remove your own account", error_code="SELF_CHANGE")
    if member.is_owner and not current.is_owner:
        raise ForbiddenError("Only an owner can remove an owner", error_code="OWNER_REQUIRED")
    db.delete(member)
    db.commit()
    return ApiResponse(success=True, message="Team member removed")
