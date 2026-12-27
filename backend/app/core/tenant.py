"""Row-level tenant isolation.

Every tenant-owned table carries ``restaurant_id`` (see ``TenantMixin``). Once a
request knows which restaurant it acts for, it calls ``set_tenant(db, id)``:

* every ORM SELECT/UPDATE/DELETE on a tenant model in that session is filtered
  to that restaurant (``with_loader_criteria``), so existing repositories and
  services stay unchanged and cannot read another restaurant's rows;
* new tenant rows get ``restaurant_id`` filled in on flush.

The tenant is set by ``get_current_admin`` (admin API), by QR-token lookups
(customer menu) and by the ``X-QR-Token`` header on public endpoints. A
session with no tenant is unfiltered (startup, migrations, tests).
"""

from typing import Optional

from fastapi import Depends, Header
from sqlalchemy import Column, ForeignKey, Integer, event
from sqlalchemy.orm import Session, declared_attr, with_loader_criteria

from app.core.database import get_db

TENANT_KEY = "restaurant_id"


class TenantMixin:
    @declared_attr
    def restaurant_id(cls):
        return Column(Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=True, index=True)


def set_tenant(db: Session, restaurant_id: Optional[int]) -> None:
    db.info[TENANT_KEY] = restaurant_id


def get_tenant(db: Session) -> Optional[int]:
    return db.info.get(TENANT_KEY)


@event.listens_for(Session, "do_orm_execute")
def _tenant_filter(execute_state):
    rid = execute_state.session.info.get(TENANT_KEY)
    if rid is None or execute_state.execution_options.get("skip_tenant_filter"):
        return
    if execute_state.is_select or execute_state.is_update or execute_state.is_delete:
        execute_state.statement = execute_state.statement.options(
            with_loader_criteria(TenantMixin, lambda cls: cls.restaurant_id == rid, include_aliases=True)
        )


@event.listens_for(Session, "before_flush")
def _tenant_stamp(session, flush_context, instances):
    rid = session.info.get(TENANT_KEY)
    if rid is None:
        return
    for obj in session.new:
        if isinstance(obj, TenantMixin) and getattr(obj, "restaurant_id", None) is None:
            obj.restaurant_id = rid


def tenant_from_qr_header(
    x_qr_token: Optional[str] = Header(None, alias="X-QR-Token"),
    db: Session = Depends(get_db),
) -> Optional[int]:
    """Public endpoints: scope to the restaurant of the QR token the customer scanned."""
    if not x_qr_token:
        return None
    return scope_to_qr_token(db, x_qr_token)


def scope_to_qr_token(db: Session, qr_token: str) -> Optional[int]:
    from app.models.location import Location

    rid = (
        db.query(Location.restaurant_id)
        .filter(Location.qr_token == qr_token)
        .execution_options(skip_tenant_filter=True)
        .scalar()
    )
    if rid is not None:
        set_tenant(db, rid)
    return rid
