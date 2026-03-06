"""
Project management endpoints: CRUD, blueprint upload, takeoff, estimate, proposal.
"""
import io
import logging
from datetime import datetime
from typing import Any, List
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, BackgroundTasks, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.project import Project, ProjectPage, TakeoffItem
from app.models.user import User
from app.schemas.project import (
    EstimateRequest,
    EstimateResponse,
    ProjectCreate,
    ProjectResponse,
    ProjectUpdate,
    TakeoffItemResponse,
    TakeoffItemUpdate,
)
from app.services import storage
from app.services.takeoff import run_takeoff
from app.services.pricing import get_unit_cost
from app.services.ml.model import LABOR_HOURS

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/projects", tags=["Projects"])

MAX_PDF_SIZE_MB = 50
ALLOWED_CONTENT_TYPES = {"application/pdf"}


def _project_to_response(project: Project) -> ProjectResponse:
    return ProjectResponse(
        id=str(project.id),
        name=project.name,
        client_name=project.client_name,
        client_email=project.client_email,
        address=project.address,
        description=project.description,
        trade_type=project.trade_type,
        status=project.status,
        page_count=project.page_count,
        material_total=project.material_total,
        labor_total=project.labor_total,
        markup_percent=project.markup_percent,
        grand_total=project.grand_total,
        proposal_pdf_url=project.proposal_pdf_url,
        original_pdf_url=project.original_pdf_url,
        created_at=project.created_at.isoformat(),
        updated_at=project.updated_at.isoformat(),
        pages=[
            {
                "id": str(p.id),
                "page_number": p.page_number,
                "image_url": p.image_url,
                "thumbnail_url": p.thumbnail_url,
                "detection_results": p.detection_results,
            }
            for p in project.pages
        ],
        takeoff_items=[
            {
                "id": str(t.id),
                "item_class": t.item_class,
                "description": t.description,
                "quantity": t.quantity,
                "unit": t.unit,
                "ai_detected_quantity": t.ai_detected_quantity,
                "confidence_avg": t.confidence_avg,
                "is_manually_overridden": t.is_manually_overridden,
                "unit_material_cost": t.unit_material_cost,
                "total_material_cost": t.total_material_cost,
                "labor_hours_per_unit": t.labor_hours_per_unit,
                "total_labor_hours": t.total_labor_hours,
                "total_labor_cost": t.total_labor_cost,
                "page_numbers": t.page_numbers,
            }
            for t in project.takeoff_items
        ],
    )


# ─── CRUD ────────────────────────────────────────────────────────────────────

@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Create a new empty project."""
    project = Project(
        owner_id=current_user.id,
        name=payload.name,
        client_name=payload.client_name,
        client_email=payload.client_email,
        address=payload.address,
        description=payload.description,
        trade_type=payload.trade_type or current_user.trade_type,
        markup_percent=float(current_user.default_markup_percent),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _project_to_response(project)


@router.get("", response_model=List[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Return all projects for the current user."""
    projects = (
        db.query(Project)
        .filter(Project.owner_id == current_user.id)
        .order_by(Project.updated_at.desc())
        .all()
    )
    return [_project_to_response(p) for p in projects]


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Return a single project."""
    project = _get_owned_project(project_id, current_user, db)
    return _project_to_response(project)


@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    project = _get_owned_project(project_id, current_user, db)
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(project, field, value)
    project.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(project)
    return _project_to_response(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    project = _get_owned_project(project_id, current_user, db)
    db.delete(project)
    db.commit()


@router.post("/{project_id}/duplicate", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def duplicate_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Clone a project (metadata + takeoff items only, no PDF)."""
    original = _get_owned_project(project_id, current_user, db)
    clone = Project(
        owner_id=current_user.id,
        name=f"Copy of {original.name}",
        client_name=original.client_name,
        client_email=original.client_email,
        address=original.address,
        description=original.description,
        trade_type=original.trade_type,
        markup_percent=original.markup_percent,
        status="draft",
    )
    db.add(clone)
    db.flush()

    for item in original.takeoff_items:
        new_item = TakeoffItem(
            project_id=clone.id,
            item_class=item.item_class,
            description=item.description,
            quantity=item.quantity,
            unit=item.unit,
            unit_material_cost=item.unit_material_cost,
            total_material_cost=item.total_material_cost,
            labor_hours_per_unit=item.labor_hours_per_unit,
            total_labor_hours=item.total_labor_hours,
        )
        db.add(new_item)

    db.commit()
    db.refresh(clone)
    return _project_to_response(clone)


