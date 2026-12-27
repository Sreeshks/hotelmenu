import uuid

from fastapi.testclient import TestClient


def _signup(client: TestClient, name: str):
    email = f"p-{uuid.uuid4().hex[:8]}@example.com"
    r = client.post("/api/v1/auth/signup", json={"restaurant_name": name, "name": "Owner", "email": email, "password": "secret123"})
    assert r.status_code == 201, r.text
    body = r.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["admin"], email


def test_only_platform_admin_can_use_console(client: TestClient, admin_headers):
    owner_headers, _, _ = _signup(client, "Not Platform")
    assert client.get("/api/v1/platform/restaurants", headers=owner_headers).status_code == 403
    assert client.get("/api/v1/platform/restaurants", headers=admin_headers).status_code == 200
    stats = client.get("/api/v1/platform/stats", headers=admin_headers).json()["data"]
    assert stats["restaurants"] >= 1


def test_console_lists_all_restaurants_with_usage(client: TestClient, admin_headers):
    h, admin, email = _signup(client, "Listed Bistro")
    client.post("/api/v1/admin/categories", json={"name": "Soups"}, headers=h)
    rows = client.get("/api/v1/platform/restaurants", params={"q": "listed bistro"}, headers=admin_headers).json()["data"]
    row = next(r for r in rows if r["id"] == admin["restaurant"]["id"])
    assert row["owner_email"] == email
    assert row["usage"]["categories"] == 1 and row["usage"]["team"] == 1
    assert row["max_products"] is None  # unlimited by default


def test_limits_stop_creating_more(client: TestClient, admin_headers):
    h, admin, _ = _signup(client, "Limited Cafe")
    rid = admin["restaurant"]["id"]
    r = client.patch(f"/api/v1/platform/restaurants/{rid}", json={"max_categories": 1, "max_products": 2}, headers=admin_headers)
    assert r.status_code == 200 and r.json()["data"]["max_products"] == 2

    cat = client.post("/api/v1/admin/categories", json={"name": "One"}, headers=h)
    assert cat.status_code in (200, 201)
    second = client.post("/api/v1/admin/categories", json={"name": "Two"}, headers=h)
    assert second.status_code == 403 and second.json()["error_code"] == "LIMIT_REACHED"

    cid = cat.json()["data"]["id"]
    for i in range(2):
        assert client.post("/api/v1/admin/menu-items", json={"category_id": cid, "name": f"D{i}", "price": 1}, headers=h).status_code in (200, 201)
    third = client.post("/api/v1/admin/menu-items", json={"category_id": cid, "name": "D3", "price": 1}, headers=h)
    assert third.status_code == 403

    # back to unlimited
    client.patch(f"/api/v1/platform/restaurants/{rid}", json={"max_products": None}, headers=admin_headers)
    assert client.post("/api/v1/admin/menu-items", json={"category_id": cid, "name": "D3", "price": 1}, headers=h).status_code in (200, 201)


def test_blocking_a_restaurant(client: TestClient, admin_headers):
    h, admin, email = _signup(client, "Blocked Diner")
    rid = admin["restaurant"]["id"]
    qr = client.get("/api/v1/admin/locations", headers=h).json()["data"][0]["qr_token"]

    assert client.patch(f"/api/v1/platform/restaurants/{rid}", json={"is_active": False}, headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/menu-items", headers=h).status_code == 401
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "secret123"})
    assert login.status_code == 401 and login.json()["error_code"] == "ACCOUNT_SUSPENDED"
    assert client.get(f"/api/v1/menu/{qr}").status_code == 404

    client.patch(f"/api/v1/platform/restaurants/{rid}", json={"is_active": True}, headers=admin_headers)
    assert client.get("/api/v1/admin/menu-items", headers=h).status_code == 200
    assert client.get(f"/api/v1/menu/{qr}").status_code == 200


def test_disable_single_login(client: TestClient, admin_headers):
    h, admin, _ = _signup(client, "Login Toggle")
    users = client.get(f"/api/v1/platform/restaurants/{admin['restaurant']['id']}/users", headers=admin_headers).json()["data"]
    assert [u["id"] for u in users] == [admin["id"]]
    assert client.patch(f"/api/v1/platform/users/{admin['id']}", json={"is_active": False}, headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/menu-items", headers=h).status_code == 401


def test_public_signup_can_be_disabled(client: TestClient, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "ALLOW_PUBLIC_SIGNUP", False)
    r = client.post("/api/v1/auth/signup", json={"restaurant_name": "Closed Cafe", "name": "Owner", "email": "nope@example.com", "password": "secret123"})
    assert r.status_code == 403 and r.json()["error_code"] == "SIGNUP_DISABLED"


def test_platform_creates_restaurant_account(client: TestClient, admin_headers):
    email = f"made-{uuid.uuid4().hex[:8]}@example.com"
    r = client.post(
        "/api/v1/platform/restaurants",
        json={"restaurant_name": "Console Made", "name": "New Owner", "email": email, "password": "secret123"},
        headers=admin_headers,
    )
    assert r.status_code == 201, r.text
    assert r.json()["data"]["owner_email"] == email
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "secret123"})
    assert login.status_code == 200
    h = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert len(client.get("/api/v1/admin/locations", headers=h).json()["data"]) == 1
    dup = client.post(
        "/api/v1/platform/restaurants",
        json={"restaurant_name": "Again", "name": "New Owner", "email": email, "password": "secret123"},
        headers=admin_headers,
    )
    assert dup.status_code == 409
