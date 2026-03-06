"""
Takeoff processing service: orchestrates YOLO inference, aggregation,
and storage of takeoff items.
"""
import logging
from typing import List
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.project import Project, ProjectPage, TakeoffItem
from app.services.ml.model import run_inference, aggregate_detections, LABOR_HOURS
from app.services.pricing import get_unit_cost

logger = logging.getLogger(__name__)


def run_takeoff(project: Project, db: Session) -> List[TakeoffItem]:
    """
    Run YOLO detection on all project pages, aggregate results, and
    persist TakeoffItem records.

    Steps:
    1. For each page, run inference on the image URL.
    2. Aggregate per-class counts across all pages.
    3. Create/update TakeoffItem records with AI quantities.
    4. Update project status to 'takeoff_ready'.
    """
    pages: List[ProjectPage] = (
        db.query(ProjectPage)
        .filter(ProjectPage.project_id == project.id)
        .order_by(ProjectPage.page_number)
        .all()
    )

    if not pages:
        logger.warning("No pages found for project %s", project.id)
        return []

    trade_type = project.trade_type or "hvac"

    # Step 1: Detect objects on each page
    all_detections = []
    for page in pages:
        logger.info("Running inference on page %d: %s", page.page_number, page.image_url)
        detections = run_inference(page.image_url, trade_type)
        page.detection_results = detections
        all_detections.append(detections)

    db.flush()

    # Step 2: Aggregate across pages
    aggregated = aggregate_detections(all_detections)

    # Step 3: Clear existing AI takeoff items and recreate
    db.query(TakeoffItem).filter(
        TakeoffItem.project_id == project.id,
        TakeoffItem.is_manually_overridden == False,
    ).delete()

    created_items = []
    for cls, data in aggregated.items():
        unit_material_cost = get_unit_cost(cls)
        labor_hrs_per_unit = LABOR_HOURS.get(cls, 0.5)
        quantity = float(data["count"])

        item = TakeoffItem(
            project_id=project.id,
            item_class=cls,
            description=cls.replace("_", " ").title(),
            quantity=quantity,
            unit="each",
            ai_detected_quantity=quantity,
            confidence_avg=data["avg_confidence"],
            is_manually_overridden=False,
            unit_material_cost=unit_material_cost,
            total_material_cost=round(quantity * unit_material_cost, 2),
            labor_hours_per_unit=labor_hrs_per_unit,
            total_labor_hours=round(quantity * labor_hrs_per_unit, 2),
            page_numbers=data["pages"],
        )
        db.add(item)
        created_items.append(item)

    # Step 4: Update project status
    project.status = "takeoff_ready"
    db.commit()

    logger.info(
        "Takeoff complete for project %s: %d item classes detected", project.id, len(created_items)
    )
    return created_items
