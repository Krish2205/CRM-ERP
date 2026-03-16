from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.db.base import Base

class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    material_type = Column(String(10), nullable=False, index=True)
    category = Column(String(100), nullable=True)
    base_uom = Column(String(20), nullable=False)
    standard_cost = Column(Float, nullable=False, default=0)
    scrap_percent = Column(Float, nullable=True, default=0)
    lead_time_days = Column(Integer, nullable=True, default=0)
    image_url = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_configurable = Column(Boolean, default=False, nullable=False)  # Can this product be configured?
    
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    def __repr__(self):
        return f"<Material(code='{self.code}', name='{self.name}', type='{self.material_type}')>"