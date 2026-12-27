"""Console requests: sales staff raise them, approvers act on them.

* new_account — approving creates the restaurant, its owner login (with a
  generated temporary password returned once to the approver) and a first QR menu.
* requirement — a change for an existing restaurant (more dishes, a feature…);
  approvers mark it approved / rejected / done with a note.
"""

import secrets
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import AppException, ForbiddenError, NotFoundError
from app.core.security import get_current_admin, require_platform
from app.core.tenant import set_tenant
from app.models.account_request import AccountRequest, RequestComment
from app.models.admin import Admin
from app.models.restaurant import Restaurant
from app.schemas.auth import SignupRequest
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/platform/requests", tags=["Platform Requests"])


class RequestCreate(BaseModel):
    kind: str = Field("new_account", pattern="^(new_account|requirement)$")
    title: Optional[str] = Field(None, max_length=200)
    restaurant_name: Optional[str] = Field(None, max_length=150)
    contact_name: Optional[str] = Field(None, max_length=100)
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = Field(None, max_length=50)
    notes: Optional[str] = Field(None, max_length=4000)
    restaurant_id: Optional[int] = None

    def missing_fields_error(self) -> Optional[str]:
        if self.kind == "new_account":
            if not (self.restaurant_name and self.contact_name and self.contact_email):
                return "Restaurant name, contact name and contact email are required for a new account"
        elif not (self.restaurant_id and (self.title or self.notes)):
            return "Pick the restaurant and describe the requirement"
        return None


class ReviewAction(BaseModel):
    action: str = Field(..., pattern="^(approve|reject|done)$")
    note: Optional[str] = Field(None, max_length=4000)


class CommentCreate(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)


class CommentOut(BaseModel):
    id: int
    body: str
    author_name: Optional[str] = None
    created_at: datetime


class RequestOut(BaseModel):
    id: int
    kind: str
    status: str
    title: Optional[str] = None
    restaurant_name: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    notes: Optional[str] = None
    restaurant_id: Optional[int] = None
    created_by_name: Optional[str] = None
    created_by_id: Optional[int] = None
    reviewed_by_name: Optional[str] = None
    review_note: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    comments: List[CommentOut] = []
    # Only in the approve response of a new account: share with the owner, it is not stored in plain text
    temporary_password: Optional[str] = None


def _out(r: AccountRequest) -> RequestOut:
    return RequestOut(
        id=r.id,
        kind=r.kind,
        status=r.status,
        title=r.title,
        restaurant_name=r.restaurant.name if (r.kind == "requirement" and r.restaurant) else r.restaurant_name,
        contact_name=r.contact_name,
        contact_email=r.contact_email,
        contact_phone=r.contact_phone,
        notes=r.notes,
        restaurant_id=r.restaurant_id,
        created_by_name=r.created_by.name if r.created_by else None,
        created_by_id=r.created_by_id,
        reviewed_by_name=r.reviewed_by.name if r.reviewed_by else None,
        review_note=r.review_note,
        reviewed_at=r.reviewed_at,
        created_at=r.created_at,
        comments=[
            CommentOut(id=c.id, body=c.body, author_name=c.author.name if c.author else None, created_at=c.created_at)
            for c in r.comments
        ],
    )


def _platform_user(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)) -> Admin:
    if not admin.platform_permission_list:
        raise ForbiddenError("Console access required", error_code="PLATFORM_PERMISSION_DENIED")
    set_tenant(db, None)
    return admin


def _get(db: Session, rid: int, me: Admin) -> AccountRequest:
    r = db.query(AccountRequest).filter(AccountRequest.id == rid).first()
    if not r:
        raise NotFoundError("Request not found", error_code="REQUEST_NOT_FOUND")
    perms = me.platform_permission_list
    if r.created_by_id != me.id and "requests.view" not in perms and "requests.approve" not in perms:
        raise NotFoundError("Request not found", error_code="REQUEST_NOT_FOUND")
    return r


