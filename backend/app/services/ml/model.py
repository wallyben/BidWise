"""
YOLO inference wrapper for blueprint object detection.

TODO: Replace the mock implementation with actual YOLOv8 inference:

    from ultralytics import YOLO
    _model = YOLO("weights/bidwise_yolov8.pt")

    def run_inference(image: PIL.Image.Image) -> List[dict]:
        results = _model(image)
        ...
"""

import random
import uuid
from typing import List
from PIL import Image

# Detection classes the fine-tuned model will recognise
DETECTION_CLASSES = [
    "duct",
    "diffuser",
    "grille",
    "pipe",
    "fitting",
    "wall",
    "electrical_outlet",
    "junction_box",
    "panel",
    "fixture",
]


def run_inference(image: Image.Image, page: int = 0) -> List[dict]:
    """
    Mock YOLO inference.  Returns a list of detection dicts.

    Each dict:
        id          – unique detection id
        label       – class name
        confidence  – 0.0–1.0
        bbox        – [x1, y1, x2, y2] normalised to image size (0-1)
        page        – page index
    """
    # TODO: replace with actual YOLO inference
    w, h = image.size
    detections = []
    n = random.randint(8, 20)

    for _ in range(n):
        label = random.choice(DETECTION_CLASSES)
        x1 = random.uniform(0.0, 0.7)
        y1 = random.uniform(0.0, 0.7)
        x2 = min(x1 + random.uniform(0.05, 0.25), 1.0)
        y2 = min(y1 + random.uniform(0.05, 0.25), 1.0)
        detections.append(
            {
                "id": str(uuid.uuid4()),
                "label": label,
                "confidence": round(random.uniform(0.55, 0.99), 2),
                "bbox": [round(x1, 4), round(y1, 4), round(x2, 4), round(y2, 4)],
                "page": page,
            }
        )
    return detections
