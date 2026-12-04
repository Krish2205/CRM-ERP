from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class InventoryAdjustRequest(BaseModel):
    material_id: int
    transaction_type: str = Field(..., pattern="^(IN|OUT|RESERVE|RELEASE|ADJUST)$")
    quantity: float = Field(..., gt=0)
    reorder_level: Optional[float] = Field(None, ge=0)
    warehouse_location: Optional[str] = None
    reference_type: Optional[str] = "MANUAL"
    reference_id: Optional[int] = None
    notes: Optional[str] = None


class InventoryItemResponse(BaseModel):
    id: int
    material_id: int
    material_code: str
    material_name: Optional[str] = None
    material_type: str
    base_uom: str
    quantity_available: float
    quantity_reserved: float
    free_stock: float
    reorder_level: float
    is_low_stock: bool
    warehouse_location: Optional[str] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PurchaseOrderItemCreate(BaseModel):
    material_id: int
    quantity: float = Field(..., gt=0)
    unit_cost: float = Field(0.0, ge=0)


class PurchaseOrderCreate(BaseModel):
    supplier_name: str = "Default Supplier"
    notes: Optional[str] = None
    items: List[PurchaseOrderItemCreate]


class PurchaseOrderItemResponse(BaseModel):
    id: int
    material_id: int
    material_code: str = ""
    material_name: Optional[str] = None
    quantity: float
    unit_cost: float

    class Config:
        from_attributes = True


class PurchaseOrderResponse(BaseModel):
    id: int
    po_number: str
    supplier_name: str
    status: str
    notes: Optional[str] = None
    created_at: datetime
    received_at: Optional[datetime] = None
    items: List[PurchaseOrderItemResponse] = []

    class Config:
        from_attributes = True


class InventoryTransactionResponse(BaseModel):
    id: int
    material_id: int
    material_code: str
    material_name: Optional[str] = None
    transaction_type: str
    quantity: float
    reference_type: Optional[str] = None
    reference_id: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PurchaseOrderItemCreate(BaseModel):
    material_id: int
    quantity: float = Field(..., gt=0)
    unit_cost: float = Field(0.0, ge=0)


class PurchaseOrderCreate(BaseModel):
    supplier_name: str = "Default Supplier"
    notes: Optional[str] = None
    items: List[PurchaseOrderItemCreate]


class PurchaseOrderItemResponse(BaseModel):
    id: int
    material_id: int
    material_code: str = ""
    material_name: Optional[str] = None
    quantity: float
    unit_cost: float

    class Config:
        from_attributes = True


class PurchaseOrderResponse(BaseModel):
    id: int
    po_number: str
    supplier_name: str
    status: str
    notes: Optional[str] = None
    created_at: datetime
    received_at: Optional[datetime] = None
    items: List[PurchaseOrderItemResponse] = []

    class Config:
        from_attributes = True
