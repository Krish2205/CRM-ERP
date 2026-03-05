from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base

class ScrapConfiguration(Base):
    __tablename__ = "scrap_configurations"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    scrap_type = Column(String(100), nullable=False)
    process_stage = Column(String(100), nullable=False)
    scrap_percent = Column(Float, nullable=False)
    is_recoverable = Column(Boolean, default=False)
    regrind_material_id = Column(Integer, ForeignKey("materials.id"))
    recovery_rate = Column(Float, default=0.0)

    # Relationships
    bom = relationship("BOMHeader", back_populates="scrap_config")
    regrind_material = relationship("Material")


class ProductionOrder(Base):
    __tablename__ = "production_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(50), unique=True, nullable=False, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    status = Column(String(20), default="Planned")
    planned_start = Column(DateTime)
    actual_start = Column(DateTime)
    planned_end = Column(DateTime)
    actual_end = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    bom = relationship("BOMHeader")
    wip_items = relationship("WIPInventory", back_populates="production_order", cascade="all, delete-orphan")


class WIPInventory(Base):
    __tablename__ = "wip_inventory"

    id = Column(Integer, primary_key=True, index=True)
    production_order_id = Column(Integer, ForeignKey("production_orders.id"))
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    lot_number = Column(String(50), unique=True, nullable=False)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    stage = Column(String(50))
    status = Column(String(20), default="In-Process")
    location = Column(String(100))
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime)

    # Relationships
    material = relationship("Material")
    production_order = relationship("ProductionOrder", back_populates="wip_items")