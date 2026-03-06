"""
Project CRUD and core workflow endpoints.

POST   /projects/                      – create project
GET    /projects/                      – list user's projects
GET    /projects/{id}                  – get project
DELETE /projects/{id}                  – delete project
POST   /projects/{id}/upload           – upload blueprint PDF
POST   /projects/{id}/takeoff          – run AI takeoff
POST   /projects/{id}/estimate         – compute cost estimate
POST   /projects/{id}/proposal         – generate PDF proposal
"""

import io
import uuid
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.api.dependencies import get_current_user_id
from app.core.database import get_supabase
from app.schemas.project import (
    EstimateRequest,
    EstimateResponse,
    LaborLine,
    MaterialLine,
    ProjectCreate,
    ProjectResponse,
    ProposalResponse,
    TakeoffOverride,
    TakeoffResponse,
    UploadResponse,
    BlueprintPage,
)
from app.services.pricing import get_labour_hours, get_unit_price
from app.services.proposal import create_proposal
from app.services.storage import upload_bytes
from app.services.takeoff import process_pages
from loguru import logger
from PIL import Image

# Optional pdf2image import (may not be installed in dev)
try:
    from pdf2image import convert_from_bytes

    PDF2IMAGE_AVAILABLE = True
except ImportError:
    PDF2IMAGE_AVAILABLE = False

