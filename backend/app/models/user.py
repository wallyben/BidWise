"""
SQLAlchemy ORM model for users.
"""
import uuid
from datetime import datetime

from sqlalchemy import Column, String, Boolean, DateTime, Text, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=True)  # Nullable for OAuth users
    full_name = Column(String(255), nullable=True)
    company_name = Column(String(255), nullable=True)
    trade_type = Column(
        Enum("hvac", "electrical", "plumbing", "general", name="trade_type_enum"),
        nullable=True,
    )

    # Subscription
    subscription_tier = Column(
        Enum("free", "starter", "pro", "agency", name="subscription_tier_enum"),
        default="free",
        nullable=False,
    )
    stripe_customer_id = Column(String(255), nullable=True, unique=True)
    stripe_subscription_id = Column(String(255), nullable=True, unique=True)
    subscription_active = Column(Boolean, default=False)

    # Labor settings (stored as JSON string, simple approach)
    labor_rate_per_hour = Column(String(10), default="75.00")  # USD
    default_markup_percent = Column(String(10), default="20.00")

    # Auth
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    oauth_provider = Column(String(50), nullable=True)  # "google", None
    oauth_id = Column(String(255), nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
