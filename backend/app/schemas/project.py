"""Pydantic schemas for projects."""

from typing import Optional, List
from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    client_name: str = ""
    description: str = ""
    trade: str = "hvac"  # hvac | electrical | plumbing


class ProjectResponse(BaseModel):
    id: str
    user_id: str
    name: str
    client_name: str
    description: str
    trade: str
    status: str  # draft | processing | complete
    created_at: str
    updated_at: str


class BlueprintPage(BaseModel):
    page_number: int
    image_url: str
    width: int
    height: int


class UploadResponse(BaseModel):
    project_id: str
    pages: List[BlueprintPage]
    message: str


class DetectedObject(BaseModel):
    id: str
    label: str
    confidence: float
    bbox: List[float]  # [x1, y1, x2, y2] normalised 0-1
    page: int


class TakeoffItem(BaseModel):
    label: str
    quantity: float
    unit: str
    confidence: float
    notes: str = ""


class TakeoffResponse(BaseModel):
    project_id: str
    detections: List[DetectedObject]
    summary: List[TakeoffItem]


class TakeoffOverride(BaseModel):
    items: List[TakeoffItem]


class MaterialLine(BaseModel):
    label: str
    quantity: float
    unit: str
    unit_cost: float
    total_cost: float


class LaborLine(BaseModel):
    label: str
    quantity: float
    hours_per_unit: float
    total_hours: float
    hourly_rate: float
    total_cost: float


class EstimateResponse(BaseModel):
    project_id: str
    materials: List[MaterialLine]
    labor: List[LaborLine]
    material_subtotal: float
    labor_subtotal: float
    overhead_pct: float
    overhead_amount: float
    total: float


class EstimateRequest(BaseModel):
    items: List[TakeoffItem]
    overhead_pct: float = 20.0
    hourly_rate: float = 85.0


class ProposalResponse(BaseModel):
    project_id: str
    pdf_url: str
    summary_text: str
