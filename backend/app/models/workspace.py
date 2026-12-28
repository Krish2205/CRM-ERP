from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, JSON, String

from app.db.base import Base


class WorkspaceSettings(Base):
    """Configuration shared by one installed workspace."""

    __tablename__ = "workspace_settings"

    # A fixed primary key keeps the first iteration explicitly single-workspace.
    id = Column(Integer, primary_key=True, default=1)
    industry_profile = Column(String(100), nullable=False, default="general")
    currency_code = Column(String(3), nullable=False, default="INR")
    locale = Column(String(20), nullable=False, default="en-IN")
    timezone = Column(String(80), nullable=False, default="UTC")
    terminology = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
