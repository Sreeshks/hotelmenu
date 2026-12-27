import uuid

from fastapi.testclient import TestClient


def _signup(client: TestClient, restaurant: str):
    email = f"owner-{uuid.uuid4().hex[:8]}@example.com"
    resp = client.post(
        "/api/v1/auth/signup",
        json={"restaurant_name": restaurant, "name": "Owner Person", "email": email, "password": "secret123"},
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["admin"], email


def _qr_token(client: TestClient, headers):
    resp = client.get("/api/v1/admin/locations", headers=headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert len(data) == 1  # signup creates exactly one QR menu
    return data[0]["qr_token"]


def test_signup_creates_restaurant_owner_and_first_qr(client: TestClient):
    headers, admin, email = _signup(client, "Spice Garden")
    assert admin["role"] == "owner"
    assert admin["restaurant"]["name"] == "Spice Garden"
    assert "team" in admin["permissions"] and "menu" in admin["permissions"]
    token = _qr_token(client, headers)
    menu = client.get(f"/api/v1/menu/{token}").json()
    assert menu["location"]["restaurant_name"] == "Spice Garden"

    # same email cannot sign up twice
    resp = client.post(
        "/api/v1/auth/signup",
        json={"restaurant_name": "Another", "name": "Owner Person", "email": email, "password": "secret123"},
    )
    assert resp.status_code == 409


def test_restaurants_cannot_see_each_others_data(client: TestClient):
    a_headers, _, _ = _signup(client, "Tenant A")
    b_headers, _, _ = _signup(client, "Tenant B")

    cat = client.post("/api/v1/admin/categories", json={"name": "A Only Starters"}, headers=a_headers)
    assert cat.status_code in (200, 201), cat.text
    cat_id = cat.json()["data"]["id"]
    item = client.post(
        "/api/v1/admin/menu-items",
        json={"category_id": cat_id, "name": "A Secret Dish", "price": 2.5},
        headers=a_headers,
    )
    assert item.status_code in (200, 201), item.text
    item_id = item.json()["data"]["id"]

    # B's admin lists
    b_cats = client.get("/api/v1/admin/categories", headers=b_headers).json()["data"]
    assert all(c["id"] != cat_id for c in b_cats)
    b_items = client.get("/api/v1/admin/menu-items", headers=b_headers).json()["data"]
    assert all(i["id"] != item_id for i in b_items)
    assert client.get(f"/api/v1/admin/menu-items/{item_id}", headers=b_headers).status_code == 404
    # B cannot create a dish in A's category
    resp = client.post(
        "/api/v1/admin/menu-items", json={"category_id": cat_id, "name": "Hijack", "price": 1}, headers=b_headers
    )
    assert resp.status_code == 404

    # customer menus
    a_menu = client.get(f"/api/v1/menu/{_qr_token(client, a_headers)}").json()
    b_menu = client.get(f"/api/v1/menu/{_qr_token(client, b_headers)}").json()
    assert any(i["id"] == item_id for i in a_menu["menu_items"])
    assert all(i["id"] != item_id for i in b_menu["menu_items"])
    assert all(c["id"] != cat_id for c in b_menu["categories"])

    # settings are per restaurant
    client.put("/api/v1/admin/settings", json={"currency": "AED "}, headers=a_headers)
    assert client.get("/api/v1/admin/settings", headers=b_headers).json()["data"]["currency"] != "AED "


def test_staff_login_only_gets_assigned_sections(client: TestClient):
    owner_headers, _, _ = _signup(client, "Team Cafe")
    staff_email = f"staff-{uuid.uuid4().hex[:8]}@example.com"
    resp = client.post(
        "/api/v1/admin/team",
        json={"name": "Menu Staff", "email": staff_email, "password": "staffpass1", "role": "staff", "permissions": ["menu"]},
        headers=owner_headers,
    )
    assert resp.status_code == 201, resp.text
    member = resp.json()["data"]
    assert member["permissions"] == ["menu"]

    login = client.post("/api/v1/auth/login", json={"email": staff_email, "password": "staffpass1"})
    assert login.status_code == 200, login.text
    staff_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert login.json()["admin"]["restaurant"]["name"] == "Team Cafe"

    assert client.get("/api/v1/admin/menu-items", headers=staff_headers).status_code == 200
    assert client.get("/api/v1/admin/categories", headers=staff_headers).status_code == 403
    assert client.get("/api/v1/admin/settings", headers=staff_headers).status_code == 403
    assert client.get("/api/v1/admin/team", headers=staff_headers).status_code == 403

    # owner widens access, then removes the member
    upd = client.put(
        f"/api/v1/admin/team/{member['id']}", json={"permissions": ["menu", "categories"]}, headers=owner_headers
    )
    assert upd.status_code == 200
    assert client.get("/api/v1/admin/categories", headers=staff_headers).status_code == 200

    team = client.get("/api/v1/admin/team", headers=owner_headers).json()["data"]
    assert {m["email"] for m in team} >= {staff_email}
    assert client.delete(f"/api/v1/admin/team/{member['id']}", headers=owner_headers).status_code == 200
    assert client.get("/api/v1/admin/menu-items", headers=staff_headers).status_code == 401


def test_team_is_private_to_each_restaurant(client: TestClient):
    a_headers, _, _ = _signup(client, "Private A")
    b_headers, b_admin, _ = _signup(client, "Private B")
    team_a = client.get("/api/v1/admin/team", headers=a_headers).json()["data"]
    assert all(m["id"] != b_admin["id"] for m in team_a)
    assert client.delete(f"/api/v1/admin/team/{b_admin['id']}", headers=a_headers).status_code == 404
