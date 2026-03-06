"""Takeoff service: runs ML inference and aggregates detected quantities."""

from collections import defaultdict
from typing import List

from PIL import Image

from app.services.ml.model import run_inference
from app.schemas.project import DetectedObject, TakeoffItem

# Mapping: label → (unit, description)
LABEL_META = {
    "duct": ("linear_ft", "Ductwork"),
    "diffuser": ("each", "Diffuser/Supply Air"),
    "grille": ("each", "Return Air Grille"),
    "pipe": ("linear_ft", "Pipe"),
    "fitting": ("each", "Fitting/Elbow"),
    "wall": ("linear_ft", "Wall Segment"),
    "electrical_outlet": ("each", "Electrical Outlet"),
    "junction_box": ("each", "Junction Box"),
    "panel": ("each", "Electrical Panel"),
    "fixture": ("each", "Plumbing Fixture"),
}


def process_pages(images: List[Image.Image]) -> tuple[List[DetectedObject], List[TakeoffItem]]:
    """
    Run inference on each blueprint page and return:
    - raw detections (with bboxes, for UI overlay)
    - aggregated takeoff items (label, qty, unit)
    """
    all_detections: List[DetectedObject] = []
    counts: dict[str, list[float]] = defaultdict(list)

    for page_idx, img in enumerate(images):
        raw = run_inference(img, page=page_idx)
        for d in raw:
            all_detections.append(DetectedObject(**d))
            counts[d["label"]].append(d["confidence"])

    summary: List[TakeoffItem] = []
    for label, confidences in sorted(counts.items()):
        meta = LABEL_META.get(label, ("each", label))
        avg_conf = round(sum(confidences) / len(confidences), 2)
        summary.append(
            TakeoffItem(
                label=label,
                quantity=float(len(confidences)),
                unit=meta[0],
                confidence=avg_conf,
                notes=meta[1],
            )
        )

    return all_detections, summary
