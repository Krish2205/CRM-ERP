from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class MaterialBase(BaseModel):
    code: str
    name: str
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
    pass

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

    class Config:
        from_attributes = True