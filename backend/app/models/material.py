from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base

class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    material_type = Column(String(20), nullable=False)  # RM, SF, FG
    category = Column(String(100))
    base_uom = Column(String(20), nullable=False)
    standard_cost = Column(Float, default=0.0)
    scrap_percent = Column(Float, default=0.0)
    lead_time_days = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    image_url = Column(String(500))
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    bom_header = relationship("BOMHeader", back_populates="product", uselist=False, cascade="all, delete-orphan")