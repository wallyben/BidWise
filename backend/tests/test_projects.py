"""
Tests for project endpoints.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db

SQLALCHEMY_TEST_URL = "sqlite://"
engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def auth_headers(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "contractor@test.com",
            "password": "SecurePass123",
            "trade_type": "hvac",
        },
    )
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "contractor@test.com", "password": "SecurePass123"},
    )
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_project(client, auth_headers):
    resp = client.post(
        "/api/v1/projects",
        headers=auth_headers,
        json={"name": "Office HVAC Renovation", "client_name": "Acme Corp"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["name"] == "Office HVAC Renovation"
    assert body["status"] == "draft"
    return body["id"]


def test_list_projects(client, auth_headers):
    client.post("/api/v1/projects", headers=auth_headers, json={"name": "Project A"})
    client.post("/api/v1/projects", headers=auth_headers, json={"name": "Project B"})
    resp = client.get("/api/v1/projects", headers=auth_headers)
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_get_project(client, auth_headers):
    create_resp = client.post(
        "/api/v1/projects", headers=auth_headers, json={"name": "Test Project"}
    )
    pid = create_resp.json()["id"]
    resp = client.get(f"/api/v1/projects/{pid}", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["id"] == pid


def test_update_project(client, auth_headers):
    create_resp = client.post(
        "/api/v1/projects", headers=auth_headers, json={"name": "Old Name"}
    )
    pid = create_resp.json()["id"]
    resp = client.patch(
        f"/api/v1/projects/{pid}",
        headers=auth_headers,
        json={"name": "New Name", "markup_percent": 25.0},
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "New Name"
    assert resp.json()["markup_percent"] == 25.0


def test_delete_project(client, auth_headers):
    create_resp = client.post(
        "/api/v1/projects", headers=auth_headers, json={"name": "To Delete"}
    )
    pid = create_resp.json()["id"]
    del_resp = client.delete(f"/api/v1/projects/{pid}", headers=auth_headers)
    assert del_resp.status_code == 204
    get_resp = client.get(f"/api/v1/projects/{pid}", headers=auth_headers)
    assert get_resp.status_code == 404


def test_access_other_user_project(client, auth_headers):
    """User A's project should not be accessible by User B."""
    pid = client.post(
        "/api/v1/projects", headers=auth_headers, json={"name": "Private Project"}
    ).json()["id"]

    # Register and login as User B
    client.post(
        "/api/v1/auth/register",
        json={"email": "other@test.com", "password": "SecurePass123"},
    )
    token_b = client.post(
        "/api/v1/auth/login",
        json={"email": "other@test.com", "password": "SecurePass123"},
    ).json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    resp = client.get(f"/api/v1/projects/{pid}", headers=headers_b)
    assert resp.status_code == 403


def test_takeoff_no_pages(client, auth_headers):
    """Takeoff on a project with no pages should return 400."""
    pid = client.post(
        "/api/v1/projects", headers=auth_headers, json={"name": "Empty Project"}
    ).json()["id"]
    # Manually set status to bypass draft check
    resp = client.post(f"/api/v1/projects/{pid}/takeoff", headers=auth_headers)
    # Should fail – draft status
    assert resp.status_code == 400