@router.get("", response_model=ApiResponse[List[RequestOut]], summary="List Requests")
def list_requests(
    status: Optional[str] = Query(None, pattern="^(pending|approved|rejected|done)$"),
    db: Session = Depends(get_db),
    me: Admin = Depends(_platform_user),
):
    q = db.query(AccountRequest)
    perms = me.platform_permission_list
    if "requests.view" not in perms and "requests.approve" not in perms:
        q = q.filter(AccountRequest.created_by_id == me.id)  # sales see their own
    if status:
        q = q.filter(AccountRequest.status == status)
    rows = q.order_by(AccountRequest.id.desc()).all()
    return ApiResponse(success=True, message=f"{len(rows)} requests", data=[_out(r) for r in rows])


@router.post("", response_model=ApiResponse[RequestOut], status_code=201, summary="Raise a Request")
def create_request(data: RequestCreate, db: Session = Depends(get_db), me: Admin = Depends(require_platform("requests.create"))):
    problem = data.missing_fields_error()
    if problem:
        raise AppException(message=problem, error_code="VALIDATION_ERROR", status_code=422)
    if data.kind == "requirement" and not db.query(Restaurant).filter(Restaurant.id == data.restaurant_id).first():
        raise NotFoundError("Restaurant not found", error_code="RESTAURANT_NOT_FOUND")
    r = AccountRequest(
        **data.model_dump(exclude={"contact_email"}),
        contact_email=data.contact_email.lower() if data.contact_email else None,
        created_by_id=me.id,
        status="pending",
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return ApiResponse(success=True, message="Request submitted", data=_out(r))


@router.post("/{rid}/comments", response_model=ApiResponse[RequestOut], summary="Add an Update / Comment")
def add_comment(rid: int, data: CommentCreate, db: Session = Depends(get_db), me: Admin = Depends(_platform_user)):
    r = _get(db, rid, me)
    db.add(RequestComment(request_id=r.id, author_id=me.id, body=data.body.strip()))
    db.commit()
    db.refresh(r)
    return ApiResponse(success=True, message="Comment added", data=_out(r))


@router.post("/{rid}/review", response_model=ApiResponse[RequestOut], summary="Approve / Reject / Mark Done")
def review_request(rid: int, data: ReviewAction, db: Session = Depends(get_db), me: Admin = Depends(require_platform("requests.approve"))):
    r = _get(db, rid, me)
    if r.status in ("rejected", "done") or (r.status == "approved" and data.action != "done"):
        raise AppException(message=f"This request is already {r.status}", error_code="REQUEST_CLOSED", status_code=409)

    temp_password = None
    if data.action == "approve" and r.kind == "new_account":
        from app.routers.auth import create_restaurant_account

        temp_password = secrets.token_urlsafe(8)
        owner = create_restaurant_account(
            db,
            SignupRequest(
                restaurant_name=r.restaurant_name,
                name=r.contact_name,
                email=r.contact_email,
                password=temp_password,
                phone=r.contact_phone,
            ),
        )
        set_tenant(db, None)
        r.restaurant_id = owner.restaurant_id

    r.status = {"approve": "approved", "reject": "rejected", "done": "done"}[data.action]
    r.reviewed_by_id = me.id
    r.reviewed_at = datetime.now(timezone.utc)
    if data.note:
        r.review_note = data.note.strip()
    db.commit()
    db.refresh(r)
    out = _out(r)
    out.temporary_password = temp_password
    return ApiResponse(success=True, message=f"Request {r.status}", data=out)


@router.get("/summary", response_model=ApiResponse[dict], summary="Pending Count")
def summary(db: Session = Depends(get_db), me: Admin = Depends(_platform_user)):
    q = db.query(AccountRequest).filter(AccountRequest.status == "pending")
    perms = me.platform_permission_list
    if "requests.view" not in perms and "requests.approve" not in perms:
        q = q.filter(AccountRequest.created_by_id == me.id)
    return ApiResponse(success=True, message="Summary", data={"pending": q.count()})
