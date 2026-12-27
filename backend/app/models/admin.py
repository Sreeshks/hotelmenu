from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin


class Admin(Base, TimestampMixin):
    __tablename__ = "admins"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    # owner: full access to their restaurant; staff: only the sections in `permissions`.
    # Platform (console) staff: super_admin, sales, technical — see platform_permissions.py.
    # Legacy "super_admin"/"admin" accounts are treated as owners.
    role = Column(String(50), default="owner", nullable=False)
    permissions = Column(Text, nullable=True)  # comma-separated section keys for staff
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=True, index=True)
    is_active = Column(Boolean, default=True, nullable=False)

    restaurant = relationship("Restaurant")

    @property
    def is_owner(self) -> bool:
        return self.role in ("owner", "super_admin", "admin")

    @property
    def is_platform(self) -> bool:
        from app.core.platform_permissions import PLATFORM_ROLES

        return self.role in PLATFORM_ROLES

    @property
    def platform_permission_list(self) -> list:
        from app.core.platform_permissions import PLATFORM_PERMISSIONS

        if self.role == "super_admin":
            return list(PLATFORM_PERMISSIONS)
        if not self.is_platform:
            return []
        return [p for p in (self.permissions or "").split(",") if p in PLATFORM_PERMISSIONS]

    @property
    def permission_list(self) -> list:
        from app.core.permissions import ALL_PERMISSIONS

        if self.is_owner:
            return list(ALL_PERMISSIONS)
        return [p for p in (self.permissions or "").split(",") if p in ALL_PERMISSIONS]

    def __repr__(self) -> str:
        return f"<Admin(id={self.id}, email='{self.email}', role='{self.role}')>"