# ─── BLUEPRINT UPLOAD ────────────────────────────────────────────────────────

@router.post("/{project_id}/upload", response_model=ProjectResponse)
async def upload_blueprint(
    project_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Upload a PDF blueprint, convert each page to a PNG, store in S3,
    and create ProjectPage records.
    """
    project = _get_owned_project(project_id, current_user, db)

    # Validate file type
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF files are supported.",
        )

    # Read file
    file_bytes = await file.read()
    size_mb = len(file_bytes) / (1024 * 1024)
    if size_mb > MAX_PDF_SIZE_MB:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {MAX_PDF_SIZE_MB}MB.",
        )

    # Upload original PDF
    pdf_url = storage.upload_file(file_bytes, f"{project_id}.pdf", "application/pdf")
    project.original_pdf_url = pdf_url

    # Convert PDF pages to images
    images = _pdf_to_images(file_bytes)
    project.page_count = len(images)

    # Delete existing pages (re-upload scenario)
    db.query(ProjectPage).filter(ProjectPage.project_id == project.id).delete()

    for idx, img_bytes in enumerate(images):
        img_url = storage.upload_file(
            img_bytes, f"{project_id}_page_{idx + 1}.png", "image/png"
        )
        page = ProjectPage(
            project_id=project.id,
            page_number=idx + 1,
            image_url=img_url,
            thumbnail_url=img_url,  # Use same URL; generate thumb separately if needed
        )
        db.add(page)

    project.status = "processing"
    project.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(project)
    return _project_to_response(project)


def _pdf_to_images(pdf_bytes: bytes) -> List[bytes]:
    """Convert PDF pages to PNG image bytes using pdf2image."""
    try:
        from pdf2image import convert_from_bytes
        from PIL import Image

        pil_images = convert_from_bytes(pdf_bytes, dpi=150, fmt="png")
        results = []
        for img in pil_images:
            buf = io.BytesIO()
            img.save(buf, format="PNG", optimize=True)
            results.append(buf.getvalue())
        return results
    except ImportError:
        logger.warning("pdf2image not available; using mock single-page image")
        return [_mock_blueprint_png()]
    except Exception as exc:
        logger.error("PDF conversion failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not convert PDF: {exc}",
        )


def _mock_blueprint_png() -> bytes:
    """Return a minimal valid PNG for development when pdf2image is unavailable."""
    try:
        from PIL import Image, ImageDraw
        img = Image.new("RGB", (1200, 900), color=(255, 255, 255))
        draw = ImageDraw.Draw(img)
        draw.rectangle([100, 100, 1100, 800], outline=(0, 0, 0), width=3)
        draw.text((500, 420), "Mock Blueprint", fill=(100, 100, 100))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except ImportError:
        # Minimal 1x1 red PNG (fallback)
        return bytes([
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
            0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
            0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41,
            0x54, 0x08, 0xD7, 0x63, 0xF8, 0xCF, 0xC0, 0x00,
            0x00, 0x00, 0x02, 0x00, 0x01, 0xE2, 0x21, 0xBC,
            0x33, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E,
            0x44, 0xAE, 0x42, 0x60, 0x82,
        ])


# ─── AI TAKEOFF ──────────────────────────────────────────────────────────────

@router.post("/{project_id}/takeoff", response_model=ProjectResponse)
def trigger_takeoff(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Run YOLO inference on all blueprint pages and populate TakeoffItems."""
    project = _get_owned_project(project_id, current_user, db)
    if project.status == "draft":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a blueprint before running takeoff.",
        )
    run_takeoff(project, db)
    db.refresh(project)
    return _project_to_response(project)


