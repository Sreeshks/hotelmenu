import json
from typing import Any, List

from pydantic import BaseModel, Field


class TimeSlot(BaseModel):
    """A serving window. end <= start means it runs past midnight; "00:00"/"24:00" = midnight."""

    start: str = Field(..., pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end: str = Field(..., pattern=r"^(([01]\d|2[0-3]):[0-5]\d|24:00)$")


def parse_slots(v: Any) -> List[Any]:
    """Validator helper: DB stores slots as a JSON string."""
    if v is None:
        return []
    if isinstance(v, str):
        if not v.strip():
            return []
        try:
            v = json.loads(v)
        except Exception:
            return []
    return v if isinstance(v, list) else []
