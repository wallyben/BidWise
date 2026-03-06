"""
Pydantic schemas for project endpoints.
"""
from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    trade_type: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    trade_type: Optional[str] = None
    markup_percent: Optional[float] = None


class PageResponse(BaseModel):
    id: str
    page_number: int
    image_url: str
    thumbnail_url: Optional[str]
    detection_results: Optional[Any]

    class Config:
        from_attributes = True


class TakeoffItemResponse(BaseModel):
    id: str
    item_class: str
    description: Optional[str]
    quantity: float
    unit: str
    ai_detected_quantity: Optional[float]
    confidence_avg: Optional[float]
    is_manually_overridden: bool
    unit_material_cost: Optional[float]
    total_material_cost: Optional[float]
    labor_hours_per_unit: Optional[float]
    total_labor_hours: Optional[float]
    total_labor_cost: Optional[float]
    page_numbers: Optional[List[int]]

    class Config:
        from_attributes = True


class TakeoffItemUpdate(BaseModel):
    quantity: Optional[float] = None
    unit_material_cost: Optional[float] = None
    labor_hours_per_unit: Optional[float] = None
    description: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    client_name: Optional[str]
    client_email: Optional[str]
    address: Optional[str]
    description: Optional[str]
    trade_type: Optional[str]
    status: str
    page_count: int
    material_total: Optional[float]
    labor_total: Optional[float]
    markup_percent: float
    grand_total: Optional[float]
    proposal_pdf_url: Optional[str]
    original_pdf_url: Optional[str]
    created_at: str
    updated_at: str
    pages: List[PageResponse] = []
    takeoff_items: List[TakeoffItemResponse] = []

    class Config:
        from_attributes = True


class EstimateRequest(BaseModel):
    markup_percent: Optional[float] = None  # Override project default
    labor_rate_per_hour: Optional[float] = None  # Override user default


class EstimateResponse(BaseModel):
    project_id: str
    line_items: List[TakeoffItemResponse]
    material_subtotal: float
    labor_subtotal: float
    subtotal: float
    markup_percent: float
    markup_amount: float
    grand_total: float
