from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.services import schedule_service
from app.services.schedule_service import ScheduleContext, is_within, next_start, normalize_slots
from app.services.settings_service import settings_service


def _m(hhmm: str) -> int:
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def _ctx(now: str, hours=None, enabled=True) -> ScheduleContext:
    h, m = now.split(":")
    return ScheduleContext(
        enabled=enabled,
        now=datetime(2026, 12, 1, int(h), int(m)),
        opening_hours=normalize_slots(hours if hours is not None else [{"start": "08:00", "end": "00:00"}]),
    )


def test_normalize_slots_accepts_json_and_drops_bad_entries():
    raw = '[{"start":"08:00","end":"11:00"},{"start":"bad","end":"10:00"},{"start":"15:00","end":"24:00"}]'
    assert normalize_slots(raw) == [
        {"start": "08:00", "end": "11:00"},
        {"start": "15:00", "end": "24:00"},
    ]
    assert normalize_slots(None) == []
    assert normalize_slots("") == []


@pytest.mark.parametrize(
    "now,expected",
    [("07:59", False), ("08:00", True), ("23:59", True), ("00:00", False), ("03:00", False)],
)
def test_opening_hours_until_midnight(now, expected):
    assert is_within([{"start": "08:00", "end": "00:00"}], _m(now)) is expected


@pytest.mark.parametrize("now,expected", [("17:59", False), ("18:00", True), ("23:30", True), ("01:59", True), ("02:00", False)])
def test_overnight_slot(now, expected):
    assert is_within([{"start": "18:00", "end": "02:00"}], _m(now)) is expected


def test_split_slots_tea_morning_and_evening():
    tea = [{"start": "08:00", "end": "11:00"}, {"start": "15:00", "end": "22:00"}]
    assert is_within(tea, _m("09:30"))
    assert not is_within(tea, _m("12:00"))
    assert is_within(tea, _m("16:00"))
    assert not is_within(tea, _m("22:00"))
    assert next_start(tea, _m("12:00")) == "15:00"
    assert next_start(tea, _m("22:30")) == "08:00"  # wraps to tomorrow


def test_item_status_reasons():
    breakfast = [{"start": "08:00", "end": "11:00"}]
    assert _ctx("09:00").item_status(breakfast) == (True, None, None)
    assert _ctx("12:00").item_status(breakfast) == (False, "outside_hours", "08:00")
    assert _ctx("01:00").item_status(breakfast) == (False, "closed", "08:00")
    assert _ctx("01:00").item_status([]) == (False, "closed", "08:00")
    assert _ctx("12:00").item_status([]) == (True, None, None)


def test_dish_slots_apply_even_when_opening_hours_off():
    ctx = _ctx("03:00", enabled=False)
    assert ctx.is_open is True
    assert ctx.item_status([]) == (True, None, None)
    assert ctx.item_status([{"start": "08:00", "end": "11:00"}]) == (False, "outside_hours", "08:00")


def test_category_visibility():
    breakfast = [{"start": "08:00", "end": "11:00"}]
    assert _ctx("09:00", enabled=False).category_visible(breakfast) is True
    assert _ctx("11:00", enabled=False).category_visible(breakfast) is False
    assert _ctx("11:00").category_visible(None) is True


@pytest.fixture
def isolated_settings(tmp_path, monkeypatch):
    monkeypatch.setattr(settings_service, "file_path", str(tmp_path / "settings.json"))
    return settings_service


def _freeze(monkeypatch, hhmm: str):
    h, m = hhmm.split(":")
    monkeypatch.setattr(schedule_service, "now_local", lambda tz=None: datetime(2026, 12, 1, int(h), int(m)))


