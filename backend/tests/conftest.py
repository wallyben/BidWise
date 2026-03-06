"""Test fixtures and configuration."""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def mock_supabase():
    """Mock Supabase so tests don't need a live database."""
    with patch("app.core.database.get_supabase") as mock_get:
        mock_db = MagicMock()
        mock_get.return_value = mock_db
        yield mock_db
