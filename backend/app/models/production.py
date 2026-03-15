from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, Date
from sqlalchemy.sql import func
from app.db.base import Base

class ProductionOrder(Base):
    """Production Orders"""
    __tablename__ = "production_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, nullable=False, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    order_qty = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    
    status = Column(String(50), default="Planned")
    priority = Column(String(20), default="Medium")
    
    planned_start_date = Column(Date, nullable=True)
    planned_end_date = Column(Date, nullable=True)
    actual_start_date = Column(Date, nullable=True)
    actual_end_date = Column(Date, nullable=True)
    
    notes = Column(Text, nullable=True)
    
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    created_by = Column(Integer, nullable=True)

    # NO relationships to avoid conflicts
    
    def __repr__(self):
        return f"<ProductionOrder(number='{self.order_number}', status='{self.status}')>"


class WIPInventory(Base):
    """Work-in-Progress Inventory"""
    __tablename__ = "wip_inventory"

    id = Column(Integer, primary_key=True, index=True)
    production_order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=False)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    
    location = Column(String(100), nullable=True)
    
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())

    # NO relationships to avoid conflicts
    
    def __repr__(self):
        return f"<WIPInventory(material_id={self.material_id}, qty={self.quantity})>"