"""
SQLAlchemy ORM models for projects, pages, and takeoff items.
"""
import uuid
from datetime import datetime

from sqlalchemy import Column, String, Boolean, DateTime, Text, Float, Integer, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Project(Base):
    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)

    # Metadata
    name = Column(String(255), nullable=False)
    client_name = Column(String(255), nullable=True)
    client_email = Column(String(255), nullable=True)
    address = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    trade_type = Column(String(50), nullable=True)  # hvac, electrical, plumbing

    # Blueprint
    original_pdf_url = Column(Text, nullable=True)  # S3 URL
    page_count = Column(Integer, default=0)

    # Status tracking
    status = Column(
        String(50), default="draft"
    )  # draft | processing | takeoff_ready | estimated | proposal_ready

    # Financial summary (cached)
    material_total = Column(Float, nullable=True)
    labor_total = Column(Float, nullable=True)
    markup_percent = Column(Float, default=20.0)
    grand_total = Column(Float, nullable=True)

    # Proposal
    proposal_pdf_url = Column(Text, nullable=True)
    proposal_text = Column(Text, nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    owner = relationship("User", back_populates="projects")
    pages = relationship("ProjectPage", back_populates="project", cascade="all, delete-orphan")
    takeoff_items = relationship(
        "TakeoffItem", back_populates="project", cascade="all, delete-orphan"
    )


class ProjectPage(Base):
    __tablename__ = "project_pages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    page_number = Column(Integer, nullable=False)
    image_url = Column(Text, nullable=False)  # S3 URL of converted PNG
    thumbnail_url = Column(Text, nullable=True)

    # YOLO detection results stored as JSON
    detection_results = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="pages")


class TakeoffItem(Base):
    __tablename__ = "takeoff_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)

    # Item details
    item_class = Column(String(100), nullable=False)  # duct, diffuser, pipe, etc.
    description = Column(String(255), nullable=True)
    quantity = Column(Float, nullable=False)
    unit = Column(String(50), default="each")  # each, linear_ft, sq_ft

    # AI detection metadata
    ai_detected_quantity = Column(Float, nullable=True)
    confidence_avg = Column(Float, nullable=True)  # 0.0–1.0
    is_manually_overridden = Column(Boolean, default=False)

    # Pricing
    unit_material_cost = Column(Float, nullable=True)
    total_material_cost = Column(Float, nullable=True)
    labor_hours_per_unit = Column(Float, nullable=True)
    total_labor_hours = Column(Float, nullable=True)
    total_labor_cost = Column(Float, nullable=True)

    # Source info
    page_numbers = Column(JSON, nullable=True)  # List of page numbers where detected

    project = relationship("Project", back_populates="takeoff_items")
