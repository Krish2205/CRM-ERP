from pydantic import BaseModel, Field, validator
from typing import List, Optional
from datetime import datetime
from app.models.bom_item import ItemType  # Import from models to ensure consistency


# ==================== BOMItem Schemas ====================

class BOMItemBase(BaseModel):
    """Base schema for BOM items"""
    item_type: ItemType
    quantity: float = Field(default=1.0, gt=0)
    sequence: int = Field(default=0, ge=0)
    is_optional: bool = False
    notes: Optional[str] = None


class BOMItemAssemblyCreate(BOMItemBase):
    """Create an assembly item"""
    item_type: ItemType = ItemType.ASSEMBLY
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    characteristic_id: Optional[int] = None
    characteristic_is_optional: bool = False
    parent_id: Optional[int] = None


class BOMItemComponentCreate(BOMItemBase):
    """Create a component item"""
    item_type: ItemType = ItemType.COMPONENT
    material_id: int
    characteristic_id: Optional[int] = None
    characteristic_is_optional: bool = False
    parent_id: Optional[int] = None

    @validator('material_id')
    def validate_material_id(cls, v):
        if not v:
            raise ValueError('Material ID is required for components')
        return v


class BOMItemUpdate(BaseModel):
    """Update a BOM item"""
    name: Optional[str] = None
    description: Optional[str] = None
    quantity: Optional[float] = None
    is_optional: Optional[bool] = None
    notes: Optional[str] = None
    sequence: Optional[int] = None
    characteristic_id: Optional[int] = None
    characteristic_is_optional: Optional[bool] = None


class BOMItemResponse(BOMItemBase):
    """Response for BOM item"""
    id: int
    bom_id: int
    parent_id: Optional[int] = None
    item_type: ItemType
    name: Optional[str] = None
    description: Optional[str] = None
    material_id: Optional[int] = None
    material_code: Optional[str] = None
    material_name: Optional[str] = None
    characteristic_id: Optional[int] = None
    characteristic_is_optional: bool = False
    characteristic_code: Optional[str] = None
    characteristic: Optional[str] = None
    characteristic_value: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class BOMItemTreeNode(BOMItemResponse):
    """Hierarchical tree node for BOM items"""
    children: List['BOMItemTreeNode'] = []

    class Config:
        from_attributes = True


# Forward reference for recursive model
BOMItemTreeNode.update_forward_refs()


# ==================== BOMSimple Schemas ====================

class BOMSimpleCreate(BaseModel):
    """Create a new BOM"""
    finished_good_id: int
    bom_name: Optional[str] = None
    description: Optional[str] = None

    @validator('finished_good_id')
    def validate_finished_good_id(cls, v):
        if not v:
            raise ValueError('Finished Good ID is required')
        return v


class BOMSimpleUpdate(BaseModel):
    """Update BOM info"""
    bom_name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    version: Optional[str] = None


class BOMSimpleResponse(BaseModel):
    """Response for BOM"""
    id: int
    finished_good_id: int
    finished_good_code: Optional[str] = None
    finished_good_name: Optional[str] = None
    finished_good_characteristic_class_code: Optional[str] = None
    bom_name: Optional[str] = None
    description: Optional[str] = None
    version: str
    status: str
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class BOMSimpleDetailResponse(BOMSimpleResponse):
    """Detailed BOM response with items"""
    finished_good_code: Optional[str] = None
    finished_good_name: Optional[str] = None
    finished_good_characteristic_class_code: Optional[str] = None
    items: List[BOMItemTreeNode] = []

    class Config:
        from_attributes = True
