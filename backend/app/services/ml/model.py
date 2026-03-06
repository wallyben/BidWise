"""
YOLO inference service for blueprint object detection.

TODO: Replace mock_detect() with actual YOLO inference once model is trained.
      Train on annotated blueprint datasets using ultralytics YOLOv8.
"""
import logging
import random
from typing import List, Dict, Any
from pathlib import Path

logger = logging.getLogger(__name__)

# Detection classes for HVAC/Electrical/Plumbing blueprints
DETECTION_CLASSES = {
    "hvac": [
        "duct_rectangular",
        "duct_round",
        "diffuser",
        "grille",
        "air_handler",
        "exhaust_fan",
        "thermostat",
        "damper",
    ],
    "electrical": [
        "outlet",
        "switch",
        "light_fixture",
        "panel",
        "conduit",
        "junction_box",
        "circuit_breaker",
    ],
    "plumbing": [
        "pipe_2inch",
        "pipe_4inch",
        "fitting_elbow",
        "fitting_tee",
        "valve",
        "fixture_sink",
        "fixture_toilet",
        "water_heater",
    ],
    "general": [
        "door",
        "window",
        "wall",
        "room",
        "staircase",
    ],
}

# Labor hours per unit for each item class (used in estimation)
LABOR_HOURS = {
    "duct_rectangular": 1.5,
    "duct_round": 0.75,
    "diffuser": 0.5,
    "grille": 0.5,
    "air_handler": 8.0,
    "exhaust_fan": 2.0,
    "thermostat": 1.0,
    "damper": 1.5,
    "outlet": 1.0,
    "switch": 0.75,
    "light_fixture": 1.5,
    "panel": 12.0,
    "conduit": 0.25,  # per linear foot
    "junction_box": 0.5,
    "circuit_breaker": 0.5,
    "pipe_2inch": 0.3,  # per linear foot
    "pipe_4inch": 0.5,  # per linear foot
    "fitting_elbow": 0.5,
    "fitting_tee": 0.75,
    "valve": 1.5,
    "fixture_sink": 4.0,
    "fixture_toilet": 3.0,
    "water_heater": 6.0,
    "door": 0.0,
    "window": 0.0,
    "wall": 0.0,
    "room": 0.0,
    "staircase": 0.0,
}


def mock_detect(image_path: str, trade_type: str = "hvac") -> List[Dict[str, Any]]:
    """
    Simulate YOLO object detection on a blueprint image.
    Returns a list of detection dictionaries.

    TODO: Replace with actual YOLO inference:
        from ultralytics import YOLO
        model = YOLO("models/bidwise_yolov8.pt")
        results = model(image_path)
        return parse_yolo_results(results)
    """
    classes = DETECTION_CLASSES.get(trade_type, DETECTION_CLASSES["hvac"])
    detections = []
    random.seed(hash(image_path))  # Deterministic per image for reproducibility

    num_detections = random.randint(5, 20)
    for _ in range(num_detections):
        cls = random.choice(classes)
        x1 = random.uniform(0.05, 0.7)
        y1 = random.uniform(0.05, 0.7)
        x2 = x1 + random.uniform(0.05, 0.2)
        y2 = y1 + random.uniform(0.05, 0.2)
        confidence = random.uniform(0.65, 0.97)

        detections.append({
            "class": cls,
            "confidence": round(confidence, 3),
            "bbox": {
                "x1": round(x1, 4),
                "y1": round(y1, 4),
                "x2": round(min(x2, 0.99), 4),
                "y2": round(min(y2, 0.99), 4),
            },
        })

    logger.info("Mock detection on %s: found %d objects", image_path, len(detections))
    return detections


def run_inference(image_url: str, trade_type: str = "hvac") -> List[Dict[str, Any]]:
    """
    Main entry point for blueprint inference.
    Currently uses mock detection; swap with real model when ready.
    """
    # TODO: Download image from URL if needed, run actual YOLO model
    return mock_detect(image_url, trade_type)


def aggregate_detections(
    all_page_detections: List[List[Dict[str, Any]]],
    min_confidence: float = 0.5,
) -> Dict[str, Dict[str, Any]]:
    """
    Aggregate per-page detections into per-class totals.
    Returns: { class_name: { count, avg_confidence, pages } }
    """
    aggregated: Dict[str, Dict[str, Any]] = {}

    for page_idx, detections in enumerate(all_page_detections):
        page_num = page_idx + 1
        for det in detections:
            if det["confidence"] < min_confidence:
                continue
            cls = det["class"]
            if cls not in aggregated:
                aggregated[cls] = {
                    "count": 0,
                    "confidences": [],
                    "pages": [],
                    "bboxes": [],
                }
            aggregated[cls]["count"] += 1
            aggregated[cls]["confidences"].append(det["confidence"])
            if page_num not in aggregated[cls]["pages"]:
                aggregated[cls]["pages"].append(page_num)
            aggregated[cls]["bboxes"].append(det["bbox"])

    # Compute average confidence
    result = {}
    for cls, data in aggregated.items():
        result[cls] = {
            "count": data["count"],
            "avg_confidence": round(sum(data["confidences"]) / len(data["confidences"]), 3),
            "pages": data["pages"],
        }

    return result
