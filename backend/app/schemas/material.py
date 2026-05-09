from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class MaterialCharacteristicValueCreate(BaseModel):
    """Create a characteristic value assignment for a material"""
    characteristic_id: int
    value_id: int


class MaterialCharacteristicValueDelete(BaseModel):
    """Delete a characteristic from a material"""
    characteristic_id: int


class MaterialBase(BaseModel):
    code: str
    name: Optional[str] = ""
    material_type: str
    category: Optional[str] = None
    base_uom: str
    standard_cost: float = 0.0
    scrap_percent: float = 0.0
    lead_time_days: int = 0
    image_url: Optional[str] = None
    notes: Optional[str] = None
    is_configurable: bool = False
    characteristic_class_id: Optional[int] = None

class MaterialCreate(MaterialBase):
    characteristic_assignments: Optional[List[MaterialCharacteristicValueCreate]] = None

class MaterialUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    material_type: Optional[str] = None
    category: Optional[str] = None
    base_uom: Optional[str] = None
    standard_cost: Optional[float] = None
    scrap_percent: Optional[float] = None
    lead_time_days: Optional[int] = None
    image_url: Optional[str] = None
    notes: Optional[str] = None
    is_configurable: Optional[bool] = None
    characteristic_class_id: Optional[int] = None
    characteristic_assignments: Optional[List[MaterialCharacteristicValueCreate]] = None


class GlobalCharacteristicValueRef(BaseModel):
    """Reference to a characteristic value"""
    id: int
    value: str
    
    class Config:
        from_attributes = True


class GlobalCharacteristicRef(BaseModel):
    """Reference to a characteristic"""
    id: int
    name: str
    
    class Config:
        from_attributes = True


class MaterialCharacteristicValueResponse(BaseModel):
    """Response for a characteristic value assigned to a material"""
    id: int
    characteristic: GlobalCharacteristicRef
    value: GlobalCharacteristicValueRef
    
    class Config:
        from_attributes = True


class MaterialResponse(BaseModel):
    id: int
    code: str
    name: str
    material_type: str
    category: Optional[str]
    base_uom: str
    standard_cost: float
    scrap_percent: float
    lead_time_days: int
    image_url: Optional[str]
    notes: Optional[str]
    is_active: bool
    is_configurable: bool
    characteristic_class_id: Optional[int]
    created_at: datetime
    updated_at: Optional[datetime]
    characteristic_values: List[MaterialCharacteristicValueResponse] = []

    class Config:
        from_attributes = True