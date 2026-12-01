"""Time-based availability for the restaurant and individual dishes.

Three layers decide what the customer menu shows right now:

1. Restaurant opening hours (settings ``opening_hours``), active only when
   ``auto_schedule_enabled`` is true. Outside these hours every dish is shown
   as unavailable ("closed").
2. Category ``available_slots`` (e.g. Breakfast 08:00-11:00): outside them the
   category and its dishes are hidden from the menu.
3. Per-dish ``available_slots``: one or more time windows, e.g. tea served
   08:00-11:00 and 15:00-22:00; outside them the dish shows as unavailable.

Empty slots mean "no limit". Category and dish slots apply whenever they are
set; only the restaurant-wide hours depend on the on/off switch.

A slot whose end is not after its start runs past midnight
(e.g. 18:00-02:00). An end of "00:00" or "24:00" means midnight.

Nothing here writes to the database: availability is computed per request, so
dishes switch on and off automatically without anyone toggling them, and the
manual ``is_available`` stock switch keeps its meaning (manual off always wins).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, List, Optional, Tuple

DEFAULT_TIMEZONE = "Asia/Muscat"
_FALLBACK_OFFSET = timezone(timedelta(hours=4), name="GST")  # Oman, no DST

DAY_MINUTES = 24 * 60


def get_timezone(name: Optional[str]):
    try:
        from zoneinfo import ZoneInfo

        return ZoneInfo(name or DEFAULT_TIMEZONE)
    except Exception:
        return _FALLBACK_OFFSET


def now_local(tz_name: Optional[str] = None) -> datetime:
    return datetime.now(get_timezone(tz_name))


def _to_minutes(value: Any) -> Optional[int]:
    if not isinstance(value, str):
        return None
    value = value.strip()
    if value in ("24:00", "24:00:00"):
        return DAY_MINUTES
    try:
        parts = value.split(":")
        h, m = int(parts[0]), int(parts[1])
    except (ValueError, IndexError):
        return None
    if not (0 <= h <= 23 and 0 <= m <= 59):
        return None
    return h * 60 + m


def normalize_slots(raw: Any) -> List[dict]:
    """Accept a JSON string or a list of {start, end}; return clean "HH:MM" slots."""
    if raw is None:
        return []
    if isinstance(raw, str):
        raw = raw.strip()
        if not raw:
            return []
        try:
            raw = json.loads(raw)
        except (ValueError, TypeError):
            return []
    if not isinstance(raw, list):
        return []
    slots: List[dict] = []
    for entry in raw:
        if hasattr(entry, "model_dump"):
            entry = entry.model_dump()
        if not isinstance(entry, dict):
            continue
        start, end = _to_minutes(entry.get("start")), _to_minutes(entry.get("end"))
        if start is None or end is None or start == DAY_MINUTES:
            continue
        slots.append({"start": _fmt(start), "end": "24:00" if end == DAY_MINUTES else _fmt(end)})
    return slots


def _fmt(minutes: int) -> str:
    minutes %= DAY_MINUTES
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _ranges(slots: Iterable[dict]) -> List[Tuple[int, int]]:
    """Slots as [start, end) minute ranges on a single day; overnight slots are split."""
    out: List[Tuple[int, int]] = []
    for s in slots:
        start, end = _to_minutes(s["start"]), _to_minutes(s["end"])
        if end == 0:
            end = DAY_MINUTES
        if end > start:
            out.append((start, end))
        else:  # crosses midnight
            out.append((start, DAY_MINUTES))
            if end > 0:
                out.append((0, end))
    return out


def is_within(slots: List[dict], minute_of_day: int) -> bool:
    return any(a <= minute_of_day < b for a, b in _ranges(slots))


def next_start(slots: List[dict], minute_of_day: int) -> Optional[str]:
    """Earliest slot start after now (wrapping to tomorrow), as "HH:MM"."""
    starts = sorted({_to_minutes(s["start"]) for s in slots})
    if not starts:
        return None
    later = [s for s in starts if s > minute_of_day]
    return _fmt(later[0] if later else starts[0])


@dataclass
class ScheduleContext:
    enabled: bool
    now: datetime
    opening_hours: List[dict]

    @property
    def minute(self) -> int:
        return self.now.hour * 60 + self.now.minute

    @property
    def is_open(self) -> bool:
        if not self.enabled or not self.opening_hours:
            return True
        return is_within(self.opening_hours, self.minute)

    @property
    def opens_at(self) -> Optional[str]:
        if self.is_open:
            return None
        return next_start(self.opening_hours, self.minute)

    def item_status(self, slots_raw: Any) -> Tuple[bool, Optional[str], Optional[str]]:
        """(available_by_schedule, reason, available_from) for one dish.

        reason is "closed" (restaurant outside opening hours) or
        "outside_hours" (dish not served at this time), else None.
        """
        if not self.is_open:
            return False, "closed", self.opens_at
        slots = normalize_slots(slots_raw)
        if slots and not is_within(slots, self.minute):
            return False, "outside_hours", next_start(slots, self.minute)
        return True, None, None


    def category_visible(self, slots_raw: Any) -> bool:
        slots = normalize_slots(slots_raw)
        return not slots or is_within(slots, self.minute)

    def category_opens_at(self, slots_raw: Any) -> Optional[str]:
        return next_start(normalize_slots(slots_raw), self.minute)


def build_context(rest_settings: dict) -> ScheduleContext:
    return ScheduleContext(
        enabled=bool(rest_settings.get("auto_schedule_enabled", False)),
        now=now_local(rest_settings.get("timezone")),
        opening_hours=normalize_slots(rest_settings.get("opening_hours")),
    )


def apply_to_response(resp: Any, item: Any, ctx: ScheduleContext) -> Any:
    """Fold schedule into a MenuItemResponse: manual stock switch AND schedule."""
    ok, reason, available_from = ctx.item_status(getattr(item, "available_slots", None))
    category = getattr(item, "category", None)
    cat_slots = getattr(category, "available_slots", None) if category is not None else None
    if ok and not ctx.category_visible(cat_slots):
        ok, reason, available_from = False, "outside_hours", ctx.category_opens_at(cat_slots)
    if not ok and resp.is_available:
        resp.is_available = False
        resp.schedule_status = reason
        resp.available_from = available_from
    return resp


def is_hidden(item: Any, ctx: ScheduleContext) -> bool:
    """True when the dish's category is outside its time window (hide it from listings)."""
    category = getattr(item, "category", None)
    if category is None:
        return False
    return not ctx.category_visible(getattr(category, "available_slots", None))