router = APIRouter(prefix="/projects", tags=["projects"])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_project_or_404(project_id: str, user_id: str) -> dict:
    db = get_supabase()
    result = (
        db.table("projects")
        .select("*")
        .eq("id", project_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Project not found")
    return result.data


# ---------------------------------------------------------------------------
# CRUD
# ---------------------------------------------------------------------------


@router.post("/", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(body: ProjectCreate, user_id: str = Depends(get_current_user_id)):
    db = get_supabase()
    project_id = str(uuid.uuid4())
    now = _now()
    row = {
        "id": project_id,
        "user_id": user_id,
        "name": body.name,
        "client_name": body.client_name,
        "description": body.description,
        "trade": body.trade,
        "status": "draft",
        "created_at": now,
        "updated_at": now,
    }
    db.table("projects").insert(row).execute()
    return ProjectResponse(**row)


@router.get("/", response_model=List[ProjectResponse])
def list_projects(user_id: str = Depends(get_current_user_id)):
    db = get_supabase()
    result = (
        db.table("projects")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return [ProjectResponse(**r) for r in result.data]


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: str, user_id: str = Depends(get_current_user_id)):
    return _get_project_or_404(project_id, user_id)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, user_id: str = Depends(get_current_user_id)):
    _get_project_or_404(project_id, user_id)
    db = get_supabase()
    db.table("projects").delete().eq("id", project_id).execute()


# ---------------------------------------------------------------------------
# Blueprint upload
# ---------------------------------------------------------------------------


@router.post("/{project_id}/upload", response_model=UploadResponse)
async def upload_blueprint(
    project_id: str,
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user_id),
):
    _get_project_or_404(project_id, user_id)

    if file.content_type not in ("application/pdf", "image/png", "image/jpeg"):
        raise HTTPException(status_code=400, detail="Only PDF, PNG, or JPEG files are accepted")

    content = await file.read()
    pages: List[BlueprintPage] = []

    if file.content_type == "application/pdf":
        if not PDF2IMAGE_AVAILABLE:
            raise HTTPException(
                status_code=501,
                detail="pdf2image not installed. Upload PNG/JPEG instead.",
            )
        pil_images = convert_from_bytes(content, dpi=150)
    else:
        pil_images = [Image.open(io.BytesIO(content))]

    for idx, img in enumerate(pil_images):
        # Convert to PNG bytes
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        png_bytes = buf.getvalue()

        key = f"blueprints/{project_id}/page_{idx}.png"
        url = upload_bytes(png_bytes, key, content_type="image/png")
        pages.append(BlueprintPage(page_number=idx, image_url=url, width=img.width, height=img.height))

    # Persist page metadata in DB
    db = get_supabase()
    now = _now()
    db.table("blueprint_pages").delete().eq("project_id", project_id).execute()
    db.table("blueprint_pages").insert(
        [
            {
                "id": str(uuid.uuid4()),
                "project_id": project_id,
                "page_number": p.page_number,
                "image_url": p.image_url,
                "width": p.width,
                "height": p.height,
                "created_at": now,
            }
            for p in pages
        ]
    ).execute()
    db.table("projects").update({"status": "processing", "updated_at": now}).eq(
        "id", project_id
    ).execute()

    logger.info(f"Uploaded {len(pages)} page(s) for project {project_id}")
    return UploadResponse(project_id=project_id, pages=pages, message=f"Uploaded {len(pages)} page(s)")


# ---------------------------------------------------------------------------
# AI takeoff
# ---------------------------------------------------------------------------


@router.post("/{project_id}/takeoff", response_model=TakeoffResponse)
def run_takeoff(project_id: str, user_id: str = Depends(get_current_user_id)):
    _get_project_or_404(project_id, user_id)

    db = get_supabase()
    pages_result = (
        db.table("blueprint_pages")
        .select("*")
        .eq("project_id", project_id)
        .order("page_number")
        .execute()
    )
    if not pages_result.data:
        raise HTTPException(status_code=400, detail="No blueprint pages found. Upload a blueprint first.")

    # Download images and run inference
    import httpx

    pil_images = []
    for page in pages_result.data:
        try:
            resp = httpx.get(page["image_url"], timeout=30)
            resp.raise_for_status()
            img = Image.open(io.BytesIO(resp.content))
            pil_images.append(img)
        except Exception as e:
            logger.warning(f"Could not fetch page {page['page_number']}: {e}")
            # Create blank placeholder so page count stays consistent
            pil_images.append(Image.new("RGB", (800, 600), color="white"))

    detections, summary = process_pages(pil_images)

    # Persist takeoff results
    now = _now()
    db.table("takeoff_results").delete().eq("project_id", project_id).execute()
    db.table("takeoff_results").insert(
        {
            "id": str(uuid.uuid4()),
            "project_id": project_id,
            "detections": [d.model_dump() for d in detections],
            "summary": [s.model_dump() for s in summary],
            "created_at": now,
        }
    ).execute()
    db.table("projects").update({"status": "complete", "updated_at": now}).eq(
        "id", project_id
    ).execute()

    return TakeoffResponse(project_id=project_id, detections=detections, summary=summary)


# ---------------------------------------------------------------------------
# Estimate (pricing + labour)
# ---------------------------------------------------------------------------


@router.post("/{project_id}/estimate", response_model=EstimateResponse)
def compute_estimate(
    project_id: str,
    body: EstimateRequest,
    user_id: str = Depends(get_current_user_id),
):
    _get_project_or_404(project_id, user_id)

    materials: List[MaterialLine] = []
    labor: List[LaborLine] = []

    for item in body.items:
        unit_cost, unit = get_unit_price(item.label)
        total_mat = round(unit_cost * item.quantity, 2)
        materials.append(
            MaterialLine(
                label=item.label,
                quantity=item.quantity,
                unit=unit,
                unit_cost=unit_cost,
                total_cost=total_mat,
            )
        )

        hrs_per = get_labour_hours(item.label)
        total_hrs = round(hrs_per * item.quantity, 2)
        total_lab = round(total_hrs * body.hourly_rate, 2)
        labor.append(
            LaborLine(
                label=item.label,
                quantity=item.quantity,
                hours_per_unit=hrs_per,
                total_hours=total_hrs,
                hourly_rate=body.hourly_rate,
                total_cost=total_lab,
            )
        )

    mat_sub = round(sum(m.total_cost for m in materials), 2)
    lab_sub = round(sum(l.total_cost for l in labor), 2)
    overhead = round((mat_sub + lab_sub) * body.overhead_pct / 100, 2)
    total = round(mat_sub + lab_sub + overhead, 2)

    # Persist estimate
    db = get_supabase()
    now = _now()
    db.table("estimates").delete().eq("project_id", project_id).execute()
    db.table("estimates").insert(
        {
            "id": str(uuid.uuid4()),
            "project_id": project_id,
            "materials": [m.model_dump() for m in materials],
            "labor": [l.model_dump() for l in labor],
            "material_subtotal": mat_sub,
            "labor_subtotal": lab_sub,
            "overhead_pct": body.overhead_pct,
            "overhead_amount": overhead,
            "total": total,
            "created_at": now,
        }
    ).execute()

    return EstimateResponse(
        project_id=project_id,
        materials=materials,
        labor=labor,
        material_subtotal=mat_sub,
        labor_subtotal=lab_sub,
        overhead_pct=body.overhead_pct,
        overhead_amount=overhead,
        total=total,
    )


# ---------------------------------------------------------------------------
# Proposal generation
# ---------------------------------------------------------------------------


@router.post("/{project_id}/proposal", response_model=ProposalResponse)
def generate_proposal(project_id: str, user_id: str = Depends(get_current_user_id)):
    project = _get_project_or_404(project_id, user_id)

    db = get_supabase()
    est_result = (
        db.table("estimates")
        .select("*")
        .eq("project_id", project_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not est_result.data:
        raise HTTPException(status_code=400, detail="Run /estimate before generating a proposal")

    est_data = est_result.data[0]
    estimate = EstimateResponse(
        project_id=project_id,
        materials=[MaterialLine(**m) for m in est_data["materials"]],
        labor=[LaborLine(**l) for l in est_data["labor"]],
        material_subtotal=est_data["material_subtotal"],
        labor_subtotal=est_data["labor_subtotal"],
        overhead_pct=est_data["overhead_pct"],
        overhead_amount=est_data["overhead_amount"],
        total=est_data["total"],
    )

    pdf_url, summary_text = create_proposal(
        project_id=project_id,
        project_name=project["name"],
        client_name=project.get("client_name", ""),
        estimate=estimate,
    )

    # Save proposal record
    now = _now()
    db.table("proposals").insert(
        {
            "id": str(uuid.uuid4()),
            "project_id": project_id,
            "pdf_url": pdf_url,
            "summary_text": summary_text,
            "created_at": now,
        }
    ).execute()

    return ProposalResponse(project_id=project_id, pdf_url=pdf_url, summary_text=summary_text)
