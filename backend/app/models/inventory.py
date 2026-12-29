import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class InventoryItem(Base):
    """Tracks live stock levels for each Material."""
    __tablename__ = "inventory_items"

    id = Column(Integer, primary_key=True, index=True)
    material_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    quantity_available = Column(Float, nullable=False, default=0.0)
    quantity_reserved = Column(Float, nullable=False, default=0.0)
    reorder_level = Column(Float, nullable=False, default=0.0)
    warehouse_location = Column(String(100), nullable=True)

    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    material = relationship("Material", lazy="joined")


class InventoryTransaction(Base):
    """Audit log of all stock movements (IN, OUT, RESERVE, RELEASE, ADJUST)."""
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    material_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_type = Column(String(20), nullable=False)  # IN, OUT, RESERVE, RELEASE, ADJUST
    quantity = Column(Float, nullable=False)
    reference_type = Column(String(50), nullable=True)  # PURCHASE_ORDER, SALES_ORDER, MANUAL
    reference_id = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=func.now(), nullable=False)

    material = relationship("Material", lazy="joined")


class PurchaseOrder(Base):
    """Purchase Order for replenishing low-stock materials."""
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(50), unique=True, nullable=False, index=True)
    supplier_name = Column(String(200), nullable=False, default="Default Supplier")
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=True)
    requisition_id = Column(Integer, ForeignKey("purchase_requisitions.id"), nullable=True, unique=True)
    status = Column(String(30), nullable=False, default="DRAFT")  # DRAFT, ORDERED, RECEIVED, CANCELLED
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=func.now(), nullable=False)
    received_at = Column(DateTime, nullable=True)

    items = relationship("PurchaseOrderItem", back_populates="purchase_order", cascade="all, delete-orphan", lazy="joined")


class PurchaseOrderItem(Base):
    __tablename__ = "purchase_order_items"

    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
    material_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Float, nullable=False)
    unit_cost = Column(Float, nullable=False, default=0.0)

    purchase_order = relationship("PurchaseOrder", back_populates="items")
    material = relationship("Material", lazy="joined")