def test_item_slots_saved_and_applied_on_customer_menu(
    client: TestClient, admin_headers, test_location, test_menu_item, isolated_settings, monkeypatch
):
    resp = client.put(
        f"/api/v1/admin/menu-items/{test_menu_item.id}",
        json={"available_slots": [{"start": "08:00", "end": "11:00"}, {"start": "15:00", "end": "22:00"}]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["data"]["available_slots"] == [
        {"start": "08:00", "end": "11:00"},
        {"start": "15:00", "end": "22:00"},
    ]

    resp = client.put(
        "/api/v1/admin/settings",
        json={"auto_schedule_enabled": True, "opening_hours": [{"start": "08:00", "end": "00:00"}]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text

    def item_state():
        data = client.get(f"/api/v1/menu/{test_location.qr_token}").json()
        item = next(i for i in data["menu_items"] if i["id"] == test_menu_item.id)
        return data["location"], item

    _freeze(monkeypatch, "09:00")
    loc, item = item_state()
    assert loc["is_open_now"] is True and item["is_available"] is True

    _freeze(monkeypatch, "12:30")
    loc, item = item_state()
    assert item["is_available"] is False
    assert item["schedule_status"] == "outside_hours" and item["available_from"] == "15:00"

    _freeze(monkeypatch, "01:00")
    loc, item = item_state()
    assert loc["is_open_now"] is False and loc["opens_at"] == "08:00"
    assert item["schedule_status"] == "closed"

    # Search results follow the same rules
    data = client.get(f"/api/v1/menu/search?search={test_menu_item.name[:4]}").json()
    found = next(i for i in data["data"] if i["id"] == test_menu_item.id)
    assert found["is_available"] is False

    # Public dish detail and list endpoints follow the same rules
    detail = client.get(f"/api/v1/menu-items/{test_menu_item.id}").json()["data"]
    assert detail["is_available"] is False and detail["schedule_status"] == "closed"

    # Admin listing keeps the manual stock flag untouched
    admin_item = client.get(f"/api/v1/admin/menu-items/{test_menu_item.id}", headers=admin_headers).json()["data"]
    assert admin_item["is_available"] is True


def test_invalid_slot_rejected(client: TestClient, admin_headers, test_menu_item):
    resp = client.put(
        f"/api/v1/admin/menu-items/{test_menu_item.id}",
        json={"available_slots": [{"start": "8am", "end": "11:00"}]},
        headers=admin_headers,
    )
    assert resp.status_code == 422


def test_invalid_timezone_rejected(client: TestClient, admin_headers, isolated_settings):
    resp = client.put("/api/v1/admin/settings", json={"timezone": "Mars/Base"}, headers=admin_headers)
    assert resp.status_code == 422


def test_category_hidden_outside_window(
    client: TestClient, admin_headers, test_location, test_category, test_menu_item, isolated_settings, monkeypatch
):
    resp = client.put(
        f"/api/v1/admin/categories/{test_category.id}",
        json={"available_slots": [{"start": "08:00", "end": "11:00"}]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["data"]["available_slots"] == [{"start": "08:00", "end": "11:00"}]

    _freeze(monkeypatch, "09:00")
    data = client.get(f"/api/v1/menu/{test_location.qr_token}").json()
    assert any(c["id"] == test_category.id for c in data["categories"])
    assert any(i["id"] == test_menu_item.id for i in data["menu_items"])

    _freeze(monkeypatch, "12:00")
    data = client.get(f"/api/v1/menu/{test_location.qr_token}").json()
    assert not any(c["id"] == test_category.id for c in data["categories"])
    assert not any(i["id"] == test_menu_item.id for i in data["menu_items"])
    search = client.get(f"/api/v1/menu/search?search={test_menu_item.name[:4]}").json()
    assert not any(i["id"] == test_menu_item.id for i in search["data"])
    detail = client.get(f"/api/v1/menu-items/{test_menu_item.id}").json()["data"]
    assert detail["is_available"] is False and detail["available_from"] == "08:00"

    # clear so other tests see the category
    client.put(f"/api/v1/admin/categories/{test_category.id}", json={"available_slots": []}, headers=admin_headers)
