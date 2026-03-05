from pydantic import BaseModel, validator
from typing import Optional, List
from datetime import datetime

class BOMComponentCreate(BaseModel):
    component_id: int
    quantity: float
    uom: str
    scrap_percent: float = 0.0
    is_optional: bool = False
    notes: Optional[str] = None

class LayerCompositionCreate(BaseModel):
    layer_name: str
    material_id: int
    percentage: float

class BOMCreate(BaseModel):
    material_id: int
    output_qty: float = 1.0
    output_uom: Optional[str] = None
    process_scrap_notes: Optional[str] = None
    components: List[BOMComponentCreate]
    layer_composition: Optional[List[LayerCompositionCreate]] = None

    @validator('layer_composition')
    def validate_layer_total(cls, v):
        if v:
            total = sum(layer.percentage for layer in v)
            if abs(total - 100.0) > 0.01:
                raise ValueError(f'Layer composition must total 100%, got {total}%')
        return v

class BOMResponse(BaseModel):
    id: int
    bom_number: str
    material_id: int
    version: str
    output_qty: float
    output_uom: Optional[str]
    status: str
    effective_date: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True