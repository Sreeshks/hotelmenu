from sqlalchemy import Boolean, Column, Integer, String, Text
from app.core.database import Base
from app.models.base import TimestampMixin


class Restaurant(Base, TimestampMixin):
    """A tenant: one business that signed up. Menu data, QR codes, team and settings belong to it."""

    __tablename__ = "restaurants"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(150), nullable=False)
    slug = Column(String(180), unique=True, index=True, nullable=False)
    phone = Column(String(50), nullable=True)
    settings = Column(Text, nullable=True)  # JSON: branding, currency, opening hours...
    is_active = Column(Boolean, default=True, nullable=False)  # False = blocked by the platform

    # Usage limits set from the platform console; NULL = unlimited
    max_products = Column(Integer, nullable=True)
    max_categories = Column(Integer, nullable=True)
    max_banners = Column(Integer, nullable=True)
    max_team_members = Column(Integer, nullable=True)

    def __repr__(self) -> str:
        return f"<Restaurant(id={self.id}, slug='{self.slug}')>"