@router.patch("/{project_id}/items/{item_id}", response_model=TakeoffItemResponse)
def update_takeoff_item(
    project_id: UUID,
    item_id: UUID,
    payload: TakeoffItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Manually override an AI-detected takeoff item quantity or cost."""
    _get_owned_project(project_id, current_user, db)
    item = db.query(TakeoffItem).filter(TakeoffItem.id == item_id).first()
    if not item or str(item.project_id) != str(project_id):
        raise HTTPException(status_code=404, detail="Takeoff item not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(item, field, value)

    # Recompute totals
    if payload.quantity is not None or payload.unit_material_cost is not None:
        item.total_material_cost = round(item.quantity * (item.unit_material_cost or 0), 2)
        item.total_labor_hours = round(item.quantity * (item.labor_hours_per_unit or 0), 2)
        item.is_manually_overridden = True

    db.commit()
    db.refresh(item)
    return TakeoffItemResponse(
        id=str(item.id),
        item_class=item.item_class,
        description=item.description,
        quantity=item.quantity,
        unit=item.unit,
        ai_detected_quantity=item.ai_detected_quantity,
        confidence_avg=item.confidence_avg,
        is_manually_overridden=item.is_manually_overridden,
        unit_material_cost=item.unit_material_cost,
        total_material_cost=item.total_material_cost,
        labor_hours_per_unit=item.labor_hours_per_unit,
        total_labor_hours=item.total_labor_hours,
        total_labor_cost=item.total_labor_cost,
        page_numbers=item.page_numbers,
    )


# ─── ESTIMATE ────────────────────────────────────────────────────────────────

@router.post("/{project_id}/estimate", response_model=EstimateResponse)
def generate_estimate(
    project_id: UUID,
    payload: EstimateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Calculate material + labor costs for all takeoff items.
    Applies markup and returns a full cost breakdown.
    """
    project = _get_owned_project(project_id, current_user, db)
    items = db.query(TakeoffItem).filter(TakeoffItem.project_id == project.id).all()

    if not items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No takeoff items found. Run takeoff first.",
        )

    labor_rate = payload.labor_rate_per_hour or float(current_user.labor_rate_per_hour)
    markup_pct = payload.markup_percent or project.markup_percent

    material_total = 0.0
    labor_total = 0.0
    item_responses = []

    for item in items:
        # Compute labor cost using user's rate
        labor_cost = round((item.total_labor_hours or 0) * labor_rate, 2)
        item.total_labor_cost = labor_cost
        material_total += item.total_material_cost or 0
        labor_total += labor_cost
        item_responses.append(
            TakeoffItemResponse(
                id=str(item.id),
                item_class=item.item_class,
                description=item.description,
                quantity=item.quantity,
                unit=item.unit,
                ai_detected_quantity=item.ai_detected_quantity,
                confidence_avg=item.confidence_avg,
                is_manually_overridden=item.is_manually_overridden,
                unit_material_cost=item.unit_material_cost,
                total_material_cost=item.total_material_cost,
                labor_hours_per_unit=item.labor_hours_per_unit,
                total_labor_hours=item.total_labor_hours,
                total_labor_cost=labor_cost,
                page_numbers=item.page_numbers,
            )
        )

    subtotal = material_total + labor_total
    markup_amount = round(subtotal * (markup_pct / 100), 2)
    grand_total = round(subtotal + markup_amount, 2)

    # Persist to project
    project.material_total = round(material_total, 2)
    project.labor_total = round(labor_total, 2)
    project.markup_percent = markup_pct
    project.grand_total = grand_total
    project.status = "estimated"
    project.updated_at = datetime.utcnow()
    db.commit()

    return EstimateResponse(
        project_id=str(project_id),
        line_items=item_responses,
        material_subtotal=round(material_total, 2),
        labor_subtotal=round(labor_total, 2),
        subtotal=round(subtotal, 2),
        markup_percent=markup_pct,
        markup_amount=markup_amount,
        grand_total=grand_total,
    )


# ─── PROPOSAL ────────────────────────────────────────────────────────────────

@router.post("/{project_id}/proposal")
def generate_proposal(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Generate a PDF proposal (with GPT-4 summary) and return as download."""
    from app.services.proposal import generate_proposal_text, generate_proposal_pdf

    project = _get_owned_project(project_id, current_user, db)
    if project.status not in ("estimated", "proposal_ready"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Generate an estimate before creating a proposal.",
        )

    items = db.query(TakeoffItem).filter(TakeoffItem.project_id == project.id).all()

    # Attach labor rate for PDF generation
    project._labor_rate = float(current_user.labor_rate_per_hour)

    # Generate text summary via GPT-4
    proposal_text = generate_proposal_text(project, items)
    project.proposal_text = proposal_text

    # Generate PDF
    pdf_bytes = generate_proposal_pdf(project, items, proposal_text)

    # Store PDF
    pdf_url = storage.upload_file(
        pdf_bytes, f"{project_id}_proposal.pdf", "application/pdf"
    )
    project.proposal_pdf_url = pdf_url
    project.status = "proposal_ready"
    project.updated_at = datetime.utcnow()
    db.commit()

    # Return PDF as streaming download
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{project.name}_proposal.pdf"'
        },
    )


# ─── HELPERS ─────────────────────────────────────────────────────────────────

def _get_owned_project(project_id: UUID, user: User, db: Session) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    if str(project.owner_id) != str(user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return project
