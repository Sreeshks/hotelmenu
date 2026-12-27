from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class AccountRequest(Base, TimestampMixin):
    """A request raised by platform sales staff: a new restaurant account, or a requirement for an existing one."""

    __tablename__ = "account_requests"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    kind = Column(String(30), nullable=False, default="new_account")  # new_account | requirement
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending | approved | rejected | done
    title = Column(String(200), nullable=True)  # short summary for requirements
    restaurant_name = Column(String(150), nullable=True)
    contact_name = Column(String(100), nullable=True)
    contact_email = Column(String(255), nullable=True)
    contact_phone = Column(String(50), nullable=True)
    notes = Column(Text, nullable=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True)
    created_by_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    reviewed_by_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    review_note = Column(Text, nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)

    created_by = relationship("Admin", foreign_keys=[created_by_id])
    reviewed_by = relationship("Admin", foreign_keys=[reviewed_by_id])
    restaurant = relationship("Restaurant")
    comments = relationship(
        "RequestComment", back_populates="request", cascade="all, delete-orphan", order_by="RequestComment.id"
    )


class RequestComment(Base):
    __tablename__ = "request_comments"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    request_id = Column(Integer, ForeignKey("account_requests.id", ondelete="CASCADE"), nullable=False, index=True)
    author_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    request = relationship("AccountRequest", back_populates="comments")
    author = relationship("Admin")
