"""Unit tests for project and estimate endpoints."""

import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.core.security import create_access_token
from app.services.pricing import get_unit_price, get_labour_hours
from app.services.takeoff import process_pages
from PIL import Image


# ---------------------------------------------------------------------------
# Pricing service
# ---------------------------------------------------------------------------

def test_get_unit_price_known():
    cost, unit = get_unit_price("duct")
    assert cost == 12.50
    assert unit == "linear_ft"


def test_get_unit_price_unknown():
    cost, unit = get_unit_price("unknown_item")
    assert cost == 0.0


def test_get_labour_hours():
    hrs = get_labour_hours("panel")
    assert hrs == 4.0


# ---------------------------------------------------------------------------
# Takeoff service (mock ML)
# ---------------------------------------------------------------------------

def test_process_pages_returns_detections():
    img = Image.new("RGB", (800, 600), color="white")
    detections, summary = process_pages([img])
    assert len(detections) > 0
    assert len(summary) > 0
    for item in summary:
        assert item.quantity > 0
        assert 0.0 <= item.confidence <= 1.0


# ---------------------------------------------------------------------------
# Project endpoints (requires auth)
# ---------------------------------------------------------------------------

def auth_header(user_id="user-test-1"):
    token = create_access_token(user_id)
    return {"Authorization": f"Bearer {token}"}


def test_create_project(client, mock_supabase):
    now = "2025-01-01T00:00:00+00:00"
    inserted = {
        "id": "proj-1", "user_id": "user-test-1", "name": "Test Project",
        "client_name": "Client A", "description": "", "trade": "hvac",
        "status": "draft", "created_at": now, "updated_at": now,
    }
    mock_supabase.table.return_value.insert.return_value.execute.return_value.data = [inserted]

    resp = client.post(
        "/api/v1/projects/",
        json={"name": "Test Project", "client_name": "Client A", "trade": "hvac"},
        headers=auth_header(),
    )
    assert resp.status_code == 201
    assert resp.json()["name"] == "Test Project"


def test_estimate_computes_correctly(client, mock_supabase):
    # Mock project lookup
    now = "2025-01-01T00:00:00+00:00"
    mock_supabase.table.return_value.select.return_value.eq.return_value.eq.return_value.single.return_value.execute.return_value.data = {
        "id": "proj-1", "user_id": "user-test-1", "name": "P", "client_name": "",
        "description": "", "trade": "hvac", "status": "draft", "created_at": now, "updated_at": now,
    }
    mock_supabase.table.return_value.delete.return_value.eq.return_value.execute.return_value = MagicMock()
    mock_supabase.table.return_value.insert.return_value.execute.return_value = MagicMock()
    mock_supabase.table.return_value.update.return_value.eq.return_value.execute.return_value = MagicMock()

    resp = client.post(
        "/api/v1/projects/proj-1/estimate",
        json={
            "items": [{"label": "duct", "quantity": 10, "unit": "linear_ft", "confidence": 0.9}],
            "overhead_pct": 20,
            "hourly_rate": 80,
        },
        headers=auth_header(),
    )
    assert resp.status_code == 200
    data = resp.json()
    # 10 duct @ $12.50 = $125 material
    assert data["material_subtotal"] == 125.0
    # 10 * 0.5 hrs * $80 = $400 labour
    assert data["labor_subtotal"] == 400.0
    assert data["total"] == pytest.approx(125 + 400 + (125 + 400) * 0.20, rel=1e-3)
