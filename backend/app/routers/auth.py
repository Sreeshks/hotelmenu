import json

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, create_access_token, get_current_admin
from app.core.exceptions import UnauthorizedError, ConflictError
from app.core.security import hash_password
from app.core.tenant import set_tenant
from app.models.restaurant import Restaurant
from app.schemas.location import LocationCreate
from app.services.qr_service import QRService
from app.utils.slug import slugify
from app.models.admin import Admin
from app.schemas.auth import LoginRequest, SignupRequest, TokenResponse
from app.schemas.admin import AdminResponse
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/auth", tags=["Admin Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Admin Login",
    description="Authenticates admin with email and password and returns a JWT access token.",
)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    admin = db.query(Admin).filter(Admin.email == data.email.lower()).first()
    if not admin or not verify_password(data.password, admin.password_hash):
        raise UnauthorizedError("Incorrect email or password", error_code="INVALID_CREDENTIALS")

    if not admin.is_active:
        raise UnauthorizedError("Admin account is deactivated", error_code="ACCOUNT_DEACTIVATED")
    from app.core.security import ensure_not_blocked

    ensure_not_blocked(admin)

    access_token = create_access_token(data={"sub": admin.id, "role": admin.role})
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        admin=AdminResponse.model_validate(admin),
    )


@router.post(
    "/signup",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a Restaurant Account",
    description="Signs up a new business: creates the restaurant, its owner login and a first QR menu, and logs the owner in.",
)
def signup(data: SignupRequest, db: Session = Depends(get_db)):
    from app.core.config import settings
    from app.core.exceptions import ForbiddenError

    if not settings.ALLOW_PUBLIC_SIGNUP:
        raise ForbiddenError(
            "New accounts are created by the administrator. Please contact us to get started.",
            error_code="SIGNUP_DISABLED",
        )
    owner = create_restaurant_account(db, data)
    access_token = create_access_token(data={"sub": owner.id, "role": owner.role})
    return TokenResponse(access_token=access_token, token_type="bearer", admin=AdminResponse.model_validate(owner))


def create_restaurant_account(db: Session, data: SignupRequest) -> Admin:
    """Create a restaurant, its owner login and a first QR menu. Used by signup and the platform console."""
    email = data.email.lower()
    if db.query(Admin).filter(Admin.email == email).first():
        raise ConflictError("An account with this email already exists.", error_code="EMAIL_EXISTS")

    base_slug = slugify(data.restaurant_name) or "restaurant"
    slug, n = base_slug, 1
    while db.query(Restaurant).filter(Restaurant.slug == slug).first():
        n += 1
        slug = f"{base_slug}-{n}"

    restaurant = Restaurant(
        name=data.restaurant_name.strip(),
        slug=slug,
        phone=data.phone,
        settings=json.dumps(
            {"restaurant_name": data.restaurant_name.strip(), "phone": data.phone or "", "whatsapp_number": data.phone or ""}
        ),
    )
    db.add(restaurant)
    db.flush()

    owner = Admin(
        name=data.name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        role="owner",
        restaurant_id=restaurant.id,
        is_active=True,
    )
    db.add(owner)
    db.commit()
    db.refresh(owner)

    # First QR code so the owner can share a menu right away
    previous = db.info.get("restaurant_id")
    set_tenant(db, restaurant.id)
    QRService(db).create_location(LocationCreate(name="Main Menu", location_type="RESTAURANT"))
    set_tenant(db, previous)
    db.refresh(owner)
    return owner


@router.get(
    "/me",
    response_model=ApiResponse[AdminResponse],
    summary="Get Current Admin Profile",
    description="Returns the authenticated admin user's profile information.",
)
def get_me(current_admin: Admin = Depends(get_current_admin)):
    return ApiResponse(
        success=True,
        message="Current admin retrieved successfully",
        data=AdminResponse.model_validate(current_admin),
    )
