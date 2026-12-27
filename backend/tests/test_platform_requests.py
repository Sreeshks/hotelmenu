import uuid

from fastapi.testclient import TestClient


def _staff(client, admin_headers, role, permissions=None):
    email = f"{role}-{uuid.uuid4().hex[:6]}@example.com"
    body = {"name": f"{role.title()} Person", "email": email, "password": "staffpass1", "role": role}
    if permissions is not None:
        body["permissions"] = permissions
    r = client.post("/api/v1/platform/team", json=body, headers=admin_headers)
    assert r.status_code == 201, r.text
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "staffpass1"})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, r.json()["data"]


def test_role_presets_and_access(client: TestClient, admin_headers):
    sales_h, sales = _staff(client, admin_headers, "sales")
    tech_h, tech = _staff(client, admin_headers, "technical")
    assert sales["platform_permissions"] == ["requests.create"]
    assert set(tech["platform_permissions"]) == {"requests.view", "requests.approve", "restaurants.manage"}

    # sales: no restaurant management, no console team, no restaurant admin API
    assert client.get("/api/v1/platform/restaurants", headers=sales_h).status_code == 403
    assert client.get("/api/v1/platform/team", headers=sales_h).status_code == 403
    assert client.get("/api/v1/admin/menu-items", headers=sales_h).status_code == 403
    # technical can manage restaurants but not console staff
    assert client.get("/api/v1/platform/restaurants", headers=tech_h).status_code == 200
    assert client.get("/api/v1/platform/team", headers=tech_h).status_code == 403


def test_new_account_request_needs_approval(client: TestClient, admin_headers):
    sales_h, _ = _staff(client, admin_headers, "sales")
    tech_h, _ = _staff(client, admin_headers, "technical")
    email = f"hotel-{uuid.uuid4().hex[:6]}@example.com"

    r = client.post(
        "/api/v1/platform/requests",
        json={"kind": "new_account", "restaurant_name": "Sea View Hotel", "contact_name": "Manager", "contact_email": email, "notes": "Wants 2 QR menus"},
        headers=sales_h,
    )
    assert r.status_code == 201, r.text
    req = r.json()["data"]
    assert req["status"] == "pending"

    # not created yet; sales cannot approve
    assert client.post("/api/v1/auth/login", json={"email": email, "password": "x" * 8}).status_code == 401
    assert client.post(f"/api/v1/platform/requests/{req['id']}/review", json={"action": "approve"}, headers=sales_h).status_code == 403

    # approver sees it pending, comments, approves
    assert client.get("/api/v1/platform/requests/summary", headers=tech_h).json()["data"]["pending"] >= 1
    c = client.post(f"/api/v1/platform/requests/{req['id']}/comments", json={"body": "Calling them tomorrow"}, headers=tech_h)
    assert c.status_code == 200 and c.json()["data"]["comments"][-1]["body"] == "Calling them tomorrow"
    ok = client.post(f"/api/v1/platform/requests/{req['id']}/review", json={"action": "approve", "note": "Welcome"}, headers=tech_h)
    assert ok.status_code == 200, ok.text
    data = ok.json()["data"]
    assert data["status"] == "approved" and data["restaurant_id"] and data["temporary_password"]

    login = client.post("/api/v1/auth/login", json={"email": email, "password": data["temporary_password"]})
    assert login.status_code == 200
    assert login.json()["admin"]["restaurant"]["name"] == "Sea View Hotel"

    # sales sees the outcome on their own list, but no password
    mine = client.get("/api/v1/platform/requests", headers=sales_h).json()["data"]
    row = next(x for x in mine if x["id"] == req["id"])
    assert row["status"] == "approved" and row["temporary_password"] is None
    # closed
    assert client.post(f"/api/v1/platform/requests/{req['id']}/review", json={"action": "reject"}, headers=tech_h).status_code == 409


def test_requirement_request_and_visibility(client: TestClient, admin_headers):
    sales_a, _ = _staff(client, admin_headers, "sales")
    sales_b, _ = _staff(client, admin_headers, "sales")
    rid = client.get("/api/v1/platform/restaurants/options", headers=sales_a).json()["data"]
    target = rid[0]["id"] if rid else None
    if target is None:
        made = client.post(
            "/api/v1/platform/restaurants",
            json={"restaurant_name": "Req Target", "name": "Owner", "email": f"t-{uuid.uuid4().hex[:6]}@example.com", "password": "secret123"},
            headers=admin_headers,
        )
        target = made.json()["data"]["id"]
    r = client.post(
        "/api/v1/platform/requests",
        json={"kind": "requirement", "restaurant_id": target, "title": "Raise dish limit to 100"},
        headers=sales_a,
    )
    assert r.status_code == 201, r.text
    req_id = r.json()["data"]["id"]
    # another sales person can't see it
    assert all(x["id"] != req_id for x in client.get("/api/v1/platform/requests", headers=sales_b).json()["data"])
    assert client.post(f"/api/v1/platform/requests/{req_id}/comments", json={"body": "hi"}, headers=sales_b).status_code == 404
    # main admin completes it
    done = client.post(f"/api/v1/platform/requests/{req_id}/review", json={"action": "done", "note": "Limit set"}, headers=admin_headers)
    assert done.status_code == 200 and done.json()["data"]["status"] == "done"


def test_invalid_requests_rejected(client: TestClient, admin_headers):
    sales_h, _ = _staff(client, admin_headers, "sales")
    assert client.post("/api/v1/platform/requests", json={"kind": "new_account", "restaurant_name": "No Email"}, headers=sales_h).status_code == 422
    assert client.post("/api/v1/platform/requests", json={"kind": "requirement", "title": "x"}, headers=sales_h).status_code == 422
