"""Unit tests for authentication endpoints."""

import pytest
from unittest.mock import MagicMock
from fastapi.testclient import TestClient

from app.main import app
from app.core.security import hash_password, verify_password, create_access_token, decode_access_token


# ---------------------------------------------------------------------------
# Security utilities
# ---------------------------------------------------------------------------

def test_password_hashing():
    hashed = hash_password("mysecretpassword")
    assert verify_password("mysecretpassword", hashed)
    assert not verify_password("wrongpassword", hashed)


def test_token_roundtrip():
    token = create_access_token("user-123")
    assert decode_access_token(token) == "user-123"


def test_invalid_token():
    assert decode_access_token("not.a.valid.token") is None


# ---------------------------------------------------------------------------
# Auth endpoints
# ---------------------------------------------------------------------------

def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_register(client, mock_supabase):
    # Mock: email not already registered
    mock_supabase.table.return_value.select.return_value.eq.return_value.execute.return_value.data = []
    # Mock: insert succeeds
    mock_supabase.table.return_value.insert.return_value.execute.return_value = MagicMock()

    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "securepass123", "full_name": "Test User"},
    )
    assert resp.status_code == 201
    assert "access_token" in resp.json()


def test_register_duplicate_email(client, mock_supabase):
    # Mock: email already exists
    mock_supabase.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {"id": "existing-id"}
    ]
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": "dupe@example.com", "password": "securepass123"},
    )
    assert resp.status_code == 400


def test_login_success(client, mock_supabase):
    hashed = hash_password("correctpassword")
    mock_supabase.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {"id": "user-1", "hashed_password": hashed}
    ]
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "correctpassword"},
    )
    assert resp.status_code == 200
    assert resp.json()["token_type"] == "bearer"


def test_login_wrong_password(client, mock_supabase):
    hashed = hash_password("correctpassword")
    mock_supabase.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {"id": "user-1", "hashed_password": hashed}
    ]
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "wrongpassword"},
    )
    assert resp.status_code == 401
