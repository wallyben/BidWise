"""
Material pricing service.
Uses mock pricing data initially; replace with real supplier API (Ferguson, Grainger) calls.

TODO: Implement real supplier API integration:
  - Ferguson API: https://api.ferguson.com/v1/pricing
  - Grainger API: https://www.grainger.com/category/api-docs
"""
import logging
from typing import Dict, Optional

logger = logging.getLogger(__name__)

# Mock unit material costs (USD) per item class
MOCK_MATERIAL_COSTS: Dict[str, float] = {
    # HVAC
    "duct_rectangular": 45.00,   # per section (approx 4ft)
    "duct_round": 22.00,         # per section
    "diffuser": 35.00,           # each
    "grille": 28.00,             # each
    "air_handler": 1800.00,      # each
    "exhaust_fan": 120.00,       # each
    "thermostat": 95.00,         # each
    "damper": 65.00,             # each
    # Electrical
    "outlet": 12.00,             # each (duplex receptacle)
    "switch": 8.00,              # each
    "light_fixture": 75.00,      # each (standard fixture)
    "panel": 450.00,             # each (200A panel)
    "conduit": 2.50,             # per linear foot (1" EMT)
    "junction_box": 6.00,        # each
    "circuit_breaker": 18.00,    # each (20A single-pole)
    # Plumbing
    "pipe_2inch": 4.50,          # per linear foot
    "pipe_4inch": 9.00,          # per linear foot
    "fitting_elbow": 8.00,       # each
    "fitting_tee": 12.00,        # each
    "valve": 35.00,              # each
    "fixture_sink": 280.00,      # each
    "fixture_toilet": 320.00,    # each
    "water_heater": 850.00,      # each (50gal)
    # General (no material cost)
    "door": 0.0,
    "window": 0.0,
    "wall": 0.0,
    "room": 0.0,
    "staircase": 0.0,
}


def get_unit_cost(item_class: str, supplier: Optional[str] = None) -> float:
    """
    Return the unit material cost for an item class.
    Falls back to mock data when no real supplier is configured.

    Args:
        item_class: Detection class name (e.g. "duct_rectangular")
        supplier: Optional supplier name for live pricing (not yet implemented)

    Returns:
        Unit cost in USD
    """
    if supplier:
        # TODO: Call real supplier API
        # return fetch_supplier_price(item_class, supplier)
        logger.warning("Supplier API not implemented yet; using mock pricing.")

    cost = MOCK_MATERIAL_COSTS.get(item_class, 0.0)
    logger.debug("Unit cost for %s: $%.2f", item_class, cost)
    return cost


def calculate_material_costs(quantities: Dict[str, float]) -> Dict[str, Dict]:
    """
    Given a mapping of {item_class: quantity}, return per-item and total costs.

    Returns: {
        item_class: {
            quantity, unit_cost, total_cost
        }
    }
    """
    results = {}
    for item_class, qty in quantities.items():
        unit_cost = get_unit_cost(item_class)
        results[item_class] = {
            "quantity": qty,
            "unit_cost": unit_cost,
            "total_cost": round(qty * unit_cost, 2),
        }
    return results
