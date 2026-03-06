"""
Pricing service — fetches material costs per unit.

Currently uses a mock price catalogue.
TODO: Replace with live supplier API calls (Ferguson, Grainger, etc.)
"""

from typing import Dict

# Mock price catalogue: label → (unit_cost_usd, unit)
MOCK_PRICES: Dict[str, tuple[float, str]] = {
    "duct": (12.50, "linear_ft"),
    "diffuser": (45.00, "each"),
    "grille": (38.00, "each"),
    "pipe": (8.75, "linear_ft"),
    "fitting": (22.00, "each"),
    "wall": (5.00, "linear_ft"),
    "electrical_outlet": (18.00, "each"),
    "junction_box": (14.50, "each"),
    "panel": (320.00, "each"),
    "fixture": (195.00, "each"),
}

# Hours per unit of work for labour estimation
LABOUR_HOURS: Dict[str, float] = {
    "duct": 0.5,
    "diffuser": 0.75,
    "grille": 0.5,
    "pipe": 0.4,
    "fitting": 0.6,
    "wall": 0.2,
    "electrical_outlet": 0.5,
    "junction_box": 0.75,
    "panel": 4.0,
    "fixture": 2.5,
}


def get_unit_price(label: str) -> tuple[float, str]:
    """Return (unit_cost, unit) for a given detection label."""
    return MOCK_PRICES.get(label, (0.0, "each"))


def get_labour_hours(label: str) -> float:
    """Return estimated labour hours per unit for a detection label."""
    return LABOUR_HOURS.get(label, 1.0)
